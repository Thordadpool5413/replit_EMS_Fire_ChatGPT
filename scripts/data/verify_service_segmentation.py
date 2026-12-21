"""Independent check of every exported canonical provider's reported service dimensions.
No application JS imports. Counts are not operating authority or exclusive market segments.
"""
from collections import defaultdict, Counter
from datetime import date
import math
import re
import json
from pathlib import Path

ROOT = Path('artifacts/ems-territory-intelligence/dist/public/data/providers')
OUT = Path('generated-artifacts/provider-intelligence')
CLINICAL = ('EMR','EMT','BLS','AEMT','ALS','ALS Advanced','Paramedic','Critical care')
TRANSPORT = ('Transport','Nontransport','Air transport')
PAIRS = [c+'/'+t for c in CLINICAL for t in TRANSPORT]
ORGANIZATION = ('fire','ems','combined')

def read(path):
    return json.loads(path.read_text())

def blank():
    return {'providers':0,'organization':dict.fromkeys(ORGANIZATION,0),'clinical':dict.fromkeys(CLINICAL,0),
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
    assert row['kind'] in ORGANIZATION
    return {'providers':1,'organization':{row['kind']:1},'clinical':{k:1 for k in clinical},
            'transport':{k:1 for k in transport},'pairs':{k:1 for k in pairs},
            'clinicalUnreported':int(not clinical),'transportUnreported':int(not transport),
            'noMedicalReported':int(no_med),'conflictingMedicalScope':int(conflict),
            'communityParamedicine':int(community),'noSourceClassification':int(not obs)}

def accumulate(dst, src):
    for key, value in src.items():
        if isinstance(value,dict):
            for k,v in value.items(): dst[key][k]+=v
        else: dst[key]+=value

def verify_missouri_credentials(population, original, audit, review, direction):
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
    # Replay the additional independently reviewed organization crosswalk from
    # its actual original license and roster editions, never name-only matches.
    # The native credential and medical-direction observation must be the
    # same source edition. The reviewed NPPES crosswalk has its own (possibly
    # later) observation date; it must not predate the evidence it verifies.
    source_day = original['observedOn']
    review_day = review['observedOn']
    assert valid_day(source_day) and direction['observedOn'] == source_day, 'Missouri native source editions differ'
    assert valid_day(review_day) and review_day >= source_day, 'Missouri crosswalk predates the native evidence or has an invalid date'
    reviewed_routes = set()
    for link in review['records']:
        ident = link['rosterScope'] + ':' + link['credential']
        scope, row, _ = native[ident]
        assert scope == 'ground' and row['service_classification'] == 'Ground Ambulance'
        assert link['sourceObservedOn'] == original['observedOn'] and link['role'] == 'Medical Director'
        assert row['service_name'] == link['agency']
        assert {key:row[field] for key,field in [('street','service_street_1'),('city','service_city'),('zip','service_postal_code'),('county','service_county'),('state','service_state')]} == link['sourceLocation']
        matches = [r for source in direction['sources'] if source['scope']==scope and source['url']==link['sourceUrl']
                   for r in source['rows'] if r.get('service_license_number')==link['credential']
                   and r['user_full_name']==link['person'] and r['service_user_position']==link['role']]
        assert len(matches)==1 and all(matches[0].get(k)==v for k,v in row.items()), ident
        npi = link['nppes']['npi']
        assert link['registryKey']=='NPI:'+npi and link['nppes']['enumerationType']=='organization' and link['nppes']['status']=='A'
        route = 'registry/nppes:'+npi
        assert route not in reviewed_routes and dispositions[ident]['candidates']==[route], ident
        assert dispositions[ident]['status'] in ('mapped_exact_name_street_zip','mapped_reviewed_source_native_credential'), ident
        reviewed_routes.add(route)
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
            'profilesWithCredentialObservations':len(seen),'reviewedClinicalRosterCredentialProfiles':len(reviewed_routes),'newReportedTransportProfiles':new_transport,
            'newSourceClassificationProfiles':new_source,'countiesWithCredentialProfiles':len(counties),
            'countiesWithNewReportedTransportProfiles':len(new_transport_counties),'unassignedCredentialProfiles':unassigned}

def verify_texas_provider_licenses(population, roster, ledger):
    day = roster['retrievedAt']
    assert valid_day(day) and roster['jurisdiction']=='TX'
    url = roster['sources']['provider']['sourceUrl']
    assert url=='https://www.dshs.texas.gov/sites/default/files/CP-EMSTraumaSystems/compliance/docs/emsproviderroster.xlsx'
    licenses = {r['sourceKey']:r for r in roster['records'] if r['rosterKind']=='provider'}
    assert len(licenses)==roster['sources']['provider']['count']
    expected=Counter()
    for entry in ledger['records']:
        key=entry['id'].rsplit('/',1)[-1]
        if key not in licenses or entry['status']!='linked' or entry['sourceState']!='TX':
            continue
        r=licenses[key]
        assert len(entry['routes'])==1 and entry['routes'][0]['state']=='TX'
        assert key=='TX-DSHS:license:'+r['identifier']
        if (r['licenseType']!='Emergency Medical Service Provider' or r['licenseRankAsReported']!='EMS Provider'
            or r['status']!='Current' or r['secondaryStatus'] or r['licenseDateConflict']
            or not all(valid_day(r[k]) for k in ('issuedOn','expiresOn')) or not r['issuedOn']<=day<=r['expiresOn']):
            continue
        obs=dict(original=r['licenseType'], source='Texas DSHS source roster', url=url, date=day,
                 basis='tx-provider-license', credentialId=r['identifier'], credentialStatus=r['status'],
                 issued=r['issuedOn'], expires=r['expiresOn'])
        expected[(entry['routes'][0]['route'], json.dumps(obs,sort_keys=True))]+=1
    delivered=Counter()
    for profile in population:
        ref=profile['ref']
        for obs in profile['serviceClassification']['observations']:
            if obs['basis']=='tx-provider-license':
                assert ref['state']=='TX'
                delivered[(ref['source']+'/'+ref['id'],json.dumps(obs,sort_keys=True))]+=1
    assert expected and delivered==expected, (len(expected),len(delivered),list((expected-delivered).keys())[:1])
    return dict(licenses=len(licenses),delivered=len(delivered),profiles=len(set(k[0] for k in delivered)))

def verify_texas_first_responder_registrations(population, roster, identity_ledger):
    # Reconstruct from original native roster values and the already accepted
    # canonical identity ledger. No use of the classification adapter here.
    day = roster['retrievedAt']
    assert valid_day(day) and roster['jurisdiction'] == 'TX'
    native = {r['sourceKey']:r for r in roster['records'] if r['rosterKind']=='first-responder'}
    assert len(native) == roster['sources']['first-responder']['count']
    source_url = roster['sources']['first-responder']['sourceUrl']
    assert source_url == 'https://www.dshs.texas.gov/sites/default/files/CP-EMSTraumaSystems/compliance/docs/emsfirstresponderroster.xlsx'
    scope_url = 'https://www.dshs.texas.gov/sites/default/files/legislative/2021-Reports/EMS-Complaints-and-Investigations-Report-FY2021.pdf#page=18'
    expected = defaultdict(list)
    seen_ids = set()
    for entry in identity_ledger['records']:
        key = entry['id'].rsplit('/',1)[-1]
        if key not in native or entry['sourceState']!='TX' or entry['status']!='linked': continue
        assert key not in seen_ids, key
        seen_ids.add(key)
        assert len(entry['routes'])==1 and entry['routes'][0]['state']=='TX', key
        r=native[key]
        if r['licenseType']!='First Responder Organization' or r['licenseRankAsReported']!='First Responder' or r['status']!='Current' or r['secondaryStatus'] or r['licenseDateConflict']: continue
        if not valid_day(r['issuedOn']) or not valid_day(r['expiresOn']) or not r['issuedOn']<=day<=r['expiresOn']: continue
        expected[entry['routes'][0]['route']].append({
            'transport':['Nontransport'],'original':r['licenseType'],'source':'Texas DSHS source roster','url':source_url,'date':day,
            'basis':'tx-first-responder-registration','credentialId':r['identifier'],'credentialScope':'first-responder',
            'credentialStatus':r['status'],'issued':r['issuedOn'],'expires':r['expiresOn'],'scopeSourceUrl':scope_url})
    def signature(obs): return sorted(json.dumps(o,sort_keys=True,separators=(',',':')) for o in obs)
    found=set(); delivered=0; new_reported=0; new_nontransport=0; new_source=0; counties=set()
    for p in population:
        ref=p['ref'];route=ref['source']+'/'+ref['id'];state=ref['state']
        observations=p.get('serviceClassification',{}).get('observations',[])
        actual=[o for o in observations if o.get('basis')=='tx-first-responder-registration']
        assert signature(actual)==signature(expected.get(route,[]) if state=='TX' else []),(state,route)
        if not actual: continue
        assert route not in found
        found.add(route);delivered+=len(actual)
        prior=[o for o in observations if o.get('basis')!='tx-first-responder-registration']
        new_reported+=not any(o.get('transport') for o in prior)
        new_nontransport+=not any('Nontransport' in o.get('transport',[]) for o in prior)
        new_source+=not prior
        counties.update(c['fips'] for c in p.get('associatedCounties',[]))
        if p.get('countyFips'):counties.add(p['countyFips'])
    assert found==set(expected) and delivered==sum(map(len,expected.values()))
    return {'nativeFirstResponderRows':len(native),'acceptedIdentityRows':len(seen_ids),'deliveredRegistrationRows':delivered,
            'acceptedRowsWithIncompleteOrConflictingTerm':len(seen_ids)-delivered,'unassociatedNativeRows':len(native)-len(seen_ids),
            'profiles':len(found),'newReportedTransportProfiles':new_reported,'newNontransportProfiles':new_nontransport,
            'newSourceClassificationProfiles':new_source,'associatedCounties':len(counties),
            'scope':'Nontransport scope of dated first-responder registrations only; no new identity, current operating authority or clinical level.'}

def verify_ohio_clinical_scope(population, roster, identity_ledger):
    # Independent source replay from exact accepted native agency-code memberships.
    source_url='https://ems.ohio.gov/ems-trauma-data/data-center-resources/ohio-ems-agency-list'
    scope_url='https://codes.ohio.gov/ohio-revised-code/section-4766.01'
    assert roster['stateCode']=='OH' and roster['sourceUrl']==source_url
    assert roster['sourceName']=='Ohio Department of Public Safety Division of EMS'
    day=roster['sourceDate']
    assert valid_day(day) and day>='2023-04-06'
    native={r['identifier']:r for r in roster['records']}
    assert len(native)==len(roster['records'])
    expected=defaultdict(list)
    accepted=set()
    for entry in identity_ledger['records']:
        key=entry['id'].rsplit('/',1)[-1]
        if not key.startswith('STATE-EMS:OH:agency-code:') or entry['status']!='linked':continue
        ident=key.split(':')[-1]
        assert ident in native and ident not in accepted and entry['sourceState']=='OH',key
        assert len(entry['routes'])==1 and entry['routes'][0]['state']=='OH',key
        accepted.add(ident)
        level=native[ident]['serviceLevel']
        if level not in ('Paramedic','EMT'):continue
        expected[entry['routes'][0]['route']].append({'basis':'oh-roster-clinical-scope',
            'original':level,'clinical':[level,'ALS' if level=='Paramedic' else 'BLS'],
            'source':roster['sourceName'],'url':source_url,'date':day,'credentialId':ident,'scopeSourceUrl':scope_url})
    signature=lambda a:sorted(json.dumps(o,sort_keys=True,separators=(',',':')) for o in a)
    seen=set();new=Counter();counties=set();changed_counties=set()
    for p in population:
        r=p['ref'];state=r['state'];route=r['source']+'/'+r['id']
        obs=p['serviceClassification']['observations']
        actual=[o for o in obs if o['basis']=='oh-roster-clinical-scope']
        assert signature(actual)==signature(expected.get(route,[]) if state=='OH' else []),(state,route)
        if not actual:continue
        assert route not in seen;seen.add(route)
        prior={v for o in obs if o['basis']!='oh-roster-clinical-scope' for v in o.get('clinical',[])}
        mapped={o['clinical'][1] for o in actual}
        fips={c['fips'] for c in p.get('associatedCounties',[])}
        if p.get('countyFips'):fips.add(p['countyFips'])
        counties.update(fips)
        new.update(mapped-prior)
        if mapped-prior:changed_counties.update(fips)
    assert seen==set(expected)
    return {'nativeAgencyRows':len(native),'acceptedAgencyRows':len(accepted),
        'eligibleNativeRows':sum(r['serviceLevel'] in ('Paramedic','EMT') for r in native.values()),
        'deliveredAgencyRows':sum(map(len,expected.values())),'profiles':len(seen),
        'newAlsProfiles':new['ALS'],'newBlsProfiles':new['BLS'],'associatedCounties':len(counties),
        'countiesWithNewClassification':len(changed_counties),
        'scope':'State-reported clinical service level normalized using ORC 4766.01(A),(F), no transport or license inference.'}

def verify_massachusetts_ambulance_scope(population, roster, identity_ledger):
    # Reconstruct the original license type and date scope independently of the adapter.
    source_url='https://www.mass.gov/info-details/find-an-ambulance-service-in-massachusetts'
    source_name='Massachusetts Department of Public Health, Office of Emergency Medical Services'
    scope_url='https://malegislature.gov/Laws/GeneralLaws/PartI/TitleXVI/Chapter111C/Section1'
    assert roster['stateCode']=='MA' and roster['sourceName']==source_name and roster['sourceUrl']==source_url
    assert roster['exportUrl']=='https://healthprofessionlicensing-api.mass.gov/api-public/export/data/license/196'
    assert roster['exportFile'].startswith('Ambulance_Service_License_Data_Export_')
    assert roster['scope']=='Current Ambulance Service License records with a Massachusetts-reported organization address.'
    day=roster['sourceDate'];assert valid_day(day)
    native={r['identifier']:r for r in roster['records']}
    assert len(native)==len(roster['records'])==roster['publishedTotal']
    levels={'BLS':['BLS'],'ALS - Paramedic':['ALS','Paramedic'],'ALS - Advanced':['ALS','ALS Advanced'],'Critical Care':['Critical care']}
    eligible={i for i,r in native.items() if r['stateCode']=='MA' and re.fullmatch(r'AMB-[0-9]{4}',i)
              and r['licenseStatus']=='Current' and r['serviceLevel'] in levels and valid_day(r['issuedAt'])
              and valid_day(r['expiresAt']) and r['issuedAt']<=day<=r['expiresAt']}
    expected=defaultdict(list);accepted=set()
    for entry in identity_ledger['records']:
        key=entry['id'].rsplit('/',1)[-1]
        if not key.startswith('STATE-EMS:MA:license:') or entry['status']!='linked':continue
        ident=key.split(':')[-1]
        assert ident in native and ident not in accepted and entry['sourceState']=='MA',key
        assert len(entry['routes'])==1 and entry['routes'][0]['state']=='MA',key
        accepted.add(ident)
        if ident not in eligible:continue
        r=native[ident]
        expected[entry['routes'][0]['route']].append({'basis':'ma-ambulance-license-scope',
            'original':r['serviceLevel'],'clinical':levels[r['serviceLevel']],'transport':['Transport'],
            'source':source_name,'url':source_url,'date':day,'credentialId':ident,
            'credentialStatus':'Current','issued':r['issuedAt'],'expires':r['expiresAt'],'scopeSourceUrl':scope_url})
    signature=lambda a:sorted(json.dumps(o,sort_keys=True,separators=(',',':')) for o in a)
    seen=set();counties=set();new_transport=0;new_pairs=Counter()
    for p in population:
        r=p['ref'];state=r['state'];route=r['source']+'/'+r['id']
        obs=p['serviceClassification']['observations']
        actual=[o for o in obs if o['basis']=='ma-ambulance-license-scope']
        assert signature(actual)==signature(expected.get(route,[]) if state=='MA' else []),(state,route)
        if not actual:continue
        assert route not in seen;seen.add(route)
        prior=[o for o in obs if o['basis']!='ma-ambulance-license-scope']
        new_transport+=not any('Transport' in o.get('transport',[]) for o in prior)
        previous_pairs={c+'/'+t for o in prior for c in o.get('clinical',[]) for t in o.get('transport',[])}
        new_pairs.update({c+'/'+t for o in actual for c in o['clinical'] for t in o['transport']}-previous_pairs)
        counties.update(c['fips'] for c in p.get('associatedCounties',[]))
        if p.get('countyFips'):counties.add(p['countyFips'])
    assert seen==set(expected)
    return {'nativeLicenseRows':len(native),'acceptedLicenseRows':len(accepted),'eligibleNativeRows':len(eligible),
            'deliveredLicenseRows':sum(map(len,expected.values())),'profiles':len(seen),'termConflictsHeld':len(native)-len(eligible),
            'newTransportProfiles':new_transport,'newReportedPairs':dict(new_pairs),'associatedCounties':len(counties),
            'scope':'Dated ambulance-license transport capability, not actual transport or active operating authority.'}

def kentucky_county_label(value):
    # The Kentucky workbook omits the administrative suffix that Census uses.
    # Normalize only formatting and the optional terminal word "County".
    return ' '.join(str(value or '').upper().split()).removesuffix(' COUNTY')

def verify_kentucky_county_membership(profile, native_county, counties_by_name):
    label = kentucky_county_label(native_county)
    code = counties_by_name.get(label)
    if not label or not code:
        return False
    places = list(profile.get('associatedCounties', []))
    if profile.get('countyFips'):
        places.append({'fips':profile['countyFips'],'name':profile.get('countyName')})
    return any(c.get('fips') == code and kentucky_county_label(c.get('name')) == label for c in places)

def verify_kentucky_license_scope(population, roster, locations, identity_ledger, census):
    county_rows = [r for r in census['counties'] if r['USPS']=='KY']
    county_lookup = {kentucky_county_label(r['NAME']):r['GEOID'] for r in county_rows}
    assert len(county_rows)==len(county_lookup)==len(set(county_lookup.values()))==120
    assert all(re.fullmatch(r'21[0-9]{3}',code) for code in county_lookup.values())

    # Independently replay exact organization and physical-address matches against
    # retained source-native location keys; never infer from name alone.
    source=roster['source']
    assert source['authority']=='Kentucky Board of Emergency Medical Services'
    assert source['workbookUrl']=='https://kbems.ky.gov/Legal/Documents/EMS_Agencies_2026-12-01.xlsx'
    assert source['observedOn']=='2026-12-01'
    assert source['workbookSha256']=='f94b0fa1ac49cbec00cd25ac70602ad3740fe463c5f1d3f004229bc70616b735'
    assert roster['columns']==['name','licenseId','classification','organizationStatus','organizationType','permitLevel','primaryService','street','secondaryStreet','city','county','state','postalCode','serviceArea']
    rows=roster['rows']; native={r[1]:r for r in rows}
    assert len(rows)==len(native)==229 and all(len(r)==14 for r in rows)
    abbreviations={'STREET':'ST','ROAD':'RD','AVENUE':'AVE','DRIVE':'DR','LANE':'LN','BOULEVARD':'BLVD','HIGHWAY':'HWY','COURT':'CT','PLACE':'PL','PARKWAY':'PKWY','NORTH':'N','SOUTH':'S','EAST':'E','WEST':'W'}
    def norm(value):
        return re.sub(r'[^A-Z0-9]+',' ',str(value or '').upper().replace('&',' AND ').replace("'",'').replace('’','')).strip()
    def street(value):
        return ' '.join(abbreviations.get(v,v) for v in norm(value).split())
    def fingerprint(name,address,city,state,zip_code):
        name=re.sub(r'\b1ST\b','FIRST',norm(name))
        name=re.sub(r'\bEMS\b','EMERGENCY MEDICAL SERVICES',name)
        return name,street(address),norm(city),state,str(zip_code or '')[:5]
    by_fingerprint=defaultdict(list)
    for l in locations:
        address=l.get('address') or {}
        if address.get('state')!='KY':continue
        f=fingerprint(l['name'],address.get('street'),address.get('city'),'KY',address.get('zip'))
        if all(f):by_fingerprint[f].append(l['key'])
    native_routes=defaultdict(set)
    for entry in identity_ledger['records']:
        if entry.get('status')!='linked' or entry.get('sourceState')!='KY':continue
        native_routes[entry['id'].rsplit('/',1)[-1]].update(r['route'] for r in entry['routes'] if r['state']=='KY')
    matches={}; corroborated={}
    for row in rows:
        if row[11]!='KY' or row[8]:continue
        f=fingerprint(row[0],row[7],row[9],row[11],row[12])
        candidates=by_fingerprint[f]
        if all(f) and len(candidates)==1 and re.fullmatch(r'(?:NPI:\d{10}|FDID:KY:[A-Z0-9]+)',candidates[0]):
            matches[row[1]]=candidates[0]
        elif all(f) and len(candidates)==2:
            fire=[k for k in candidates if k.startswith('FDID:KY:')]
            ems=[k for k in candidates if re.fullmatch(r'NPI:\d{10}',k)]
            if len(fire)==len(ems)==1:
                primary='registry/usfa:'+fire[0][5:]
                if native_routes[fire[0]]==native_routes[ems[0]]=={primary}:
                    matches[row[1]]=fire[0];corroborated[row[1]]=ems[0]
    assert {r['licenseId']:r['corroboratingKey'] for r in roster['exactNativeLinks'] if r.get('corroboratingKey')}==corroborated
    declared={r['licenseId']:r['key'] for r in roster['exactNativeLinks']}
    assert len(declared)==len(roster['exactNativeLinks'])==len(set(declared.values()))
    assert matches==declared,(sorted(matches.items()),sorted(declared.items()))
    permits={'ALS/BLS 911 & Non-911 Response':['BLS','ALS'],'ALS/BLS 911 Scene Response Only':['BLS','ALS'],'BLS 911 & Non-911 Response':['BLS']}
    service={'911 Response (Scene) with Transport Capability':['Transport'],'911 Response (Scene) without Transport Capability':['Nontransport']}
    expected={}
    for ident,key in matches.items():
        r=native[ident]
        route='registry/nppes:'+key[4:] if key.startswith('NPI:') else 'registry/usfa:'+key[5:]
        expected[route]={'original':r[5]+' · '+r[6],'clinical':permits[r[5]],'transport':service[r[6]],
            'source':source['authority'],'url':source['workbookUrl'],'date':source['observedOn'],'basis':'ky-native-license','credentialId':ident}
    seen=set();counties=set();new_profiles=0;new_pairs=Counter()
    for p in population:
        ref=p['ref'];route=ref['source']+'/'+ref['id']
        obs=p['serviceClassification']['observations']
        actual=[o for o in obs if o.get('basis')=='ky-native-license']
        wanted=[expected[route]] if ref['state']=='KY' and route in expected else []
        assert actual==wanted,(ref,actual,wanted)
        if not wanted:continue
        assert route not in seen;seen.add(route)
        original=native[actual[0]['credentialId']]
        assert verify_kentucky_county_membership(p,original[10],county_lookup),(ref,original[10])
        prior=[o for o in obs if o.get('basis')!='ky-native-license']
        new_profiles+=not any(o.get('clinical') or o.get('transport') for o in prior)
        old_pairs={c+'/'+t for o in prior for c in o.get('clinical',[]) for t in o.get('transport',[])}
        new_pairs.update({c+'/'+t for o in actual for c in o['clinical'] for t in o['transport']}-old_pairs)
        counties.update(c['fips'] for c in p.get('associatedCounties',[]))
        if p.get('countyFips'):counties.add(p['countyFips'])
    assert seen==set(expected),(seen,set(expected))
    return {'nativeLicenseRows':len(rows),'inStateAddressRows':sum(r[11]=='KY' for r in rows),
        'outOfStateAddressRows':sum(r[11]!='KY' for r in rows),'exactLinkedRows':len(matches),'convergingFederalIdentityPairs':len(corroborated),
        'unlinkedRows':len(rows)-len(matches),'newClassifiedProfiles':new_profiles,'associatedCounties':len(counties),
        'newReportedPairs':dict(new_pairs),'scope':'Source-reported permit and primary-service classification, not present operating authority.'}

# Independent arithmetic oracle: no application JavaScript, no generated
# vendor classification or production rollups used as source inputs.
FAMILIES=('aed','monitor','cpr','ventilator')
VENDOR_ALIASES={
    'ZOLL':('zoll','zoll medical','zoll medical corporation'),
    'Stryker / Physio-Control':('stryker','stryker corporation','physio-control','physio control','stryker / physio-control'),
    'Philips':('philips','philips healthcare','philips medical systems'),
    'Hamilton Medical':('hamilton','hamilton medical'),
    'corpuls':('corpuls',),'WEINMANN':('weinmann','weinmann medical technology'),
    'Dräger':('dräger','draeger'),'Mindray':('mindray',),
    'Nihon Kohden':('nihon kohden',),'SCHILLER':('schiller',),'Medtronic':('medtronic',)
}
MAKERS={alias:maker for maker,aliases in VENDOR_ALIASES.items() for alias in aliases}
def valid_day(value):
    if not isinstance(value,str) or not re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}',value):return False
    try:return date.fromisoformat(value).isoformat()==value
    except ValueError:return False

def maker_for(row):
    def identify(value):
        return MAKERS.get(' '.join(value.lower().split())) if isinstance(value,str) else None
    manufacturer=row.get('manufacturer')
    maker,brand=identify(manufacturer),identify(row.get('brand'))
    if isinstance(manufacturer,str) and manufacturer.strip():
        return None if maker and brand and maker!=brand else maker
    return brand

def vendor_expected(snapshot,as_of,county_state):
    assert valid_day(as_of)
    def key(row):
        r=row['ref'];return (r['state'],r['source'],r['id'])
    population={key(p):p for p in snapshot['population']}
    assert len(population)==len(snapshot['population'])
    evidence={}
    for p in snapshot['providers']:
        k=key(p)
        assert k in population and k not in evidence and p['evidenceKey']=='/'.join(k)
        evidence[k]=p['equipment']
    def empty():
        return {family:dict(denominator=0,datedInServiceProfiles=0,recognizedMakerProfiles=0,
                           unrecognizedMakerOnlyProfiles=0,withoutDatedInServiceProfiles=0,mixedMakerProfiles=0,vendors=Counter()) for family in FAMILIES}
    national=empty()
    states={state:empty() for state in set(county_state.values())}
    counties={state+'/'+county:empty() for county,state in county_state.items()}
    for k,p in population.items():
        state=k[0]
        fips={c['fips'] for c in p.get('associatedCounties',[])}
        if p.get('countyFips'):fips.add(p['countyFips'])
        assert state in states and all(county_state.get(c)==state for c in fips)
        scopes=[national,states[state],*(counties[state+'/'+c] for c in fips)]
        rows=evidence.get(k,[])
        for family in FAMILIES:
            eligible=[r for r in rows if r['category']==family and r['status']=='In service reported' and valid_day(r['source'].get('date')) and r['source']['date']<=as_of]
            makers={m for r in eligible if (m:=maker_for(r)) is not None}
            for scope in scopes:
                counts=scope[family]
                counts['denominator']+=1
                counts['datedInServiceProfiles']+=bool(eligible)
                counts['recognizedMakerProfiles']+=bool(makers)
                counts['unrecognizedMakerOnlyProfiles']+=bool(eligible) and not makers
                counts['withoutDatedInServiceProfiles']+=not eligible
                counts['mixedMakerProfiles']+=len(makers)>1
                counts['vendors'].update(makers)
    return {'national':national,'states':states,'counties':counties}

def check_vendor_scope(expected,actual):
    assert set(expected)==set(actual)==set(FAMILIES)
    for family,counts in expected.items():
        got=actual[family]
        assert set(got)==set(counts)
        for field,n in counts.items():
            if field!='vendors':
                assert type(got[field]) is int and got[field]==n,(family,field,got[field],n)
        assert counts['recognizedMakerProfiles']+counts['unrecognizedMakerOnlyProfiles']==counts['datedInServiceProfiles']
        assert counts['datedInServiceProfiles']+counts['withoutDatedInServiceProfiles']==counts['denominator']
        assert counts['mixedMakerProfiles']<=counts['recognizedMakerProfiles']
        rows=got['vendors']
        assert isinstance(rows,list) and len(rows)==len({v['name'] for v in rows})
        assert {v['name']:v['profiles'] for v in rows}==counts['vendors']
        for row in rows:
            assert set(row)=={'name','profiles','percent','percentOfRecognizedMakerProfiles'}
            n=row['profiles']
            assert type(n) is int and 0<n<=counts['recognizedMakerProfiles']<=counts['denominator']
            for field,denominator in [('percent',counts['denominator']),('percentOfRecognizedMakerProfiles',counts['recognizedMakerProfiles'])]:
                assert type(row[field]) in (int,float) and math.isclose(row[field],100*n/denominator,rel_tol=1e-12,abs_tol=1e-12),(family,field,row)
        assert [r['profiles'] for r in rows]==sorted((r['profiles'] for r in rows),reverse=True)

def verify_vendor_population(snapshot,actual,matrix):
    county_state={county:row['state'] for county,row in matrix['countyResults'].items()}
    expected=vendor_expected(snapshot,actual['asOf'],county_state)
    check_vendor_scope(expected['national'],actual['national'])
    assert set(actual['states'])==set(expected['states'])==set(matrix['stateResults'])
    assert set(actual['counties'])==set(expected['counties'])
    for state,counts in expected['states'].items():
        check_vendor_scope(counts,actual['states'][state])
        assert counts['aed']['denominator']==matrix['stateResults'][state]['profiles']
    for key,counts in expected['counties'].items():
        check_vendor_scope(counts,actual['counties'][key])
        assert counts['aed']['denominator']==matrix['countyResults'][key.split('/')[1]]['profiles']
    assert expected['national']['aed']['denominator']==matrix['profiles']
    return {'sourceCommit':actual['sourceCommit'],'asOf':actual['asOf'],'profiles':matrix['profiles'],'states':len(expected['states']),'counties':len(county_state),
            'categoryScopeCalculations':len(FAMILIES)*(1+len(expected['states'])+len(county_state)),
            'national':actual['national'],'scope':'Independent arithmetic of retained dated in-service observations and canonical geography. Neither denominator establishes live installed base or total market share. County/provider and vendor associations can overlap.'}

def verify_native_routes():
    import zipfile, hashlib
    with zipfile.ZipFile('scripts/data/evidence/primary-nppes-other-names/2026-11-26/original.zip') as bundle:
        raw = bundle.read('report.json')
    assert hashlib.sha256(raw).hexdigest() == '93a4efffc6a859b480394e0b8530857a97e605e01e3f83da7b7db7ad1e04e518'
    dbas = defaultdict(list)
    for entry in json.loads(raw)['selectedNativeRows']:
        n = entry['native']
        if n['Provider Other Organization Name Type Code']=='3':
            dbas['registry/nppes:'+n['NPI']].append((entry['sourceRowNumber'],n['Provider Other Organization Name']))
    roster = read(Path('artifacts/ems-territory-intelligence/src/data/stateNativeEmsRosters.json'))
    def pair(name, city):
        return tuple(re.sub('[^a-z0-9]+',' ',(v or '').lower()).strip() for v in (name,city))
    county_names = read(Path('artifacts/ems-territory-intelligence/public/registry/national/index.json'))['countyNames']
    def expanded(identity):
        name, city = identity
        name = re.sub(r'\b(fire|rescue) and (rescue|ems|emergency|ambulance|fire)\b', r'\1 \2', name)
        replacements = [('v f d','vfd'),('v f c','vfc'),('f d','fd'),('f p d','fpd'),
                        ('fpd','fire protection district'),('twnshp','township'),('dept','department'),('vol','volunteer'),('vfd','volunteer fire department'),
                        ('fd','fire department'),('twp','township'),('twshp','township'),('amb','ambulance'),
                        ('svc','service'),('dist','district'),('incorporated','inc'),('corp','corporation'),
                        ('assn','association'),('assoc','association'),('prot','protection'),('e m s','ems'),
                        ('ems','emergency medical services'),('svcs','services'),
                        ('vfc','volunteer fire company'),('emt','emergency medical technician')]
        for abbreviation, full in replacements:
            name = re.sub(r'\b'+abbreviation+r'\b', full, name)
        city = re.sub(r' (?:city|town) of$', '', city)
        name = re.sub(r'\b(fire|engine|hose) co\b', r'\1 company', name)
        name = re.sub(r'\b(ambulance|rescue|medical) services\b', r'\1 service', name)
        name = re.sub(r'^(?:town|city|village) of (?='+re.escape(city)+r' fire )','',name)
        if name.endswith(' inc the'):
            name='the '+name.removesuffix(' the')
        return name,city
    def company(identity):
        name,city=identity
        tokens=name.split()
        if tokens[:1]==['the'] and re.search(r' (company|department)( inc)?$',name):
            name=' '.join(tokens[1:])
        name=re.sub(r'\bcompany (?:no|number) ([0-9]+)\b', r'company \1',name)
        return re.sub('^saint ','st ',name),re.sub('^saint ','st ',city)
    counts = {}
    for state, data in roster['states'].items():
        delivered = read(ROOT/('service-classification-'+state+'.json'))['byRoute']
        assert not any(o['basis'].endswith('gaso-schedule') for entry in delivered.values() for o in entry['observations'])
        if not data.get('exactNativeLinks'):
            continue
        registry = defaultdict(list)
        directory = {}
        for row in read(ROOT/(state+'.json')):
            directory[row['ref']['source']+'/'+row['ref']['id']] = row
            registry[pair(row['name'], row.get('city'))].append(row['ref']['source']+'/'+row['ref']['id'])
        native = {r[0]:pair(r[1],r[data['columns'].index('city')]) for r in data['rows']}
        assert len(native)==len(data['rows'])
        occurrences = Counter(native.values())
        identities = {r[0]:expanded(pair(r[1].replace('&',' and '),r[data['columns'].index('city')])) for r in data['rows']}
        normalized = Counter(identities.values())
        expanded_registry = defaultdict(list)
        for route, provider in directory.items():
            expanded_registry[expanded(pair(provider['name'].replace('&',' and '),provider.get('city')))].append(route)
        dba_index = defaultdict(set)
        for route, provider in directory.items():
            for number,name in dbas.get(route,[]):
                dba_index[expanded(pair(name.replace('&',' and '),provider.get('city')))].add(route)
        native_rows = {r[0]:r for r in data['rows']}
        expected = []
        for link in data['exactNativeLinks']:
            source = native[link['licenseId']]
            key = link['key']
            route = 'neris/'+key[6:] if key.startswith('NERIS:') else 'registry/'+key.replace('NPI:', 'nppes:').replace('FDID:', 'usfa:')
            assert all(source) and route in directory, (state,link)
            if 'matchBasis' in link:
                identity = identities[link['licenseId']]
                assert normalized[identity]==1
                if link['matchBasis']=='unique-directory-alias-city':
                    provider = directory[route]
                    assert key.startswith('FDID:'+state+':') and provider.get('county')
                    assert sum(l['key']==key for l in data['exactNativeLinks'])==1
                    assert sum(company(v)==company(identity) for v in identities.values())==1
                    def matches_name(name, record):
                        return company(expanded(pair(name.replace('&',' and '),record.get('city'))))==company(identity)
                    assert link['directoryAlias'] in provider['aliases'] and matches_name(link['directoryAlias'],provider)
                    assert not matches_name(provider['name'],provider)
                    assert {k for k,p in directory.items() if any(matches_name(n,p) for n in
                            [p['name'],*p.get('aliases',[]),*(n for _,n in dbas.get(k,[]))])}=={route}
                elif link['matchBasis']=='unique-nppes-dba-city':
                    assert not expanded_registry[identity] and dba_index[identity]=={route}, (state,link)
                    assert (link['otherNameRow'],link['operatingName']) in dbas[route]
                    assert expanded(pair(link['operatingName'].replace('&',' and '),directory[route]['city']))==identity
                    assert link['operatingName'] in directory[route]['aliases']
                    assert directory[route].get('county') and sum(l['key']==key for l in data['exactNativeLinks'])==1
                else:
                    if link['matchBasis']=='unique-company-name-city':
                        assert all(r==route for v,rs in dba_index.items() if company(v)==company(identity) for r in rs)
                        assert sum(company(v)==company(identity) for v in identities.values())==1
                        assert [r for v,rs in expanded_registry.items() if company(v)==company(identity) for r in rs]==[route]
                    else:
                        assert link['matchBasis']=='unique-expanded-name-city'
                        assert expanded_registry[identity]==[route], (state,link)
                assert not directory[route].get('countyConflict')
                if 'county' in data['columns']:
                    reported = native_rows[link['licenseId']][data['columns'].index('county')]
                    county = county_names[directory[route]['county']].removesuffix(' County')
                    assert pair(reported,'')==pair(county,''), (state,link)
            else:
                assert occurrences[source]==1 and registry[source]==[route], (state,link)
            expected.append((route,link['licenseId']))
        actual = [(route,o['credentialId']) for route,entry in delivered.items() for o in entry['observations']
                  if o['basis'].startswith(state.lower()+'-') and o['source']==data['source']['authority']]
        assert sorted(actual)==sorted(expected), (state,set(expected)-set(actual),set(actual)-set(expected))
        counts[state] = len(actual)
    return counts


def verify_edition(edition, state, summary, counties, review):
    # Reconcile the exact public document, including independently reconstructed review counts.
    assert edition == {'schemaVersion': 2, 'state': state, 'summary': summary,
                       'counties': counties, 'review': review}, state


def main():
    snapshot = read(ROOT/'equipment-evidence-priority.json')
    expected = read(OUT/'service-segmentation-rollups.json')
    receipt = read(OUT/'build-loader-reads.json')
    matrix = read(OUT/'completion-matrix/national.json')
    assert expected['sourceCommit'] == receipt['sourceCommit'] == matrix['inventoryRevision']
    vendor_rollups=read(OUT/'vendor-penetration-rollups.json')
    assert vendor_rollups['sourceCommit']==receipt['sourceCommit']
    vendor_delivery=verify_vendor_population(snapshot,vendor_rollups,matrix)
    (OUT/'independent-vendor-penetration.json').write_text(json.dumps(vendor_delivery,indent=2)+'\n')
    print('Independent national vendor calculation verification: '+json.dumps(vendor_delivery,sort_keys=True))
    credential_delivery = verify_missouri_credentials(snapshot['population'], read(Path('research/clinical-intelligence/mo-operating-credentials-2026-12-02.json')), read(ROOT/'official-eligibility-reconciliation.json'), read(Path('artifacts/ems-territory-intelligence/src/data/providerReviewedMoRosterLinks.json')), read(Path('research/clinical-intelligence/mo-medical-direction-2026-12-02.json')))
    texas_delivery = verify_texas_first_responder_registrations(snapshot['population'], read(Path('artifacts/ems-territory-intelligence/public/registry/state-ems-review/TX-review.json')), read(ROOT/'reconciliation-source-provider-identities.json'))
    texas_provider_delivery = verify_texas_provider_licenses(snapshot['population'], read(Path('artifacts/ems-territory-intelligence/public/registry/state-ems-review/TX-review.json')), read(ROOT/'reconciliation-source-provider-identities.json'))
    ohio_delivery = verify_ohio_clinical_scope(snapshot['population'], read(Path('artifacts/ems-territory-intelligence/public/registry/state-ems/OH.json')), read(ROOT/'reconciliation-source-provider-identities.json'))
    massachusetts_delivery = verify_massachusetts_ambulance_scope(snapshot['population'], read(Path('artifacts/ems-territory-intelligence/public/registry/state-ems/MA.json')), read(ROOT/'reconciliation-source-provider-identities.json'))
    kentucky_delivery = verify_kentucky_license_scope(snapshot['population'], read(Path('artifacts/ems-territory-intelligence/src/data/kentuckyEmsLicenses.json')), read(Path('artifacts/ems-territory-intelligence/public/registry/locations/KY.json')), read(ROOT/'reconciliation-source-provider-identities.json'), read(Path('scripts/fixtures/census-2026-county-identities.json')))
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
    # Software regression: published directory and geographic views use the same classifications.
    population_by_route={(p['ref']['state'],p['ref']['source'],p['ref']['id']):p for p in snapshot['population']}
    catalog_routes=set()
    review=[]
    from verify_service_review import verify_review
    reviews = verify_review(ROOT)
    assert set(reviews) == set(states) | {'all'}
    for state, summary in states.items():
        directory=read(ROOT/(state+'.json'))
        classifications=read(ROOT/('service-classification-'+state+'.json'))
        assert classifications['schemaVersion']==1 and classifications['state']==state
        assert set(classifications['byRoute'])=={r['ref']['source']+'/'+r['ref']['id'] for r in directory}
        for row in directory:
            ref=row['ref']; key=(ref['state'],ref['source'],ref['id'])
            assert key not in catalog_routes and key in population_by_route, key
            service=classifications['byRoute'][ref['source']+'/'+ref['id']]
            gaps=[]
            if not service['observations']: gaps.append('no_designation')
            if not service['clinical']: gaps.append('clinical_unreported')
            if not service['transport']: gaps.append('transport_unreported')
            if service['conflictingMedicalScope']: gaps.append('conflicting')
            if gaps:
                review.append(dict(route='/'.join(key),kind=row['kind'],gaps=gaps,
                    counties=sorted(set([row.get('county')]+[r['county'] for r in row.get('otherPlaces',[])])-{'',None}),
                    noMedicalReported=service['noMedicalReported']))
            assert classifications['byRoute'][ref['source']+'/'+ref['id']]==population_by_route[key]['serviceClassification'], key
            catalog_routes.add(key)
        edition=read(ROOT/('service-segmentation-'+state+'.json'))
        scoped_counties = {key.split('/')[1]: value for key, value in counties.items() if key.startswith(state+'/')}
        verify_edition(edition, state, summary, scoped_counties, reviews[state])
    assert catalog_routes==keys
    verify_edition(read(ROOT/'service-segmentation-national.json'), 'all', nation, {}, reviews['all'])
    assert nation == expected['national']
    assert states == expected['states']
    assert counties == expected['counties']
    assert len(keys) == matrix['profiles'] == receipt['profiles']
    assert set(states) == set(matrix['stateResults'])
    # Counties with zero associated profiles are explicitly separate, not missing data.
    for key, counts in matrix['countyResults'].items():
        state = counts['state']
        assert counties.get(state+'/'+key,blank())['providers'] == counts['profiles'], key
    for gap,metric in [('no_designation','noSourceClassification'),('clinical_unreported','clinicalUnreported'),('transport_unreported','transportUnreported'),('conflicting','conflictingMedicalScope')]:
        assert sum(gap in r['gaps'] for r in review)==nation[metric],gap
    (OUT/'service-review.json').write_text(json.dumps(dict(sourceCommit=expected['sourceCommit'],rows=review)))
    result = {'nativeRosterLinks':verify_native_routes(),'sourceCommit':expected['sourceCommit'],'profiles':len(keys),
              'states':len(states),'countyScopesWithProfiles':len(counties),
              'countyScopesChecked':len(matrix['countyResults']),'national':nation,'missouriCredentialDelivery':credential_delivery,'texasFirstResponderDelivery':texas_delivery,'texasProviderDelivery':texas_provider_delivery,'ohioClinicalScopeDelivery':ohio_delivery,'massachusettsAmbulanceScopeDelivery':massachusetts_delivery,'kentuckyLicenseDelivery':kentucky_delivery,
              'scope':'Independent reconstruction of directory organization kinds and reported service rollups and original Missouri credential / Texas first-responder registration / Ohio clinical service-level / Massachusetts dated ambulance license scope / Kentucky native license observations against accepted canonical routes; no current licensing or production certification.'}
    (OUT/'independent-service-segmentation.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result))

if __name__ == '__main__': main()
