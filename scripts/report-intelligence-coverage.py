"""Derive an eligibility and evidence-presence census from the production provider build.

All counts use the exact built provider route. Unknown eligibility remains in the
potential research denominator. Never infer a negative from missing evidence.
"""
import argparse
import collections
import hashlib
import json
import math
import re
from datetime import date
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
DIST=ROOT/'artifacts/ems-territory-intelligence/dist/public/data/providers'
REPORT=ROOT/'INTELLIGENCE_ELIGIBILITY_REPORT.json'
POLICY=ROOT/'INTELLIGENCE_ELIGIBILITY_POLICY.json'
STATES=('documented','provisional','unknown','conflict','sourceReportedOutside')
SCOPES=('directory','medical','billing','transport','namedDirector')
POS={'BLS NO TRANSPORT','BLS TRANSPORT','ALS NO TRANSPORT','ALS TRANSPORT','AERO TRANSPORT','COMMUNITY MED'}
TRANSPORT={'BLS TRANSPORT','ALS TRANSPORT','AERO TRANSPORT'}
LEVELS={'PARAMEDIC','EMT','AEMT','EMR','BLS','ALS - PARAMEDIC','ALS - ADVANCED','CRITICAL CARE','ALS/T','ALS/N','BLS/T','BLS/N','AIR/I','AIR/IR','AIR/IP','AIR/P'}
FL_TRANSPORT={'ALS/T','BLS/T','AIR/I','AIR/IR','AIR/IP','AIR/P'}
TAXONOMIES={'341600000X','3416A0800X','3416L0300X','3416S0300X'}
COLS=('documented','provisional','unknown','conflict','sourceReportedOutside','presentDocumented','presentProvisional','presentUnknown','presentConflict','presentOutside','potential','presentPotential','target95Presence','gapTo95Presence')
def read(p):return json.loads(p.read_text())
def normal(value):return str(value or '').strip().upper()
def iso(value):
    if isinstance(value,str) and re.fullmatch(r'\d{4}-\d{2}-\d{2}',value):
        try:return date.fromisoformat(value)
        except ValueError:return None
def positive_number(x):return isinstance(x,(int,float)) and not isinstance(x,bool) and math.isfinite(x) and x>0
def key(row):
    r=row['ref'];return r['source']+'/'+r['id']
def native_key(row):
    ref=row['ref'];s=ref['source'];i=ref['id'];st=ref['state']
    if s=='registry':return i.replace('usfa:','FDID:',1).replace('nppes:','NPI:',1)
    if s=='neris':return 'NERIS:'+i
    if s=='state-ems':return 'STATE-EMS:'+st+':'+('license' if st in ('FL','MA') else 'agency-code')+':'+i
    if s=='regional-ems':return i
    raise ValueError(ref)
def classify(row,facts,presence,as_of):
    src=facts['sources']
    assert src and len({s['key'] for s in src})==len(src)
    assert native_key(row) in {s['key'] for s in src}
    values={normal(v) for m in facts['medicalCapabilities'] for v in m['value'].split(',') if normal(v)}
    unknown_values=values-POS-{'NO MEDICAL'}
    no_med='NO MEDICAL' in values
    pos_neris=bool(values&POS)
    tx=[s for s in src if s['key'].startswith(('TX-DSHS:license:','TX-DSHS:registration:'))]
    lic=[s for s in src if s['key'].startswith(('STATE-EMS:FL:license:','STATE-EMS:MA:license:','TX-DSHS:license:','TX-DSHS:registration:'))]
    state_levels=[s for s in src if s['key'].startswith('STATE-EMS:') and normal(s['level']) in LEVELS]
    mo_cred=facts.get('officialMoCredentialRows',0)>0
    enrollment=facts.get('officialEnrollmentRows',0)>0
    explicit_cred=bool(lic) or mo_cred
    def current_term(s):
        start,end=iso(s['issued']),iso(s['expires'])
        status=normal(s['credentialStatus'])
        # Florida source lists dated licenses but not active status. Term evidence only.
        status_ok=status=='CURRENT' or (s['key'].startswith('STATE-EMS:FL:license:') and not status)
        return bool(start and end and start<=as_of<=end and status_ok and not s['dateConflict'])
    current_cred=any(current_term(s) for s in lic)
    taxonomy=any(set(re.split(r'[\s,;]+',normal(s['taxonomies'])))&TAXONOMIES for s in src if s['key'].startswith('NPI:'))
    roles=facts['namedMedicalRoles'];resolved=facts['resolvedMedicalRoles']
    assert 0<=resolved<=roles
    assert bool(roles)==('medicalOversight' in presence)
    assert bool(resolved)==('resolvedOversightPhysician' in presence)
    quality=facts['structuredClinicalMeasures']
    assert bool(quality)==('providerClinicalObservation' in presence)
    positive_transport=bool(facts['medicareTransportNpis'])
    direct=pos_neris or bool(state_levels) or explicit_cred or bool(roles) or bool(quality) or positive_transport
    candidate=row['kind'] in ('ems','combined') or taxonomy or bool(facts['billingNpis'])
    if no_med and (direct or candidate or unknown_values):medical='conflict'
    elif direct:medical='documented'
    elif unknown_values:medical='unknown'
    elif candidate:medical='provisional'
    elif no_med and values=={'NO MEDICAL'}:medical='sourceReportedOutside'
    else:medical='unknown'
    transport_reported=bool(values&TRANSPORT) or positive_transport or any(
        (s['key'].startswith('STATE-EMS:FL:license:') and normal(s['level']) in FL_TRANSPORT) or
        s['key'].startswith('STATE-EMS:MA:license:') for s in lic)
    transport='conflict' if no_med and transport_reported else ('documented' if transport_reported else 'provisional' if medical in ('documented','provisional','conflict') or candidate else 'unknown')
    bill=bool(facts['billingNpis'] or 'medicare' in presence or 'medicaid' in presence or 'brief.claims' in presence)
    billing='documented' if bill else ('provisional' if medical in ('documented','provisional','conflict') else 'unknown')
    named='documented' if roles else 'sourceReportedOutside'
    scopes={'directory':'documented','medical':medical,'billing':billing,'transport':transport,'namedDirector':named}
    any_cohort=any(q['kind']=='outcome' and positive_number(q['denominator']) and
        isinstance(q['numerator'],(int,float)) and not isinstance(q['numerator'],bool) and
        math.isfinite(q['numerator']) and 0<=q['numerator']<=q['denominator'] and
        q['reportingPeriod'] and q['cohort'] and q['sourceUrl'] for q in quality)
    flags={**{x:True for x in presence},
        'directoryCounty':bool(row['county'] or row.get('otherPlaces')),
        'profileMapPoint':bool(row.get('point')),
        'namedLeadership':bool(facts['namedLeadership']),
        'sourceCredential':explicit_cred,'currentCredentialTerm':current_cred,
        'clinicalCohortDenominator':bool(any_cohort),'billingIdentity':bool(facts['billingNpis']),
        'positiveTransport':positive_transport,'sourcedCurrentDevice':facts['sourcedCurrentDeviceRows']>0,
        'datedInventoryObservation':facts['datedInventoryObservationRows']>0,
        'officialMedicareEnrollment':enrollment,'officialMoCredential':mo_cred,
        'waLocallySetAmbulanceRates':facts.get('waAmbulanceRateRows',0)>0}
    reasons={'nerisPositive':pos_neris,'nerisNoMedical':no_med,'stateServiceLevel':bool(state_levels),
        'stateCredential':explicit_cred,'credentialTermCurrent':current_cred,'ambulanceTaxonomy':taxonomy,
        'sourceMedicalOversight':bool(roles),'sourceClinicalObservation':bool(quality),
        'publishedTransport':positive_transport,'billingLookup':bool(facts['billingNpis']),
        'unrecognizedNerisValue':bool(unknown_values),'officialMedicareEnrollment':enrollment,'officialMoCredential':mo_cred}
    return scopes,flags,reasons,unknown_values
def metric_counts(c,conditional=False):
    vals=[c[s] for s in STATES]+[c['present:'+s] for s in STATES]
    potential=sum(vals[:4]);present=sum(vals[5:9])
    target=(95*potential+99)//100
    return dict(zip(COLS,vals+[potential,present,target,max(0,target-present)]))
def measure(directory,ledger_dir=None,coverage_path=None):
    policy=read(POLICY);assert policy['thresholdPercent']==95
    coverage_path=coverage_path or ROOT/'DATA_COVERAGE_REPORT.json'
    coverage=read(coverage_path);as_of=iso(coverage['snapshotDate'])
    assert as_of
    geog=read(ROOT/'scripts/fixtures/census-2026-county-identities.json')
    census={r['GEOID']:r['USPS'] for r in geog['counties'] if r['USPS'] in coverage['states']}
    states=sorted(p.stem for p in directory.glob('??.json'))
    assert set(states)==set(coverage['states']) and len(states)==51 and len(census)==coverage['geography']['countyEquivalentsAudited']
    metrics=policy['metrics'];ids=[m['id'] for m in metrics];assert len(ids)==len(set(ids))
    def area():return {'profiles':0,'scopes':{s:collections.Counter() for s in SCOPES},'metrics':{i:collections.Counter() for i in ids},'roles':collections.Counter(),'reasons':collections.Counter(),'kind':collections.Counter()}
    national=area();state_areas={s:area() for s in states};county_areas={f:area() for f in sorted(census)};unassigned={s:area() for s in states}
    seen=set();unknown_tokens=collections.Counter();hashes={};source_routes=set()
    def update(a,scopes,flags,reasons,row,facts):
        a['profiles']+=1;a['kind'][row['kind']]+=1
        for s,v in scopes.items():a['scopes'][s][v]+=1
        for m in metrics:
            status=scopes[m['scope']];c=a['metrics'][m['id']];c[status]+=1
            if flags.get(m['evidenceField'],False):c['present:'+status]+=1
        a['roles']['reported']+=facts['namedMedicalRoles'];a['roles']['resolved']+=facts['resolvedMedicalRoles']
        a['reasons'].update(k for k,v in reasons.items() if v)
    for st in states:
        paths=[directory/(st+'.json'),directory/('evidence-presence-'+st+'.json'),directory/('eligibility-facts-'+st+'.json')]
        rows,presence,source_facts=map(read,paths)
        keys={key(r) for r in rows}
        assert len(keys)==len(rows) and keys==presence.keys()==source_facts.keys()
        assert len(rows)==coverage['states'][st]['profiles']
        hashes[st]={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
        ledger={}
        for row in rows:
            k=key(row);nk=native_key(row);assert nk not in seen and row['ref']['state']==st
            seen.add(nk);facts=source_facts[k];flags=set(presence[k])
            for s in facts['sources']:
                assert s['key'] not in source_routes,('Duplicate native route',s['key'])
                source_routes.add(s['key'])
            scopes,fields,reasons,unrecognized=classify(row,facts,flags,as_of)
            unknown_tokens.update(unrecognized)
            places={p['county'] for p in row.get('otherPlaces',[])}
            if row['county']:places.add(row['county'])
            assert all(census.get(c)==st for c in places)
            for a in [national,state_areas[st],*(county_areas[c] for c in sorted(places))]:
                update(a,scopes,fields,reasons,row,facts)
            if not places:update(unassigned[st],scopes,fields,reasons,row,facts)
            ledger[nk]={'route':k,'kind':row['kind'],'counties':sorted(places),'scope':scopes,
                'presentMetrics':[m['id'] for m in metrics if fields.get(m['evidenceField'],False)],
                'scopeReasons':[k for k,v in reasons.items() if v],
                'nativeSourceKeys':[s['key'] for s in facts['sources']]}
        if ledger_dir:
            ledger_dir.mkdir(parents=True,exist_ok=True)
            (ledger_dir/(st+'.json')).write_text(json.dumps(ledger,separators=(',',':'),sort_keys=True)+'\n')
    assert len(seen)==national['profiles']==coverage['national']['profiles']
    def result(a):
        r={'profiles':a['profiles'],'directoryKinds':dict(sorted(a['kind'].items())),
           'scopes':{s:{k:a['scopes'][s][k] for k in STATES} for s in SCOPES},
           'metrics':{m['id']:metric_counts(a['metrics'][m['id']]) for m in metrics},
           'medicalRoleObservations':{k:a['roles'][k] for k in ('reported','resolved')},
           'scopeReasons':dict(sorted(a['reasons'].items()))}
        for s,v in r['scopes'].items():assert sum(v.values())==a['profiles']
        for m,c in r['metrics'].items():
            assert sum(c[s] for s in STATES)==a['profiles']
            assert 0<=c['presentPotential']<=c['potential']
            assert all(c['present'+s[0].upper()+s[1:] if s!='sourceReportedOutside' else 'presentOutside']<=c[s] for s in STATES)
        return r
    nat=result(national);jurisdictions={s:result(a) for s,a in state_areas.items()}
    for name,r in [('national',nat),*jurisdictions.items()]:
        existing=coverage['national'] if name=='national' else coverage['states'][name]
        for m in metrics:
            field=m['evidenceField']
            if field in existing:
                c=r['metrics'][m['id']]
                observed=sum(c[s] for s in ('presentDocumented','presentProvisional','presentUnknown','presentConflict','presentOutside'))
                assert observed==existing[field],(name,field,observed,existing[field])
    county_rows={}
    for f,a in county_areas.items():
        r=result(a)
        # County associations can be many-to-many. All category counts are nonadditive.
        county_rows[f]=[r['profiles'],*[r['scopes'][s][k] for s in SCOPES for k in STATES],
            *[r['metrics'][m][c] for m in ids for c in COLS]]
    assert sum(a['profiles'] for a in unassigned.values())==coverage['national']['profiles']-coverage['national']['directoryCounty']
    return {'schemaVersion':1,'snapshotDate':as_of.isoformat(),'population':'Canonical public directory profiles; not independently verified active legal providers',
        'policySha256':hashlib.sha256(POLICY.read_bytes()).hexdigest(),'coverageSha256':hashlib.sha256(coverage_path.read_bytes()).hexdigest(),
        'targetPercent':95,'certification':{'status':'not_certified','reason':policy['certification']['rule'],'unmeasured':policy['certification']['notMeasured']},
        'sourceRouteCount':len(source_routes),'geography':coverage['geography'],'scopeDefinitions':policy['scopeDefinitions'],
        'statusDefinitions':policy['statusDefinitions'],'metricDefinitions':metrics,
        'national':nat,'states':jurisdictions,'unassignedByState':{s:result(a) for s,a in unassigned.items()},
        'unrecognizedNerisValues':dict(sorted(unknown_tokens.items())),
        'countyColumns':['profiles',*[s+'.'+k for s in SCOPES for k in STATES],*[m+'.'+c for m in ids for c in COLS]],
        'counties':county_rows,'inputHashes':hashes,
        'detailSources':{'sourceFacts':'/data/providers/eligibility-facts-{state}.json','presence':'/data/providers/evidence-presence-{state}.json','profile':'/data/providers/{state}.json','ledger':'CI artifact, one provider-keyed JSON shard per state'},
        'interpretation':policy['certification']['decision']}
def serialize(r):
    rows=r.pop('counties')
    return json.dumps(r,indent=2,ensure_ascii=False)[:-2]+',\n  "counties": {\n'+',\n'.join('    '+json.dumps(k)+': '+json.dumps(v,separators=(',',':')) for k,v in rows.items())+'\n  }\n}\n'
def check_or_retain_candidate(payload, report_path=REPORT, candidate_dir=ROOT/'generated-artifacts/evidence-cycle/coverage-repair'):
    """Retain an exact review candidate on mismatch; never replace the baseline or pass the gate."""
    if report_path.is_file() and report_path.read_text()==payload:
        return
    candidate_dir.mkdir(parents=True,exist_ok=True)
    (candidate_dir/'INTELLIGENCE_ELIGIBILITY_REPORT.json').write_text(payload)
    print('Eligibility-only repair candidate SHA256:',hashlib.sha256(payload.encode()).hexdigest())
    raise SystemExit('Intelligence eligibility report changed. Exact regenerated candidate retained for review; CI remains failed.')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--directory',type=Path,default=DIST);p.add_argument('--ledger-dir',type=Path);p.add_argument('--check',action='store_true');args=p.parse_args()
    report=measure(args.directory,args.ledger_dir);payload=serialize(report)
    if args.check:
        check_or_retain_candidate(payload)
    else:REPORT.write_text(payload)
    print('Reconciled intelligence scopes:',report['national']['scopes'])
    print('National target is not certified; report SHA256',hashlib.sha256(payload.encode()).hexdigest())
