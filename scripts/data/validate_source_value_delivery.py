"""Independent retained-source receipt audit. No API calls or database writes.

The original six-family integration validator supplies expected records from its
independent canonical bindings. This module checks typed leaf values and actual
array positions, not merely matching field names or source row IDs. The native
PECOS and Missouri records are separately compared with the generated shards.
"""
import json
from collections import Counter, defaultdict
from pathlib import Path

APP=Path('artifacts/ems-territory-intelligence/dist/public/data/providers')
OUT=Path('generated-artifacts/provider-intelligence/source-value-delivery-validation.json')
ROOT=Path('research/clinical-intelligence')

def read(path):
    return json.loads(path.read_text(encoding='utf-8'))

def leaves(value,field='',path=''):
    if value is None or value=='': return
    if isinstance(value,list):
        for i,v in enumerate(value,1):
            yield from leaves(v,field+'[]',path+'['+str(i)+']')
    elif isinstance(value,dict):
        for key,v in value.items():
            yield from leaves(v,field+'.'+key if field else key,path+'.'+key if path else key)
    elif type(value) in (str,int,float,bool):
        yield {'field':field,'path':path,'value':value}
    else: raise AssertionError('Unsupported scalar type')

def scalar(value):
    # JSON has one number type; bool is separate even though Python bool subclasses int.
    if type(value) is bool: return ('boolean',value)
    if type(value) is str: return ('string',value)
    if type(value) in (int,float): return ('number',value)
    raise AssertionError('Invalid projected scalar')

def row_key(fields):
    return tuple(sorted((f['field'],f['path'],*scalar(f['value'])) for f in fields))

def check_values(expected,actual,allowed):
    expected_rows=Counter((group,row_key([f for f in leaves(row) if f['field'] in allowed[group]])) for group,rows in expected.items() for row in rows)
    actual_rows=Counter((r['groupId'],row_key(r['fields'])) for r in actual)
    assert expected_rows==actual_rows,'Missing, changed, extra or duplicate typed source row'
    assert all(len(r['fields']) and all(f['field'] in allowed[r['groupId']] for f in r['fields']) for r in actual),'Unregistered delivered field'
    for r in actual:
        if r['groupId']=='secondary-practice-details':
            fields={f['field']:f['value'] for f in r['fields']}
            # Scope is verified independently of the implementation's classifier.
            expected_scope={'linked_operating_identity':'geography','linked_billing_identity':'billing-organization'}.get(fields.get('relationship'))
            assert expected_scope is not None and r.get('scope')==expected_scope, 'Incorrect secondary practice relationship scope'
        if r['groupId']=='historical-station-identity-only':
            fields={f['field']:f['value'] for f in r['fields']}
            assert r['scope']=='station' and fields['scope']=='historical-site-identity-only'
            assert fields['sourceId'].startswith(fields['state']+'/')
        for key,prefix in [('sourceRecordId','src:'),('associationId','assoc:'),('observationId','obs:'),('revisionId','rev:')]:
            v=r[key]; assert v.startswith(prefix) and len(v)==len(prefix)+64 and all(c in '0123456789abcdef' for c in v[len(prefix):]),key
    return {'rows':len(actual),'values':sum(len(r['fields']) for r in actual)}

def native_eligibility(root):
    manifest=read(ROOT/'pecos-q4-2026/manifest.json')
    native={}
    for state,count in manifest['stateRows'].items():
        rows=read(ROOT/('pecos-q4-2026/'+state+'.json'));assert len(rows)==count
        for npi,eid,pac,organization,flag in rows:
            assert eid not in native and flag in ('Y','N')
            native[eid]={'npi':npi,'enrollmentId':eid,'pacId':pac,'organization':organization,'enrollmentState':state,'multipleNpi':flag=='Y'}
    assert len(native)==manifest['sourceRows']
    mo=read(ROOT/'mo-operating-credentials-2026-12-02.json');credentials={}
    for source in mo['sources']:
        assert len(source['rows'])==source['count']
        for r in source['rows']:
            key=(source['scope'],r[source['identifierField']]);assert key not in credentials
            credentials[key]={'credential':key[1],'scope':key[0],'classification':r['service_classification'],'organization':r['service_name'],'street':r.get('service_street_1') or '', 'city':r.get('service_city') or '', 'zip':r.get('service_postal_code') or '', 'county':r.get('service_county') or '', 'reportedState':r.get('service_state') or '', 'sourceUrl':source['url']}
    enroll_count=cred_count=0;seen_enroll=set();seen_cred=set()
    states=read(root/'reconciliation-national.json')['states']
    for state in states:
        shard=read(root/('official-eligibility-'+state+'.json'))
        assert shard['enrollmentExtractDate']==manifest['extractDate'] and shard['enrollmentSourceUrl']==manifest['sourceCsvUrl']
        assert shard['credentialObservedOn']==mo['observedOn']
        for profile in shard['byProfile'].values():
            for r in profile['enrollments']:
                eid=r['enrollmentId'];assert eid not in seen_enroll and r==native[eid] and r['enrollmentState']==state,(state,eid)
                seen_enroll.add(eid);enroll_count+=1
            for r in profile['credentials']:
                key=(r['scope'],r['credential']);assert key not in seen_cred and state=='MO'
                assert {k:v for k,v in r.items() if k!='matchBasis'}==credentials[key],key
                assert r.get('matchBasis') in (None,'reviewed_source_native_credential')
                seen_cred.add(key);cred_count+=1
    return {'nativeEnrollmentRows':enroll_count,'nativeCredentialRows':cred_count,'nativeEnrollmentUniverse':len(native),'nativeCredentialUniverse':len(credentials)}

class ReceiptAudit:
    def __init__(self,root):
        self.root=root;self.state=None;self.shard=None;self.visited=set();self.total=Counter();self.families=Counter()
    def __call__(self,state,route,expected,allowed):
        if self.state!=state:
            self.finish_state();self.state=state;self.visited=set();self.shard=read(self.root/('source-delivery-supplemental-'+state+'.json'))
            assert self.shard['state']==state and self.shard['scope']=='supplemental'
        assert route not in self.visited;self.visited.add(route)
        receipt=self.shard['providers'][route];actual=receipt['rows']
        counts=check_values(expected,actual,allowed);self.total.update(counts)
        assert receipt['counts']['registeredFields']==counts['values']
        assert receipt['counts']['projectionRows']==counts['rows']
        self.families.update(r['groupId'] for r in actual)
    def finish_state(self):
        if self.shard is not None:assert self.visited==set(self.shard['providers']),self.state

COUNT_KEYS=('profiles','projectionRows','sourceRows','summaryRows','metadataRows','preparationItems','registeredFields','unmappedFields','sourceRevisions','contentFallbackRows','unavailable')

def verify_delivery_population(root,family):
    n=read(root/('source-delivery-'+family+'-national.json'));assert n['scope']==family and len(n['states'])==51
    contract=read(Path('DATA_DISPLAY_MAPPING.json'))
    destinations=contract['sourceContextDelivery']['functionalDestinations']
    destination_by_group={g:d['id'] for d in destinations for g in d['groups']}
    assert len(destination_by_group)==sum(len(d['groups']) for d in destinations)==len(contract['fullStackLineage']['groups'])
    assert set(destination_by_group)=={g['id'] for g in contract['fullStackLineage']['groups']}
    def add_functional(target,source):
        for key,(rows,fields) in source.items():
            pair=target.setdefault(key,[0,0]);pair[0]+=rows;pair[1]+=fields
    grand=Counter();counties_all=set();functional_grand={}
    for state,state_total in n['states'].items():
        s=read(root/('source-delivery-'+family+'-'+state+'.json'))
        bindings=read(root/('clinical-linkage-'+state+'.json'))
        baseline=read(root/(('field-lineage-' if family=='public' else 'integration-verification-')+state+'.json'))['providers']
        assert s['state']==state and s['scope']==family and set(s['providers'])==set(bindings)==set(baseline)
        totals=Counter();counties=defaultdict(Counter);functional_state={};functional_counties=defaultdict(dict)
        for route,r in s['providers'].items():
            c=r['counts'];assert set(c)==set(COUNT_KEYS)-{'profiles'}
            assert all(type(v) is int and v>=0 for v in c.values())
            assert c['projectionRows']==c['sourceRows']+c['summaryRows']+c['metadataRows']==sum(r['groupRows'].values())
            assert c['preparationItems']<=min(c['sourceRows'],12) and c['sourceRevisions']<=c['sourceRows']
            assert len(r['valueDigest'])==64
            b=baseline[route];mapped=sum(b['mapped'].values()) if family=='public' else b['mapped'];unknown=sum(b['unmapped'].values()) if family=='public' else b['unmapped']
            assert c['registeredFields']==mapped and c['unmappedFields']==unknown,(state,route)
            expected={}
            for group,num in r['groupRows'].items():
                dest=destination_by_group[group]
                fields=sum(n for path,n in b['mapped'].items() if path.split(':',1)[0]==group) if family=='public' else sum(len(row['fields']) for row in r['rows'] if row['groupId']==group)
                add_functional(expected,{dest:[num,fields]})
            assert expected==r['functionalDestinations'],(family,state,route,'functional destination conservation')
            assert sum(v[0] for v in expected.values())==c['projectionRows'] and sum(v[1] for v in expected.values())==c['registeredFields']
            add_functional(functional_state,expected)
            totals.update(dict(c,profiles=1))
            for county in set(bindings[route]['counties']):
                counties[county].update(dict(c,profiles=1));add_functional(functional_counties[county],expected)
        assert dict(totals)==state_total==s['summary']
        assert {k:dict(v) for k,v in counties.items()}==s['counties']
        assert s['functionalDestinations']=={'summary':functional_state,'counties':dict(functional_counties)}
        assert n['functionalDestinations']['states'][state]==functional_state
        add_functional(functional_grand,functional_state)
        counties_all.update(counties);grand.update(totals)
    assert dict(grand)==n['national'] and grand['profiles']==read(root/'reconciliation-national.json')['profiles']
    assert n['functionalDestinations']['national']==functional_grand
    return {'functionalDestinationCounts':functional_grand,'profileAssociations':dict(grand),'states':len(n['states']),'countiesWithAssociatedProfiles':len(counties_all),'uniqueSourceRecordsWithinFamily':n['uniqueSourceRecordsWithinFamily'],'uniqueSourceRevisionsWithinFamily':n['uniqueSourceRevisionsWithinFamily']}

def expected_afg_projection(row):
    native=row['id'].rsplit('/',1)[-1]
    obs=row['fundingObservation']
    expected={'evidenceType':'fema-afg','evidenceId':'fema-afg:'+native,'documentId':native,
              'awardCode':obs['awardNumber'],'recipient':row['label'],'fiscalYear':obs['fiscalYear'],'source.url':obs['sourceUrl']}
    assert obs['sourceUrl'].endswith('/'+native)
    assert isinstance(expected['recipient'],str) and expected['recipient']
    if obs['awardAmount'] is not None:expected['amount']=obs['awardAmount']
    return expected

def check_afg_projection(expected,actual):
    expected_keys=Counter(tuple(sorted((k,*scalar(v)) for k,v in row.items())) for row in expected)
    assert len({r['evidenceId'] for r in expected})==len(expected)
    assert set(actual)==({'funding','retained-awards'} if expected else set()),'Missing or unexpected FEMA funding destination'
    for group,rows in actual.items():
        assert isinstance(rows,list)
        assert len({r['evidenceId'] for r in rows})==len(rows),'Duplicate FEMA award projection'
        keys=Counter(tuple(sorted((k,*scalar(v)) for k,v in row.items())) for row in rows)
        assert keys==expected_keys,('FEMA projected native award or typed value mismatch',group)
    return len(expected)

def verify_afg_population(root):
    ledger=read(root/'reconciliation-source-funding-afg.json')
    national=read(root/'reconciliation-national.json')
    assert ledger['dataset']=='funding-afg'
    assert len({r['id'] for r in ledger['records']})==len(ledger['records'])==national['national']['funding-afg']['records']
    expected=defaultdict(list)
    for row in ledger['records']:
        if row['status']!='linked':continue
        routes=row['routes']
        assert len(routes)==1 and routes[0]['state']==row['sourceState']
        r=routes[0]
        expected[(r['state'],r['route'])].append(expected_afg_projection(row))
    linked=0;profiles=0;with_awards=0;by_state={}
    for state in sorted(national['states']):
        shard=read(root/('source-delivery-public-'+state+'.json'))
        count=0
        for route,receipt in shard['providers'].items():
            n=check_afg_projection(expected.pop((state,route),[]),receipt.get('afgObservations',{}))
            count+=n;profiles+=1;with_awards+=bool(n)
        linked+=count;by_state[state]=count
    assert not expected,'Linked FEMA award missing from canonical profile receipts'
    assert linked==national['national']['funding-afg']['linked'] and profiles==national['profiles']
    return {'linkedNativeAwards':linked,'providerProfilesChecked':profiles,'profilesWithLinkedAwards':with_awards,'deliveryGroups':['funding','retained-awards'],'checkedGroupRows':linked*2,'byState':by_state,'scope':'Exact typed original award fields in build projections; source ledger independently reconciled against retained FEMA edition. Not payment, ownership, current opportunity or production verification.'}


def check_medicaid_projection(expected, actual):
    def key(row):
        assert set(row)=={'npi','year','claimLines','paidCents','sourceUrl','scope'}
        assert type(row['claimLines']) is int and type(row['paidCents']) is int
        return tuple(sorted(row.items()))
    assert len({(r['npi'],r['year']) for r in expected})==len(expected)
    assert len({(r['npi'],r['year']) for r in actual})==len(actual)
    assert Counter(map(key,expected))==Counter(map(key,actual)), 'Medicaid native value, scope or source mismatch'
    return len(expected)


def verify_medicaid_population(root):
    # Read original retained HHS shards independently of the TypeScript projection.
    app=Path('artifacts/ems-territory-intelligence')
    source='https://opendata.hhs.gov/datasets/medicaid-provider-spending'
    ledger=read(root/'billing-reconciliation-national.json')['byNpi']
    national=read(root/'reconciliation-national.json')
    expected=defaultdict(list)
    native_rows=linked_native_rows=0
    for prefix in range(10,20):
        name=str(prefix)+'.json'
        original=read(app/'public/data/medicaid'/name)
        assert read(root.parent/'medicaid'/name)==original, 'Published Medicaid shard differs from retained source'
        for npi,years in original.items():
            assert npi[:2]==str(prefix) and npi in ledger
            entry=ledger[npi]
            assert entry['rows']['medicaidYears']==len(years)
            routes={(r['state'],r['route']) for r in entry['routes']}
            assert len(routes)==len(entry['routes'])
            for year,values in years.items():
                assert len(year)==4 and year.isascii() and year.isdigit()
                assert len(values)==2 and all(type(v) is int and abs(v)<=9007199254740991 for v in values)
                native_rows+=1
                linked_native_rows+=bool(routes)
                row={'npi':npi,'year':year,'claimLines':values[0],'paidCents':values[1],'sourceUrl':source,'scope':'billing-organization'}
                for route in routes:
                    expected[route].append(row)
    profiles=linked_profiles=projected=0
    by_state={}
    for state in sorted(national['states']):
        count=0
        shard=read(root/('source-delivery-public-'+state+'.json'))
        for route,receipt in shard['providers'].items():
            n=check_medicaid_projection(expected.pop((state,route),[]),receipt.get('medicaidObservations',[]))
            assert n==receipt['groupRows'].get('medicaid',0)
            count+=n
            profiles+=1
            linked_profiles+=bool(n)
        lineage=read(root/('field-lineage-'+state+'.json'))
        assert lineage['summary']['mapped'].get('medicaid:sourceUrl',0)==count
        projected+=count
        by_state[state]=count
    assert not expected, 'Linked Medicaid observations missing canonical receipts'
    assert profiles==national['profiles']
    lineage=read(root/'field-lineage-national.json')
    assert lineage['national']['mapped'].get('medicaid:sourceUrl',0)==projected
    return {'retainedNativeAnnualRows':native_rows,'linkedNativeAnnualRows':linked_native_rows,'providerAssociationsVerified':projected,'providerProfilesChecked':profiles,'profilesWithMedicaid':linked_profiles,'byState':by_state,'scope':'Exact source NPI/year, signed integer claim-line counts, paid cents, source reference and billing-organization scope; not unique transports, agency revenue, current reimbursement or production certification.'}


def verify_merced_intended_apparatus(root):
    # Independent expected values from city council file 26-798 (passed 2026-10-05).
    route = 'registry/usfa:CA:24030'
    field = 'equipment:assetContext.capitalProject.intendedApparatus'
    snapshot = read(root/'equipment-evidence-priority.json')
    providers = [p for p in snapshot['providers'] if p['evidenceKey']=='CA/'+route]
    assert len(providers)==1
    provider = providers[0]
    assert '06047' in {c['fips'] for c in provider['associatedCounties']}
    records = [r for r in provider['equipment'] if r.get('assetContext',{}).get('capitalProject',{}).get('projectId')=='merced-council-26-798']
    assert len(records)==1
    row = records[0]; asset = row['assetContext']; project = asset['capitalProject']
    assert (row['manufacturer'],row['model'],row['quantity'],row['status'],row['approvedOn'])==('Stryker','LIFEPAK 35',1,'Purchase approved','2026-10-05')
    assert (project['intendedApparatus'],project['purpose'],project['stage'],project['packageAmount'],project['procurementMethod'])==('Truck 51','acquisition','authorization',60000,'cooperative')
    assert 'Fund 2003' in project['fundingBasis'] and 'Measure Y' in project['fundingBasis']
    assert asset['quantityBasis']=='authorized' and not asset.get('allocations') and not asset.get('events')
    assert not any(row.get(k) for k in ('paidOn','lastPurchasedOn','acquiredOn'))
    assert 'availableFundingAmount' not in project
    assert 'ID=8257494' in row['source']['url']
    state=read(root/'field-lineage-CA.json'); national=read(root/'field-lineage-national.json')
    assert state['providers'][route]['mapped'][field]==1
    assert state['counties']['06047']['mapped'][field]>=1
    assert state['summary']['mapped'][field]==national['states']['CA']['mapped'][field]
    assert national['national']['mapped'][field]==sum(s['mapped'].get(field,0) for s in national['states'].values())
    return {'provider':'CA/'+route,'county':'06047','sourceFile':'26-798','intendedApparatus':'Truck 51','authorizedQuantity':1,'authorizationCeiling':60000,'scope':'Council authorization and geographic build projection; no installation, replacement, payment or live browser certification.'}

def main():
    # Reuse the existing independent source reconstruction and identity validation.
    from validate_integration_verification import validate
    audit=ReceiptAudit(APP);baseline=validate(APP,receipt_check=audit);audit.finish_state()
    assert audit.total['values']==baseline['mapped']
    assert audit.families==Counter(baseline['rows'])
    report={'publicProjection':verify_delivery_population(APP,'public'),'supplementalProjection':verify_delivery_population(APP,'supplemental'),'independentSupplementalValues':dict(audit.total),'independentSupplementalFamilies':dict(audit.families),'nativeEligibility':native_eligibility(APP),'nativeFemaAwardProjection':verify_afg_population(APP),'nativeMedicaidProjection':verify_medicaid_population(APP),'nativeMercedIntendedApparatus':verify_merced_intended_apparatus(APP),'limitations':'Original-value comparisons cover the seven retained supplemental families against independently reconstructed source shards and native PECOS/Missouri credential values. Linked FEMA AFG award IDs, original amounts, recipient, year and source URL are independently checked in both public funding groups. Medicaid NPI/year tuples and source locators are independently checked against retained shards and verified billing routes. Other registered groups are checked against the public projection, not independently against all upstream documents. Browser and production checks remain separate.'}
    OUT.parent.mkdir(parents=True,exist_ok=True);OUT.write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report))
if __name__=='__main__':main()
