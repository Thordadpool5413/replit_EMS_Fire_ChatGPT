#!/usr/bin/env python3
"""Integrate reviewed clinical evidence into the app's existing exact provider-key contract.
Run from repository root against the pinned acquisition artifacts. No production writes.
"""
import argparse, collections, hashlib, json, pathlib, re, subprocess, sys
P=pathlib.Path
ROOT=P(__file__).resolve().parents[2]
APP=ROOT/'artifacts/ems-territory-intelligence'
DATA=APP/'src/data'
def read(p): return json.loads(p.read_text())
def write(p,j): p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(j,ensure_ascii=False,indent=2)+'\n')
def patch(p,a,b):
    t=p.read_text()
    if b in t:return
    if t.count(a)!=1:raise ValueError('Unexpected source contract: '+str(p)+' '+a[:120])
    p.write_text(t.replace(a,b))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def key(r):
    ref=r['ref']; st=ref['state']; s=ref['source']; id=ref['id']
    if s=='registry':return id.replace('usfa:','FDID:',1).replace('nppes:','NPI:',1)
    if s=='state-ems':return 'STATE-EMS:'+st+':'+('license' if st in ('FL','MA') else 'agency-code')+':'+id
    if s=='neris':return 'NERIS:'+id
    if s=='regional-ems':return id
    raise ValueError(ref)
def norm(s):return re.sub(r'[^A-Z0-9]','',str(s or '').upper())
def npi_ok(n):
    return bool(re.fullmatch(r'\d{10}',n)) and sum((d*2-9 if d>=5 else d*2) if i%2 else d for i,d in enumerate(map(int,reversed('80840'+n))))%10==0
def main():
    p=argparse.ArgumentParser()
    for a in ['source','identity','ledger','directory','cms-provider','cms-service','cms-quality','report']:p.add_argument('--'+a,type=P,required=True)
    args=p.parse_args()
    report=args.report;report.mkdir(parents=True,exist_ok=True)
    tx=report/'tx-roster.json';audit=report/'tx-roster-audit.json'
    subprocess.run([sys.executable,str(ROOT/'scripts/data/prepare_clinical_roster.py'),'--source',str(args.source),'--identity',str(args.identity),'--ledger',str(args.ledger),'--directory',str(args.directory),'--output',str(tx),'--audit',str(audit)],check=True)
    roster=read(tx);assert len(roster)==988
    profiles={}; by_state=collections.Counter()
    for f in sorted(args.directory.glob('*.json')):
        if not re.fullmatch(r'[A-Z]{2}\.json',f.name):continue
        for row in read(f):
            k=key(row);assert k not in profiles,(k,row)
            profiles[k]=row;by_state[f.stem]+=1
    assert len(profiles)==45580 and len(by_state)==51
    # V9 mapped institutional roles. No NPI or license is asserted for these named roles.
    county_url='https://dconc.gov/DurhamCo-News/Durham-County-EMS-Nationally-Recognized-for-its-Commitment-to-Quality-Care.htm'
    duke_url='https://emergencymedicine.duke.edu/education/residency-programs/emergency-medicine-residency-program/program-structure'
    seattle_url='https://em.uw.edu/education/fellowships/ems-fellowship/faculty-and-fellows'
    roles=[
      ('NPI:1437159613','Durham County EMS','Anjni Joiner','EMS medical director',county_url,'2026-06-26','County EMS system role; NC license and NPI not independently verified.'),
      ('NPI:1437159613','Durham County EMS','Erin Hanlin','Associate medical director',duke_url,None,'Associate role; NC license and NPI not independently verified.'),
      ('FDID:AZ:11223','Tucson Fire Department','Joshua B Gaither','Medical director','https://medicine.arizona.edu/person/joshua-b-gaither',None,'Institutional biography; AZ license and NPI not independently verified.'),
      ('FDID:VA:08700','Henrico County Division of Fire','Jeffrey Ferguson','Operational medical director','https://henrico.gov/fire/about-us/sections-2/',None,'Operational role; license and NPI not independently verified.'),
      ('FDID:MI:08207','City of Detroit Fire Department','Robert Dunne','Medical director','https://detroitmi.gov/departments/detroit-fire-department/dfd-leadership/dr-robert-dunne-md-facep-faems',None,'Municipal listing; license and NPI not independently verified.'),
      ('FDID:AK:23100','Anchorage Fire Department','Michael Levy','Medical director','https://www.muni.org/departments/fire/division_directory.php',None,'Municipal listing; license and NPI not independently verified.'),
      ('FDID:WA:17M15','Seattle Fire Department','Michael Sayre','Medical director',seattle_url,None,'Institutional listing; license and NPI not independently verified.'),
      ('FDID:WA:17M15','Seattle Fire Department','Andrew Latimer','Associate medical director',seattle_url,None,'Associate role; license and NPI not independently verified.'),
    ]
    additional={}
    for k,expected,name,role,url,date,scope in roles:
        assert norm(profiles[k]['name'])==norm(expected),(k,profiles[k]['name'],expected)
        entry=additional.setdefault(k,dict(registryKey=k,registryName=profiles[k]['name'],medicalOversight=[]))
        entry['medicalOversight'].append(dict(id='v9:official:'+k+':'+norm(name),person=dict(name=name,license='Not independently verified'),role=role+' (official source reported)',scope=scope,observedOn='2026-12-02',source=dict(label='Published agency or institutional appointment evidence',date=date or 'Accessed 2026-12-02; publication date not stated',url=url),corroboration=[]))
    durham=additional['NPI:1437159613']
    durham['quality']=[]
    for label,value,bound,kind,cohort,measure in [
        ('Survival after EMS-treated cardiac arrest',16.3,None,'outcome','EMS-treated cardiac arrest; source does not provide numerator or denominator','durham-2025-cardiac-arrest-survival'),
        ('Shockable rhythm patients receiving bystander CPR and/or AED',70,'>','process','Patients with shockable rhythm; more than 70% reported, exact rate unavailable','durham-2025-bystander-cpr-aed')]:
        metric=dict(label=label,value=value,format='percent',reportingPeriod='2025',context='Agency-reported observation. Not a measure of individual physician performance.',clinicalObservation=dict(measureId=measure,scope='provider',kind=kind,reporter='Durham County EMS',cohort=cohort,numerator=None,denominator=None),source=dict(label='Durham County EMS quality announcement',date='2026-06-26',url=county_url))
        if bound:metric['reportedComparison']=bound
        durham['quality'].append(metric)
    evidence=sorted(roster+list(additional.values()),key=lambda e:e['registryKey'])
    assert len(evidence)==994 and len({r['registryKey'] for r in evidence})==994
    assert all(r['registryKey'] in profiles and norm(r['registryName'])==norm(profiles[r['registryKey']]['name']) for r in evidence)
    write(DATA/'providerNationalClinicalEvidence.json',evidence)
    # Only expose CMS rows for published, license-matched oversight identities.
    # Include the existing Florida/Austin evidence, never provisional V9 physician candidates.
    allowed={m['person']['npi'] for r in roster for m in r['medicalOversight']}
    fl=read(DATA/'providerFloridaMqaBatch.json')
    allowed.update(str(r['npi']) for r in fl['records'] if r.get('npi'))
    allowed.update(re.findall(r"npi:\s*'(\d{10})'",(DATA/'providerMedicalDirection.ts').read_text()))
    assert all(npi_ok(n) for n in allowed)
    datasets=[
        ('annual',args.cms_provider/'provider-matched.json','provider',413,'Rndrng_NPI'),
        ('procedures',args.cms_service/'service-matched.json','service',2249,'Rndrng_NPI'),
        ('measures',args.cms_quality/'mips-measure-matched.json','mips-measure',212,'NPI'),
        ('scores',args.cms_quality/'mips-overall-matched.json','mips-overall',175,'NPI')]
    sources={}; people={n:{} for n in sorted(allowed)};counts={}; seen={}
    def project(row,keys):return {k:row[k] for k in keys if k in row and row[k] not in ('',None)}
    for field,path,kind,expected,npi_field in datasets:
        doc=read(path);assert doc['kind']==kind and doc['source']['year']==2024 and doc['matched_rows']==len(doc['rows'])==expected
        assert doc['target_count']==528
        sources[field]={'url':doc['source']['url'],'year':2024,'dataset':doc['source']['dataset'],'sha256':doc['source_sha256'],'matchedArtifactSha256':sha(path)}
        c=collections.Counter(); identities=set()
        for raw in doc['rows']:
            row={k.strip():v for k,v in raw.items()};n=str(row[npi_field]);assert npi_ok(n)
            if n not in allowed:continue
            if field in ('annual','procedures'):assert row['Rndrng_Prvdr_Ent_Cd']=='I'
            if field=='annual':
                record=project(row,['Rndrng_Prvdr_Type','Tot_Benes','Tot_Srvcs','Tot_Sbmtd_Chrg','Tot_Mdcr_Alowd_Amt','Tot_Mdcr_Pymt_Amt'])
                assert field not in people[n]
                people[n][field]=record
            else:
                keys={'procedures':['HCPCS_Cd','HCPCS_Desc','Place_Of_Srvc','Tot_Benes','Tot_Srvcs','Avg_Sbmtd_Chrg','Avg_Mdcr_Alowd_Amt','Avg_Mdcr_Pymt_Amt'],'scores':['Org_PAC_ID','source','final_MIPS_score','Quality_category_score'],'measures':['Ind_PAC_ID','measure_cd','measure_title','collection_type','prf_rate','patient_count','star_value','attestation_value']}[field]
                record=project(row,keys);people[n].setdefault(field,[]).append(record)
            c['rows']+=1;identities.add(n)
        c['npis']=len(identities);counts[field]=dict(c)
    write(DATA/'providerPhysicianCmsSnapshot.json',dict(year=2024,sources=sources,physicians=people))
    # Preserve existing data model and application evidence assembly; append only exact-key records.
    p=DATA/'providerProfileEvidence.ts'
    patch(p,"import { providerMedicalDirection } from './providerMedicalDirection';","import { providerMedicalDirection } from './providerMedicalDirection';\nimport nationalClinicalEvidence from './providerNationalClinicalEvidence.json';")
    # Keep the authoritative existing registry name before supplemental clinical observations.
    t=p.read_text()
    previous='  ...providerMedicalDirection,\n  ...nationalClinicalEvidence as ProviderEvidence[],\n'
    if previous in t:
        p.write_text(t.replace(previous,'  ...providerMedicalDirection,\n',1))
    patch(p,'  ...northCarolinaCountyEmsEvidence,\n] satisfies ProviderEvidence[];','  ...northCarolinaCountyEmsEvidence,\n  // Keep the pre-existing registry identity authoritative; clinical observations supplement it.\n  ...nationalClinicalEvidence as ProviderEvidence[],\n] satisfies ProviderEvidence[];')
    patch(p,"  comparison?: 'apparatus';","  comparison?: 'apparatus';\n  /** A published bound, not an exact measured value. */\n  reportedComparison?: '>' | '<' | '>=' | '<=';")
    p=APP/'src/services/providerCardIntelligence.ts'
    patch(p,"export function formatProviderMetric(metric: Pick<DepartmentMetric, 'value' | 'format'>) {","export function formatProviderMetric(metric: Pick<DepartmentMetric, 'value' | 'format' | 'reportedComparison'>) {")
    patch(p,"  return metric.value.toLocaleString('en-US') + (metric.format === 'percent' ? '%' : '');","  return (metric.reportedComparison ?? '') + metric.value.toLocaleString('en-US') + (metric.format === 'percent' ? '%' : '');")
    p=APP/'src/components/profile/ProviderMetrics.tsx'
    patch(p,"const comparable = metrics.filter(metric => metric.comparison === 'apparatus');","const comparable = metrics.filter(metric => metric.comparison === 'apparatus' && !metric.reportedComparison);")
    patch(p,"rows.every(row => row.format === rows[0].format && row.value >= 0", "rows.every(row => !row.reportedComparison && row.format === rows[0].format && row.value >= 0")
    patch(p,"metric.format === 'percent' && metric.value >= 0 && metric.value <= 100 &&","metric.format === 'percent' && !metric.reportedComparison && metric.value >= 0 && metric.value <= 100 &&")
    p=APP/'src/components/profile/ProviderPublicSources.tsx'
    patch(p,"import { ProviderFundingEntry, ProviderSourceLink } from './ProviderEquipmentFunding';","import { ProviderFundingEntry, ProviderSourceLink } from './ProviderEquipmentFunding';\nimport { PhysicianCmsEvidence } from './PhysicianCmsEvidence';")
    patch(p,"          <p className=\"pr-muted\">Physician license {row.person.license}</p>","          <p className=\"pr-muted\">Physician license {row.person.license}</p>")
    patch(p,"            url: 'https://npiregistry.cms.hhs.gov/provider-view/' + row.person.npi,\n          }} />}","            url: 'https://npiregistry.cms.hhs.gov/provider-view/' + row.person.npi,\n          }} />}\n          {row.person.npi && <PhysicianCmsEvidence npi={row.person.npi} />}")
    # Coverage uses actual assembled route keys; unknown != no medical direction.
    per_state={}
    for st,n in sorted(by_state.items()):
        rows=[e for e in evidence if profiles[e['registryKey']]['ref']['state']==st]
        per_state[st]={'directoryProfiles':n,'newIntegratedProfiles':len(rows),'newNamedRoles':sum(len(r['medicalOversight']) for r in rows),'newAgencyQualityRows':sum(len(r.get('quality',[])) for r in rows)}
    result={'edition':'2026-12-02','scope':'App integration of source-matched roster roles and documented institutional roles; directory denominator not legal EMS eligibility.','profiles':len(profiles),'sourceRoutes':70553,'newProfiles':len(evidence),'newTexasProfiles':len(roster),'newOfficialRoleProfiles':len(additional),'newOfficialRoles':len(roles),'newAgencyQualityRows':2,'publishedPhysicianNpis':len(allowed),'cmsCounts':counts,'stateCoverage':per_state,'txAudit':read(audit),'evidenceSha256':sha(DATA/'providerNationalClinicalEvidence.json'),'cmsSha256':sha(DATA/'providerPhysicianCmsSnapshot.json')}
    write(report/'integration-audit.json',result);write(ROOT/'docs/clinical-intelligence/2026-12-02-app-integration-audit.json',result);print(json.dumps({k:v for k,v in result.items() if k!='stateCoverage'},indent=2))
if __name__=='__main__':main()
