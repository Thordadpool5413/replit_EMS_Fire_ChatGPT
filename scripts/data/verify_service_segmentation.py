"""Independent check of every exported canonical provider's reported service dimensions.
No application JS imports. Counts are not operating authority or exclusive market segments.
"""
from collections import defaultdict, Counter
import json
from pathlib import Path

ROOT = Path('artifacts/ems-territory-intelligence/dist/public/data/providers')
OUT = Path('generated-artifacts/provider-intelligence')
CLINICAL = ('EMR','EMT','BLS','AEMT','ALS','ALS Advanced','Paramedic','Critical care')
TRANSPORT = ('Transport','Nontransport','Air transport')
PAIRS = [c+'/'+t for c in CLINICAL for t in TRANSPORT]

def read(path):
    return json.loads(path.read_text())

def blank():
    return {'providers':0,'clinical':dict.fromkeys(CLINICAL,0),
            'transport':dict.fromkeys(TRANSPORT,0),'pairs':dict.fromkeys(PAIRS,0),
            **dict.fromkeys(('clinicalUnreported','transportUnreported','noMedicalReported',
                             'conflictingMedicalScope','communityParamedicine','noSourceClassification'),0)}

def measures(row):
    s = row.get('serviceClassification') or {}
    obs = s.get('observations', [])
    clinical = {v for o in obs for v in o.get('clinical', [])}
    transport = {v for o in obs for v in o.get('transport', [])}
    pairs = {c+'/'+t for o in obs for c in o.get('clinical', []) for t in o.get('transport', [])}
    no_med = any(o.get('noMedical', False) for o in obs)
    community = any(o.get('communityParamedicine', False) for o in obs)
    conflict = no_med and bool(clinical or transport or community)
    assert clinical <= set(CLINICAL) and transport <= set(TRANSPORT)
    assert clinical == set(s.get('clinical', [])) and transport == set(s.get('transport', []))
    assert no_med == s.get('noMedicalReported',False) and community == s.get('communityParamedicine',False)
    assert conflict == s.get('conflictingMedicalScope',False)
    return {'providers':1,'clinical':{k:1 for k in clinical},
            'transport':{k:1 for k in transport},'pairs':{k:1 for k in pairs},
            'clinicalUnreported':int(not clinical),'transportUnreported':int(not transport),
            'noMedicalReported':int(no_med),'conflictingMedicalScope':int(conflict),
            'communityParamedicine':int(community),'noSourceClassification':int(not obs)}

def accumulate(dst, src):
    for key, value in src.items():
        if isinstance(value,dict):
            for k,v in value.items(): dst[key][k]+=v
        else: dst[key]+=value

def verify_missouri_credentials(population, original, audit):
    """Compare original source rows and existing accepted routes with delivered observations.
    Neither the source of the route nor an unresolved candidate is promoted by this check.
    """
    native = {}
    for source in original['sources']:
        scope = source['scope']
        for row in source['rows']:
            ident = scope + ':' + row[source['identifierField']]
            assert ident not in native, ident
            native[ident] = (scope, row, source['url'])
    dispositions = {}
    for entry in audit['states']['MO']:
        if entry['type'] != 'credential': continue
        ident = entry['id']
        assert ident in native and ident not in dispositions, ident
        dispositions[ident] = entry
    assert set(native) == set(dispositions)
    expected = defaultdict(list)
    scope_counts = Counter()
    for ident, entry in dispositions.items():
        if entry['status'] not in ('mapped_exact_name_street_zip','mapped_reviewed_source_native_credential'): continue
        scope, row, url = native[ident]
        assert len(entry['candidates']) == 1 and row['service_state'] == 'MO', ident
        assert (scope, row['service_classification']) in (('ground','Ground Ambulance'),('emra','EMRA')), ident
        observation = {'original':row['service_classification'],'source':'Missouri Bureau of EMS directory',
                       'url':url,'date':original['observedOn'],'basis':'mo-credential-directory',
                       'credentialId':row['service_license_number'],'credentialScope':scope}
        if scope == 'ground': observation['transport'] = ['Transport']
        expected[entry['candidates'][0]].append(observation)
        scope_counts[scope] += 1
    counties, new_transport_counties = set(), set()
    delivered, new_transport, new_source, unassigned = 0, 0, 0, 0
    seen = set()
    def signature(observations):
        return sorted(json.dumps(o,sort_keys=True,separators=(',',':')) for o in observations)
    for p in population:
        ref = p['ref']; route = ref['source']+'/'+ref['id']; state = ref['state']
        observations = (p.get('serviceClassification') or {}).get('observations',[])
        actual = [o for o in observations if o.get('basis')=='mo-credential-directory']
        assert signature(actual) == signature(expected.get(route,[]) if state=='MO' else []), (state,route)
        if not actual: continue
        assert route not in seen, route
        seen.add(route)
        delivered += len(actual)
        prior = [o for o in observations if o.get('basis')!='mo-credential-directory']
        fips = {c['fips'] for c in p.get('associatedCounties',[])}
        if p.get('countyFips'): fips.add(p['countyFips'])
        counties.update(fips)
        unassigned += int(not fips)
        new_source += int(not prior)
        if any('Transport' in o.get('transport',[]) for o in actual) and not any('Transport' in o.get('transport',[]) for o in prior):
            new_transport += 1
            new_transport_counties.update(fips)
    assert seen == set(expected)
    assert delivered == sum(scope_counts.values())
    return {'sourceRows':len(native),'linkedRows':delivered,'heldRows':len(native)-delivered,
            'groundRows':scope_counts['ground'],'emraRows':scope_counts['emra'],
            'profilesWithCredentialObservations':len(seen),'newReportedTransportProfiles':new_transport,
            'newSourceClassificationProfiles':new_source,'countiesWithCredentialProfiles':len(counties),
            'countiesWithNewReportedTransportProfiles':len(new_transport_counties),'unassignedCredentialProfiles':unassigned}

def main():
    snapshot = read(ROOT/'equipment-evidence-priority.json')
    expected = read(OUT/'service-segmentation-rollups.json')
    receipt = read(OUT/'build-loader-reads.json')
    matrix = read(OUT/'completion-matrix/national.json')
    assert expected['sourceCommit'] == receipt['sourceCommit'] == matrix['inventoryRevision']
    credential_delivery = verify_missouri_credentials(snapshot['population'], read(Path('research/clinical-intelligence/mo-operating-credentials-2026-12-02.json')), read(ROOT/'official-eligibility-reconciliation.json'))
    nation = blank()
    states = defaultdict(blank)
    counties = defaultdict(blank)
    keys = set()
    for row in snapshot['population']:
        r = row['ref']; state = r['state']; key = (state,r['source'],r['id'])
        assert key not in keys, ('duplicate canonical route',key)
        keys.add(key)
        values = measures(row)
        accumulate(nation,values); accumulate(states[state],values)
        fips = {c['fips'] for c in row.get('associatedCounties',[])}
        if row.get('countyFips'): fips.add(row['countyFips'])
        for code in fips: accumulate(counties[state+'/'+code],values)
    assert nation == expected['national']
    assert states == expected['states']
    assert counties == expected['counties']
    assert len(keys) == matrix['profiles'] == receipt['profiles']
    assert set(states) == set(matrix['stateResults'])
    # Counties with zero associated profiles are explicitly separate, not missing data.
    for key, counts in matrix['countyResults'].items():
        state = counts['state']
        assert counties.get(state+'/'+key,blank())['providers'] == counts['profiles'], key
    result = {'sourceCommit':expected['sourceCommit'],'profiles':len(keys),
              'states':len(states),'countyScopesWithProfiles':len(counties),
              'countyScopesChecked':len(matrix['countyResults']),'national':nation,'missouriCredentialDelivery':credential_delivery,
              'scope':'Independent reconstruction of reported service rollups and original Missouri credential observations against accepted canonical routes; no current licensing or production certification.'}
    (OUT/'independent-service-segmentation.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result))

if __name__ == '__main__': main()
