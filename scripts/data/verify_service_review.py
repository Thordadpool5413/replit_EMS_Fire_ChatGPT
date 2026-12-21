"""Reconstruct the follow-up lists without using the app's classifications as answers."""
import json
import gzip
from datetime import datetime, timezone
import re
from collections import Counter, defaultdict
from pathlib import Path
from functools import lru_cache

LABELS = ('matched','single','identity','fireResponse','emsStaff','als','bls','transport','scope','pending','mixedTier','alsTier','blsTier',
          'otherTier','staffLead','rosterLead','responseLead','registrationLead')
TRANSPORT = {'A0426','A0427','A0428','A0429','A0430','A0431','A0433','A0434'}
TAXONOMY = {'341600000X','3416A0800X','3416L0300X','3416S0300X'}

def blank():
    return Counter(dict.fromkeys(LABELS,0))

def verify_review(root):
    def read(name):
        return json.loads((root/(name+'.json')).read_bytes())

    @lru_cache(maxsize=10)
    def medicare(prefix):
        return read('medicare-2024-'+prefix)['providers']

    folder=Path('artifacts/ems-territory-intelligence/public/registry/neris-department-facts')
    index=json.loads((folder/'index.json').read_bytes())
    reviews={}
    national=blank()
    deliveries=0
    for file in sorted(root.glob('??.json')):
        state=file.stem
        raw=json.loads(gzip.decompress((folder/index['states'][state]['file']).read_bytes()))
        profiles=read(state)
        classes=read('service-classification-'+state)
        eligible=read('eligibility-facts-'+state)
        incidents=read('nfirs-'+state)
        presence=read('evidence-presence-'+state)
        total=blank()
        counties=defaultdict(blank)
        assert set(classes['reviewByRoute'])==set(eligible)==set(classes['byRoute'])
        for profile in profiles:
            ref=profile['ref']
            key=ref['source']+'/'+ref['id']
            route=state+'/'+key
            service=classes['byRoute'][key]
            facts=eligible[key]
            actual=classes['reviewByRoute'][key]
            assert actual['route']==route
            expected=[]
            for src in facts['sources']:
                if not src['key'].startswith('NERIS:'):continue
                identifier=src['key'][6:]
                n=raw.get(identifier)
                if not n:continue
                fire=[f.strip() for f in n['capabilities'].get('fire_services','').split(',') if re.fullmatch('[A-Z ]+ FIREFIGHTING',f.strip())]
                staff={}
                for column,code in [('ems_only_career_ft','ft'),('ems_only_career_pt','pt'),('ems_only_volunteer','volunteer')]:
                    if (n['counts'].get(column) or 0)>0:staff[code]=n['counts'][column]
                date=index['retrievedAt'][:10] if n['exportDate'] is None else datetime.fromtimestamp(n['exportDate']/1000,timezone.utc).date().isoformat()
                if fire or staff:expected.append(dict(id=identifier,date=date,fire=fire,staff=staff))
            assert sorted(expected,key=lambda r:r['id'])==actual['neris'],route
            staffed=any(n['staff'] for n in expected)
            registry=[]
            entries=[]
            for src in facts['sources']:
                if src['source']=='CMS NPPES' and re.fullmatch(r'NPI:[0-9]{10}',src['key']):
                    codes=sorted(TAXONOMY.intersection(x.strip() for x in (src['taxonomies'] or '').split(',')))
                    if codes:
                        row=dict(npi=src['key'][4:],codes=codes,edition=src['date'] or 'Edition unknown')
                        if src['deactivated']: row['deactivated']=src['deactivated']
                        if src['reactivated']: row['reactivated']=src['reactivated']
                        registry.append(row)
                if (src['key'].startswith('STATE-EMS:') or (state=='NY' and src['source']=='Westchester Regional EMS Council' and src['key'].startswith('NY-WREMSCO:')) or (src['key'].startswith('TX-DSHS:') and src['credentialType'])):
                    entries.append((src['key'],src['source'],src['date'] or 'Edition unknown'))
            assert registry==actual['registry'],route
            assert entries==[(e['key'],e['source'],e['edition']) for e in actual['roster']],route
            rescue=False
            if 'nfirs' in presence[key]:
                fdid=key.split(':')[-1]
                assert key=='registry/usfa:'+state+':'+fdid
                n,r=incidents[fdid]
                if r>0:
                    rescue=True
                    assert actual['rescue']==dict(fdid=fdid,count=r,total=n,year=2024),route
            assert rescue==('rescue' in actual)
            lines=defaultdict(list)
            billed=defaultdict(set)
            for npi in facts['billingNpis']:
                data=medicare(npi[1]).get(npi)
                if not data: continue
                for record in data[-1]:
                    if record[0] in TRANSPORT and (record[3] or 0)>0:
                        billed[npi].add(record[0])
                        lines[npi].append(dict(code=record[0],place=record[1],units=record[3]))
            assert actual['billing']==[dict(npi=n,year=2024,codes=sorted(billed[n]),lines=sorted(lines[n],key=lambda x:(x["code"],x["place"]))) for n in sorted(billed)],route
            assert all(b['code'] in TRANSPORT for b in facts['transportBilling'])
            codes=set().union(*billed.values())
            registered={r['npi'] for r in registry if not r.get('deactivated')}
            linked=bool(registered.intersection(billed) or sum(map(bool,[rescue,staffed,registered or billed]))>=2)
            flags=[]
            if staffed:flags.append('emsStaff')
            if any(n['fire'] for n in expected):flags.append('fireResponse')
            if not service['observations']:
                flags.append('matched' if linked else 'single' if registry or billed or rescue or entries or staffed else 'identity')
                if 'identity' not in flags:
                    flags.append('pending')
                    if codes:
                        has_als=bool({'A0426','A0427','A0433'} & codes)
                        has_bls=bool({'A0428','A0429'} & codes)
                        flags.append({(True,True):'mixedTier',(True,False):'alsTier',
                                      (False,True):'blsTier',(False,False):'otherTier'}[has_als,has_bls])
                    elif staffed:flags.append('staffLead')
                    elif entries:flags.append('rosterLead')
                    elif rescue:flags.append('responseLead')
                    else:
                        assert registry
                        flags.append('registrationLead')
            if not service['clinical']:
                if codes.intersection({'A0426','A0427','A0433'}):flags.append('als')
                if codes.intersection({'A0428','A0429'}):flags.append('bls')
            if not service['transport'] and codes:flags.append('transport')
            if service['noMedicalReported'] and (rescue or codes or staffed):flags.append('scope')
            total.update(flags)
            for fips in {profile.get('county'),*(p['county'] for p in profile.get('otherPlaces',[]))}:
                if fips:counties[fips].update(flags)
            deliveries+=1
        geo=read('service-segmentation-'+state)
        reviews[state]={'total':dict(total),'counties':{f:dict(c) for f,c in counties.items()}}
        assert geo['review']==reviews[state],state
        assert set(geo['counties'])==set(counties)
        national.update(total)
    summary=read('service-segmentation-national')
    assert deliveries==summary['summary']['providers']>0
    reviews['all']={'total':dict(national),'counties':{}}
    assert summary['review']==reviews['all']
    print('Verified provider follow-up lists',deliveries,dict(national))
    return reviews

if __name__=='__main__':
    verify_review(Path('artifacts/ems-territory-intelligence/dist/public/data/providers'))
