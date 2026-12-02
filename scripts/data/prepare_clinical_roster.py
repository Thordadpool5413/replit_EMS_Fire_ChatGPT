"""Reproduce a conservative roster-labeled TX medical-direction import from reviewed artifacts."""
import argparse, collections, hashlib, json, re
from pathlib import Path

def norm(value):
    return re.sub(r'[^A-Z0-9]', '', str(value or '').upper())

def read(directory, name):
    return json.loads((directory / name).read_text())

def key(ref):
    if ref['source']=='registry':
        if ref['id'].startswith('nppes:'): return 'NPI:'+ref['id'].split(':',1)[1]
        if ref['id'].startswith('usfa:'): return 'FDID:'+ref['id'].split(':',1)[1]
    if ref['source']=='neris': return 'NERIS:'+ref['id']
    if ref['source']=='regional-ems': return ref['id']
    raise ValueError('Unexpected directory reference '+str(ref))

def valid_npi(npi):
    if not re.fullmatch(r'\d{10}', npi): return False
    digits=list(map(int,'80840'+npi)); return sum((2*d-9 if d>=5 else 2*d) if i%2 else d for i,d in enumerate(reversed(digits)))%10==0

def main():
    p=argparse.ArgumentParser()
    for arg in ['source','identity','ledger','directory','output','audit']: p.add_argument('--'+arg,type=Path,required=True)
    args=p.parse_args()
    manifest=read(args.ledger,'manifest.json'); assert manifest['source_routes']==70553 and manifest['profiles']==45580
    assert read(args.directory,'manifest.json')['profiles']==45580
    review=read(args.source,'TX-review.json')['records']
    reviewed={r['sourceKey']:r for r in review}; assert len(reviewed)==len(review)
    routes=read(args.ledger,'clinical-routes-TX.json'); by_source={r['sourceKey']:r['providerKey'] for r in routes}; assert len(by_source)==len(routes)
    profiles={key(r['ref']):r['name'] for r in read(args.directory,'TX.json')}
    assert set(by_source.values())==set(profiles)
    physicians=read(args.identity,'texas-npi-resolution.json'); matched={norm(r['license']):r for r in physicians if r['status']=='exact_license_name_match'}
    assert len(physicians)==420 and len(matched)==354
    seen=collections.defaultdict(list); counts=collections.Counter()
    for kind, prefix in [('provider','license'),('first-responder','registration')]:
        roster=read(args.source,'TX-extended-'+kind+'.json'); assert roster['edition']=='12/1/2026'
        for row in roster['rows']:
            counts['source_rows']+=1; source_key='TX-DSHS:'+prefix+':'+row['License_Number']; old=reviewed.get(source_key); provider_key=by_source.get(source_key)
            names={norm(row['Primary_Name']),norm(row.get('DBA_Name'))}-{''}
            old_names={norm(old['name']),norm(old.get('dbaName'))}-{''} if old else set()
            if not old or old['rosterKind']!=kind or not names.intersection(old_names) or row['License_Status']!='Current' or old['status']!='Current':
                counts['hold_credential_or_status']+=1; continue
            if not provider_key or provider_key not in profiles:
                counts['hold_missing_canonical_route']+=1; continue
            lic=norm(row.get(roster['physician_license_column'])); name=row.get('Medical_Director','').strip()
            seen[provider_key].append((source_key,lic,name,roster['url']))
    assert counts['source_rows']==1458
    output=[]
    for provider_key, rows in sorted(seen.items()):
        people={(lic or 'NO-LICENSE:'+norm(name)) for _,lic,name,_ in rows}
        if provider_key=='TX-DSHS:license:227007' or len(people)!=1:
            counts['hold_multiple_or_existing_appointment']+=1; continue
        if any(not lic or not name for _,lic,name,_ in rows):
            counts['hold_unresolved_npi']+=1; continue
        lic=rows[0][1]; identity=matched.get(lic)
        if not identity or len(identity['candidates'])!=1:
            counts['hold_unresolved_npi']+=1; continue
        candidate=identity['candidates'][0]; npi=candidate['npi']; roster_names={norm(n) for n in identity['roster_names']}
        if not valid_npi(npi) or not any(t.get('state')=='TX' and norm(t.get('license'))==lic for t in candidate['taxonomies']) or not all(norm(name) in roster_names for _,_,name,_ in rows):
            counts['hold_identity_conflict']+=1; continue
        roles=[]
        for source_key,_,name,url in sorted(set(rows)):
            roles.append({'id':source_key+':medical-direction:'+lic,'person':{'name':name,'license':'TX '+lic,'npi':npi},'role':'EMS medical director (state roster reported)','scope':'Texas DSHS credential '+source_key+'; listed 2026-12-01. NPPES name/license match; current board license and appointment tenure not independently verified.','observedOn':'2026-12-02','source':{'label':'Texas DSHS extended EMS credential roster','date':'2026-12-01','url':url},'corroboration':[{'label':'CMS NPPES matching name and reported Texas license','date':'Accessed 2026-12-02','url':'https://npiregistry.cms.hhs.gov/provider-view/'+npi}]})
        output.append({'registryKey':provider_key,'registryName':profiles[provider_key],'medicalOversight':roles})
    counts['release_profiles']=len(output); counts['release_appointment_rows']=sum(len(r['medicalOversight']) for r in output)
    assert len(output)==len({r['registryKey'] for r in output})==988
    assert all(len({a['person']['npi'] for a in r['medicalOversight']})==1 for r in output)
    args.output.parent.mkdir(parents=True,exist_ok=True); args.output.write_text(json.dumps(output,indent=2,ensure_ascii=False)+'\n')
    report={'source_edition':'2026-12-01','source_run':46958647152,'identity_run':46959999413,'ledger_run':46960921451,'counts':dict(counts),'sha256':hashlib.sha256(args.output.read_bytes()).hexdigest(),'release_note':'Roster evidence, not independent license or tenure verification. No inferred clinical outcomes.'}
    assert report['sha256']=='fdb08b24fe4e0f02164762ccf76fcf579c15a2c30287caf4cb5458ac116ed95e'
    args.audit.parent.mkdir(parents=True,exist_ok=True);args.audit.write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
if __name__=='__main__':main()
