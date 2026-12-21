"""Independent exact built-edition to geographic consumer receipt verification."""
from collections import Counter
import json
from pathlib import Path
from validate_source_value_delivery import read

def typed_leaves(value,field,path):
    if isinstance(value,list):
        for index,v in enumerate(value,1):
            yield from typed_leaves(v,field+'[]',path+'['+str(index)+']')
    elif isinstance(value,dict):
        for k,v in value.items():
            yield from typed_leaves(v,field+'.'+k,path+'.'+k)
    else:
        assert value is None or type(value) in (str,int,float,bool)
        yield {'field':field,'path':path,'value':value}

def verify_federal_geographic_receipt(root,receipt,declared,revision,county_path=Path('scripts/fixtures/census-2026-county-identities.json')):
    assert receipt['schemaVersion']==1 and receipt['sourceCommit']==revision
    contracts=read(root/'federal-award-details.json')
    grants=read(root/'federal-afg-award-details.json')['records']
    archive=read(root/'federal-afg-archive.json')['records']
    conflicts=contracts.get('heldCountyConflicts',[])
    contracts=contracts['records']
    allowed={v['field'] for v in declared.values() if v['group'] in ('funding','retained-awards')}
    expected={
        'contracts':('federalAwardDetail',{r['id']:r for r in contracts}),
        'conflicts':('federalAwardDetail',{r['id']:{'annualObservations':r['annualObservations']} if 'annualObservations' in r else {} for r in conflicts}),
        'grants':('federalGrantDetail',{r['id']:r for r in grants}),
        'archive':('federalGrantArchive',{r['femaSourceUrl']:r for r in archive}),
    }
    populated=Counter();held_populated=Counter();unregistered=Counter();total=0
    for family,(prefix,records) in expected.items():
        actual=receipt['records'][family]
        assert set(actual)==set(records),family
        for key,record in records.items():
            leaves=list(typed_leaves(record,prefix,prefix))
            mapped=[v for v in leaves if v['field'] in allowed]
            withheld=Counter(v['field'] for v in leaves if v['field'] not in allowed)
            # Canonical JSON equality preserves original scalar types (including
            # booleans versus numbers) and every native array index.
            canonical=lambda rows: sorted(json.dumps(v,sort_keys=True,ensure_ascii=False,separators=(',',':')) for v in rows)
            assert canonical(actual[key]['rows'])==canonical(mapped),(family,key,'changed or missing original values')
            assert actual[key]['withheld']==dict(withheld),(family,key,'unregistered field disposition')
            total+=len(mapped);unregistered.update(withheld)
            counter=held_populated if family=='conflicts' else populated
            counter.update(v['field'] for v in mapped if v['value'] is not None and v['value']!='')
    canonical_counties=read(county_path)['counties']
    counties={r['GEOID']:r['USPS'] for r in canonical_counties}
    states=set(counties.values())
    assert len(counties)==3144 and len(states)==51
    assert set(receipt['scopes'])=={'US'}|states|set(counties)
    def scope_expected(state,county=None):
        def match(s,c):
            return (state=='US' or s==state) and (county is None or c==county)
        result={'contracts':[],'conflicts':[],'grants':[],'archive':[]}
        for r in contracts:
            f=r['fields'];recipient=match(f['recipientState'],f['recipientCountyFips'])
            performance=f['performanceState'] is not None and match(f['performanceState'],f['performanceCountyFips'])
            if recipient or performance:result['contracts'].append(dict(id=r['id'],recipient=recipient,performance=performance))
        for r in conflicts:
            original=match(r['originalState'],r['originalCountyFips'])
            reported=match(r['reportedState'],r['reportedCountyFips'])
            performance=r['performanceState'] is not None and match(r['performanceState'],r['performanceCountyFips'])
            if original or reported or performance:result['conflicts'].append(dict(id=r['id'],original=original,reported=reported,performance=performance))
        for r in grants:
            recipient=match(r['state'],r['recipientCountyFips'])
            performance=r['performanceState'] is not None and match(r['performanceState'],r['performanceCountyFips'])
            if recipient or performance:result['grants'].append(dict(id=r['id'],recipient=recipient,performance=performance))
        for r in archive:
            rows=[t['nativeObservationKey'] for t in r['rows'] if match(t['recipientState'],t['recipientCountyFips']) or (t['performanceState'] is not None and match(t['performanceState'],t['performanceCountyFips']))]
            if rows:result['archive'].append(dict(id=r['femaSourceUrl'],rows=rows))
        return result
    for key,scope in receipt['scopes'].items():
        expected_scope=scope_expected(counties.get(key,key),key if key in counties else None)
        assert set(scope)==set(expected_scope),key
        for family,rows in expected_scope.items():
            assert sorted(scope[family],key=lambda r:r['id'])==sorted(rows,key=lambda r:r['id']),(key,family,'source geography mismatch')
    return {'sourceCommit':revision,'states':len(states),'counties':len(counties),'geographicScopes':len(receipt['scopes']),
            'sourceRecords':{k:len(v[1]) for k,v in expected.items()},'registeredOriginalValues':total,
            'populatedPaths':dict(populated),'heldPopulatedPaths':dict(held_populated),'unregisteredPaths':dict(unregistered),
            'scope':'Exact built retained values, original renderer rows and national/state/county source selection; not provider attribution, live browser or commercial certification.'}
