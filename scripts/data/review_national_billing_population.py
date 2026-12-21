#!/usr/bin/env python3
"""Expand existing checksum-bound native NPI/USFA reciprocal evidence review.
No automatic links, new provider identity, source geography or commercial claims.
"""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile
from recover_nppes_phone_identity import derive, source_inputs
from recover_nppes_phone_dba_identity import name_index, reference_name_basis
from reconcile_national_ambulance_profiles import normalized

ROOT=Path(__file__).resolve().parents[2]
APP=ROOT/'artifacts/ems-territory-intelligence'
EVIDENCE=ROOT/'scripts/data/evidence'
PINS={
 'primary-nppes-phone-dba-identity':('cdcf7a2906f271c997d4699a0fe8b9a807c6ee304ba3579cfa19a32edd00eb1f','1d3cef364553555c883bfa9646814a9e5c6afccbcf82452387cef17ff034dc4d'),
 'primary-nppes-other-names':('73135f965640df13e88d1752ceaef1b591a8178a34e4afed466e680c3836c364','93a4efffc6a859b480394e0b8530857a97e605e01e3f83da7b7db7ad1e04e518'),
}
def read(path):return json.loads(path.read_text())
def retained(folder):
    path=EVIDENCE/folder/'2026-11-26'/'original.zip'
    assert hashlib.sha256(path.read_bytes()).hexdigest()==PINS[folder][0]
    with ZipFile(path) as archive:raw=archive.read('report.json')
    assert hashlib.sha256(raw).hexdigest()==PINS[folder][1]
    return json.loads(raw)
def run(built):
    previous=retained('primary-nppes-phone-dba-identity')
    names=retained('primary-nppes-other-names')
    prior={p['key']:p for p in previous['candidatePairs']};assert len(prior)==307
    index=name_index(names)
    snapshot,native,usfa,usfa_manifest=source_inputs()
    def resolve(record,department,county):
        return reference_name_basis(record,department,county,index,PINS['primary-nppes-other-names'][1])
    expanded=derive(snapshot,native,usfa,usfa_manifest,previous['codeValues'],name_resolver=resolve,eligible_statuses=None)
    pairs={p['key']:p for p in expanded['candidatePairs']}
    assert len(pairs)==len(expanded['candidatePairs'])
    for key,p in prior.items():
        q=pairs[key]
        for field in ('key','donorPrimaryKey','primaryName','state','nameBasis','nativeCountyBinding','cmsNativeRecord','usfaNativeRecord','reciprocalPhoneOwners'):
            assert q[field]==p[field],(key,field,'prior source proof changed')
    native_keys={r['key'] for r in native['records']}
    rejected={r['key']:r['reason'] for r in expanded['rejected']}
    assert set(pairs).isdisjoint(rejected) and set(pairs)|set(rejected)==native_keys
    ledger=read(built/'billing-reconciliation-national.json')['byNpi']
    held={npi for npi,e in ledger.items() if not e['routes']}
    directories={};links={};raw_registry={}
    decisions=[];counts=Counter();by_state=defaultdict(Counter);occupied=defaultdict(set)
    for npi,entry in ledger.items():
        for route in entry['routes']:occupied[(route['state'],route['route'])].add(npi)
    target_counts=Counter(p['donorPrimaryKey'] for p in pairs.values())
    for npi in sorted(held):
        key='NPI:'+npi
        if key in prior:continue
        pair=pairs.get(key);state=(ledger[npi].get('sourceIdentity') or {}).get('state','unreported')
        if not pair:
            outcome='native-source-unavailable' if key not in native_keys else rejected[key]
            row={'npi':npi,'state':state,'outcome':outcome}
        else:
            state=pair['state']
            if state not in directories:
                directories[state]={r['ref']['source']+'/'+r['ref']['id']:r for r in read(built/(state+'.json'))}
                links[state]=read(built/('billing-links-'+state+'.json'))
                raw_registry[state]={r[0]:r for r in read(APP/'public/registry/national'/(state+'.json'))}
            target=pair['donorPrimaryKey'];route='registry/usfa:'+target[5:]
            provider=directories[state].get(route);raw=raw_registry[state].get('nppes:'+npi)
            current_usfa=raw_registry[state].get('usfa:'+target[5:])
            source_identity=ledger[npi].get('sourceIdentity') or {}
            county=(pair.get('nativeCountyBinding') or {}).get('countyFips')
            source_tax={v for k,v in pair['cmsNativeRecord']['native'].items() if k.startswith('Healthcare Provider Taxonomy Code_')}
            existing=occupied[(state,route)]
            if not provider or not current_usfa:outcome='canonical-target-unavailable'
            elif not raw or raw[9] or raw[3]!=state or normalized(raw[2])!=normalized(pair['primaryName']):outcome='current-npi-identity-mismatch'
            elif normalized(provider['name'])!=normalized(pair['donorOriginalName']):outcome='current-provider-name-mismatch'
            elif existing or target in links[state] or target_counts[target]!=1 or 'registry/nppes:'+npi in directories[state]:outcome='conflicting-existing-identity'
            elif not county or provider.get('county')!=county:outcome='county-unconfirmed'
            elif pair['nameBasis']['rule']!='normalized-complete-native-name':outcome='name-scope-review'
            elif not(source_identity.get('groundEmergency2024') and source_identity.get('state')==state and source_tax & {'341600000X','3416L0300X'}):outcome='payer-role-review'
            else:outcome='candidate-ready-for-canonical-billing-replay'
            row={'npi':npi,'state':state,'outcome':outcome,'candidateRoute':{'state':state,'route':route},
                 'nameBasis':pair['nameBasis'],'countyBinding':pair['nativeCountyBinding'],
                 'nativeCmsSourceRow':pair['cmsNativeRecord']['sourceRowNumber'],'nativeUsfaSourceRow':pair['usfaNativeRecord']['sourceRowNumber'],
                 'reciprocalOwners':pair['reciprocalPhoneOwners'],'sourcePins':pair['sourcePins']}
        decisions.append(row);counts[row['outcome']]+=1;by_state[state][row['outcome']]+=1
    assert len(decisions)==len(held-{k[4:] for k in prior}) and sum(counts.values())==len(decisions)
    return {'schemaVersion':1,'scope':'Retained native identity proof across all original statuses; held current billing NPIs outside the 307 prior pairs.',
            'limitations':'Research candidates only. No automatic billing or operating links, geographic assignment, revenue or equipment inference. Ready candidates still require canonical billing replay.',
            'nativeNpiRecordsReviewed':len(native_keys),'nativePairCount':len(pairs),'previousPairs':len(prior),'additionalNativePairs':len(set(pairs)-set(prior)),
            'retainedBillingNpis':len(ledger),'heldBillingNpis':len(held),'heldOutsidePreviousPairs':len(decisions),
            'sourceProofDispositions':expanded['outcomes'],'outcomes':dict(sorted(counts.items())),'states':{s:dict(sorted(v.items())) for s,v in sorted(by_state.items())},'decisions':decisions}
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--built',type=Path,default=APP/'dist/public/data/providers')
    p.add_argument('--output',type=Path,default=ROOT/'generated-artifacts/provider-intelligence/expanded-native-billing-review.json')
    a=p.parse_args();result=run(a.built)
    a.output.parent.mkdir(parents=True,exist_ok=True)
    a.output.write_text(json.dumps(result,sort_keys=True,indent=2)+'\n')
    print('National expanded native billing research: '+json.dumps({k:v for k,v in result.items() if k not in ('states','decisions')},sort_keys=True))
if __name__=='__main__':main()
