"""Reconcile public roster evidence against built canonical provider routes.
No fuzzy matches, no inferred NPI, no regional-to-agency outcome transfers.
"""
import argparse, collections, hashlib, json, pathlib, re, unicodedata
ROOT=pathlib.Path(__file__).resolve().parents[2]
DATA=ROOT/'artifacts/ems-territory-intelligence/src/data'
RESEARCH=ROOT/'research/clinical-intelligence'
DAY='2026-12-02'
def read(p):return json.loads(p.read_text())
def write(p,v):
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(json.dumps(v,indent=2,ensure_ascii=False)+'\n')
def tokens(s):
    return re.findall(r'[a-z0-9]+',unicodedata.normalize('NFKD',str(s or '')).casefold())
def norm(s):
    words={'dept':'department','dist':'district','twp':'township','st':'saint','mt':'mount','ft':'fort'}
    return ' '.join(words.get(x,x) for x in tokens(s))
def names(s):
    n=norm(s)
    # Only a terminal department abbreviation/expansion is tolerated.
    return {n,re.sub(r' fire department$',' fire',n)}-{''}
def street(s):
    words={'street':'st','avenue':'ave','road':'rd','boulevard':'blvd','drive':'dr','lane':'ln','court':'ct','highway':'hwy','place':'pl','north':'n','south':'s','east':'e','west':'w','parkway':'pkwy','circle':'cir','terrace':'ter'}
    return ' '.join(words.get(x,x) for x in tokens((s or '').split(',')[0]))
def zip5(s):return str(s or '')[:5] if re.match(r'^\d{5}',str(s or '')) else ''
def key(r):
    f=r['ref'];s=f['source'];i=f['id'];st=f['state']
    if s=='registry':return i.replace('usfa:','FDID:',1).replace('nppes:','NPI:',1)
    if s=='neris':return 'NERIS:'+i
    if s=='state-ems':return 'STATE-EMS:'+st+':'+('license' if st in ('FL','MA') else 'agency-code')+':'+i
    if s=='regional-ems':return i
    raise ValueError(f)
def index(rows):
    d=collections.defaultdict(set)
    for k,r in rows.items():
        for label in [r['name']]+r.get('aliases',[]):
            if not isinstance(label,str) or ':' in label or not re.search(r'[A-Za-z]{3}',label):continue
            for n in names(label):d[n].add(k)
    return d
def unique_candidates(idx,label):
    return sorted(set().union(*(idx.get(n,set()) for n in names(label))))
def source(label,url,date=DAY):return {'label':label,'url':url,'date':'Accessed '+date+'; appointment effective date not reported'}
def role_id(*parts):return hashlib.sha256('|'.join(map(str,parts)).encode()).hexdigest()[:24]
def patch(p,a,b):
    s=p.read_text()
    if b in s:return
    assert s.count(a)==1,(str(p),a)
    p.write_text(s.replace(a,b))
def role(name,title,scope,src,identifier,corroboration=None):
    return {'id':'supplemental:'+identifier,'person':{'name':name,'license':'Not independently verified'},'role':title,'scope':scope,'observedOn':DAY,'source':src,'corroboration':corroboration or []}
def main():
    p=argparse.ArgumentParser();p.add_argument('--directory',type=pathlib.Path,required=True);p.add_argument('--audit',type=pathlib.Path,required=True);a=p.parse_args()
    profiles={};states={}
    for f in sorted(a.directory.glob('??.json')):
        st=f.stem;rows=read(f);states[st]={key(r):r for r in rows};assert len(states[st])==len(rows)
        for k,r in states[st].items():assert k not in profiles and r['ref']['state']==st;profiles[k]=r
    assert len(states)==51 and len(profiles)==45580
    existing={k for st in states for k,r in states[st].items() if 'medicalOversight' in read(a.directory/('evidence-presence-'+st+'.json')).get(r['ref']['source']+'/'+r['ref']['id'],[])} if False else set()
    for st,rows in states.items():
        presence=read(a.directory/('evidence-presence-'+st+'.json'))
        for k,r in rows.items():
            if 'medicalOversight' in presence[r['ref']['source']+'/'+r['ref']['id']]:existing.add(k)
    assert len(existing)==1092
    idx={st:index(rows) for st,rows in states.items() if st in ('MO','OH')}
    pending=collections.defaultdict(list);audit=[];output={}
    def stage(st,k,observation,rec):
        item={'state':st,'providerKey':k,'source':observation['source']['url'],'person':observation['person']['name'],'role':observation['role'],**rec}
        audit.append(item);pending[k].append((observation,item))
    def hold(st,rec,status,candidates=()):
        audit.append({'state':st,**rec,'status':status,'candidates':list(candidates)})
    mo=read(RESEARCH/'mo-medical-direction-2026-12-02.json');assert mo['observedOn']==DAY
    for src in mo['sources']:
        for row in src['rows']:
            lic=row.get('service_license_number') or row.get('certification_number')
            label=row.get('service_name','');name=row.get('user_full_name','')
            rec={'agency':label,'credential':lic,'rosterScope':src['scope'],'source':src['url'],'person':name}
            if not lic or not name or row.get('service_state')!='MO' or row.get('service_user_position')!='Medical Director':
                hold('MO',rec,'hold_missing_native_identity_or_location');continue
            if src['scope']=='air':
                hold('MO',rec,'hold_air_operator_base_scope');continue
            cand=unique_candidates(idx['MO'],label)
            addr=street(row.get('service_street_1'));post=zip5(row.get('service_postal_code'));city=norm(row.get('service_city'))
            matching=[k for k in cand if post and city and re.match(r'^\d+\s',addr) and zip5(profiles[k].get('zip'))==post and norm(profiles[k].get('city'))==city and street(profiles[k].get('address'))==addr and (src['scope']=='emra' or profiles[k]['kind'] in ('ems','combined'))]
            if len(matching)!=1:
                hold('MO',rec,'hold_no_unique_name_city_zip_street_match',cand);continue
            k=matching[0]
            stage('MO',k,role(name,'EMS medical director (state roster reported)','Missouri '+row['service_classification']+' credential '+lic+'; exact agency name or reviewed alias, city, ZIP and street match. Physician license, NPI and appointment tenure not independently verified.',source('Missouri Bureau of EMS license management directory',src['url']),role_id('MO',src['scope'],lic,name)),{**rec,'matchBasis':'exact_name_city_zip_street','status':'candidate'})
    oh=read(RESEARCH/'ohiohealth-medical-direction-2026-12-02.json');assert oh['observedOn']==DAY
    for row in oh['rows']:
        cand=unique_candidates(idx['OH'],row['agency'])
        matching=[k for k in cand if norm(row['city']) and norm(profiles[k].get('city'))==norm(row['city'])]
        rec={'agency':row['agency'],'city':row['city'],'source':row['source'],'person':row['person'],'role':row['role']}
        if len(matching)!=1:
            hold('OH',rec,'hold_no_unique_name_city_match',cand);continue
        k=matching[0]
        stage('OH',k,role(row['person'],row['role']+' (institutional source reported)','OhioHealth published relationship with '+row['agency']+', '+row['city']+'. Exact organization name or reviewed alias and city; license, NPI and tenure not independently verified.',source('OhioHealth EMS medical direction roster',row['source']),role_id('OH',k,row['person'],row['role'])),{**rec,'matchBasis':'exact_name_city','status':'candidate'})
    # Independently inspected institutional assignments. Specific existing operating routes, not a regional extrapolation.
    wi='https://ems.emed.wisc.edu/medical-direction/medical-directors/'
    mn='https://www.seems.com/mdc-medical-directors.html'
    mn_state='https://www.lrl.mn.gov/docs/2022/other/220387.pdf#page=101'
    curated=[
      ('WI','FDID:WI:13010','Madison Fire Department','Madison','Megan Gussick, MD','Medical director',wi,'Madison Fire Dept.'),
      ('WI','FDID:WI:13010','Madison Fire Department','Madison','Michael Spigner, MD','Associate medical director',wi,'Madison Fire Dept.'),
      ('WI','FDID:WI:13020','City of Fitchburg Fire Department','Fitchburg','Michael Lohmeier, MD','Medical director',wi,'Fitchburg Fire Dept.'),
      ('WI','FDID:WI:23070','New Glarus Fire Department','New Glarus','Michael Spigner, MD','Medical director',wi,'New Glarus Fire Dept.'),
      ('WI','NPI:1881701258','WAUNAKEE AREA EMERGENCY MEDICAL SERVICE','WAUNAKEE','Michael Lohmeier, MD','Medical director',wi,'Waunakee Area EMS'),
      ('WI','NPI:1689653610','FITCH-RONA EMS DISTRICT','VERONA','Michael Mancera, MD','Medical director',wi,'Fitch-Rona EMS'),
      ('MN','NPI:1689672628','Chatfield Ambulance Service','CHATFIELD','Dennis Laudon, MD','Listed medical director',mn,'Chatfield ambulance'),
      ('MN','NPI:1972702876','ELLENDALE AMBULANCE SERVICE','ELLENDALE','Dennis Laudon, MD','Listed medical director',mn,'Ellendale ambulance'),
      ('MN','NPI:1033321831','EYOTA VOLUNTEER AMBULANCE SERVICE','EYOTA','Aaron Klassen, MD','Listed medical director',mn,'Eyota ambulance'),
      ('MN','NPI:1366515959','HAYFIELD COMMUNITY AMBULANCE','HAYFIELD','Dennis Laudon, MD','Listed medical director',mn,'Hayfield ambulance'),
      ('MN','NPI:1801132600','LEROY AREA AMBULANCE SERVICE','LE ROY','Dennis Laudon, MD','Listed medical director',mn,'LeRoy ambulance'),
      ('MN','NPI:1881764041','SPRING GROVE AMBULANCE CORPORATION','SPRING GROVE','Aaron Klassen, MD','Listed medical director',mn,'Spring Grove ambulance'),
      ('MN','NPI:1477638658','ADAMS AREA AMBULANCE SERVICE JOINT POWERS BOARD','ADAMS','Aaron Klassen, MD','Listed medical director',mn,'Adams ambulance'),
    ]
    for st,k,expected,city,person,title,url,label in curated:
        assert k in states[st] and norm(profiles[k]['name'])==norm(expected) and norm(profiles[k]['city'])==norm(city),(st,k)
        cor=[{'label':'Minnesota legislative ambulance service geographic reference (historical identity only)','date':'2022','url':mn_state}] if st=='MN' else []
        stage(st,k,role(person,title+' (institutional source reported)','Published '+label+' assignment; operating organization and locality reviewed against the canonical directory. Physician license, NPI and tenure not independently verified.',source('SE Minnesota medical direction consortium' if st=='MN' else 'University of Wisconsin EMS medical directors',url),role_id(st,k,person,title),cor),{'agency':label,'matchBasis':'reviewed_organization_and_locality','status':'candidate'})
    for k,items in sorted(pending.items()):
        primary={norm(obs['person']['name']) for obs,rec in items if not re.search(r'assistant|associate',obs['role'],re.I)}
        if k in existing or len(primary)>1:
            for obs,rec in items:rec['status']='hold_existing_appointment' if k in existing else 'hold_conflicting_primary_directors'
            continue
        output[k]={'registryKey':k,'registryName':profiles[k]['name'],'medicalOversight':[]}
        seen=set()
        for obs,rec in items:
            if obs['id'] in seen:rec['status']='duplicate_source_observation';continue
            seen.add(obs['id']);rec['status']='mapped_source_reported'
            output[k]['medicalOversight'].append(obs)
    # Newly acquired clinical outcome: exact named department and address on the city annual report.
    k='FDID:NC:00102';r=profiles[k];assert norm(r['name'])=='burlington fire department' and r['city']=='Burlington' and street(r['address'])=='215 s church st' and zip5(r['zip'])=='27215'
    src={'label':'Burlington Fire Department 2025 annual report, EMS performance','date':'2026-01','url':'https://www.burlingtonnc.gov/DocumentCenter/View/28551/BFD-Annual-Report-2025---Final?bidId=#page=6'}
    output.setdefault(k,{'registryKey':k,'registryName':r['name']})['quality']=[{'label':'Return of spontaneous circulation (ROSC)','value':27,'format':'percent','reportingPeriod':'CY2025','context':'Published rounded ROSC rate, 17 of 63 CPR-treated arrests. Not survival to hospital discharge or individual physician performance.','clinicalObservation':{'measureId':'burlington-cy2025-rosc','scope':'provider','kind':'outcome','reporter':'Burlington Fire Department','cohort':'Cardiac arrests with CPR initiated by responding fire department personnel','numerator':17,'denominator':63},'source':src}]
    evidence=[output[k] for k in sorted(output)]
    assert all(r['registryKey'] in profiles and r['registryName']==profiles[r['registryKey']]['name'] for r in evidence)
    assert all('npi' not in m['person'] for e in evidence for m in e.get('medicalOversight',[]))
    assert len([x for x in audit if x['state']=='MO'])==276 and len([x for x in audit if x['state']=='OH'])==83
    assert len([x for x in evidence if x.get('medicalOversight')])>25
    write(DATA/'providerSupplementalClinicalEvidence.json',evidence)
    patch(DATA/'providerProfileEvidence.ts',"import nationalClinicalEvidence from './providerNationalClinicalEvidence.json';","import nationalClinicalEvidence from './providerNationalClinicalEvidence.json';\nimport supplementalClinicalEvidence from './providerSupplementalClinicalEvidence.json';")
    patch(DATA/'providerProfileEvidence.ts','  ...nationalClinicalEvidence as ProviderEvidence[],\n] satisfies ProviderEvidence[];','  ...nationalClinicalEvidence as ProviderEvidence[],\n  ...supplementalClinicalEvidence as ProviderEvidence[],\n] satisfies ProviderEvidence[];')
    # Add structure to already published quality observations in place, rather than duplicate displayed rows.
    p=DATA/'departmentPublishedReports.ts'
    patch(p,"      context: 'The department reports 15 of 61 cardiac arrest patients achieved ROSC after high-performance CPR.',","      clinicalObservation: { measureId: 'palo-alto-cy2024-rosc', scope: 'provider', kind: 'outcome', reporter: 'Palo Alto Fire Department', cohort: 'Cardiac arrest patients receiving high-performance CPR', numerator: 15, denominator: 61 },\n      context: 'The department reports 15 of 61 cardiac arrest patients achieved ROSC after high-performance CPR. Published rate rounded to 25%.',")
    patch(p,"        context: 'Non-traumatic cardiac arrest patients. The release does not report the cohort size.', source: sarasota },","        clinicalObservation: { measureId: 'sarasota-fy2024-sustained-rhythm', scope: 'provider', kind: 'outcome', reporter: 'Sarasota County Fire Department', cohort: 'Patients experiencing non-traumatic cardiac arrest', numerator: null, denominator: null },\n        context: 'Non-traumatic cardiac arrest patients. The release does not report the cohort size.', source: sarasota },")
    patch(p,"        context: 'Overall cardiac arrest survival to hospital discharge as reported by the county. The release does not report the cohort size.', source: sarasota },","        clinicalObservation: { measureId: 'sarasota-fy2024-survival-discharge', scope: 'provider', kind: 'outcome', reporter: 'Sarasota County Fire Department', cohort: 'Overall cardiac arrest cases as defined by the reporting agency', numerator: null, denominator: null },\n        context: 'Overall cardiac arrest survival to hospital discharge as reported by the county. The release does not report the cohort size.', source: sarasota },")
    # Preserve row-by-row hold reasons and actual directory denominators.
    counts=collections.Counter((x['state'],x['status']) for x in audit)
    state_counts={st:{'profiles':len(states[st]),'newMedicalOversightProfiles':sum(k in states[st] and bool(v.get('medicalOversight')) for k,v in output.items()),'newQualityProfiles':int(st=='NC')} for st in sorted(states)}
    report={'observedOn':DAY,'sourceRows':len(audit),'newMedicalOversightProfiles':sum(bool(v.get('medicalOversight')) for v in output.values()),'newMedicalOversightRows':sum(len(v.get('medicalOversight',[])) for v in output.values()),'newAgencyOutcomeObservations':1,'existingMeasuresStructured':3,'dispositions':{st:{status:n for (s,status),n in counts.items() if s==st} for st in sorted({s for s,status in counts})},'states':state_counts,'evidenceSha256':hashlib.sha256((DATA/'providerSupplementalClinicalEvidence.json').read_bytes()).hexdigest(),'rows':audit}
    write(a.audit,report)
    print(json.dumps({k:v for k,v in report.items() if k not in ('rows','states')},indent=2))
if __name__=='__main__':main()
