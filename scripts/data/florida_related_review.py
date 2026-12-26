"""Display-only Florida relationships. Never modify the directory, saved claims, or routing."""
import base64
from collections import Counter
import csv
import gzip
import hashlib
import io
import json
from pathlib import Path
import re
import zipfile

ROOT = Path(__file__).resolve().parents[2]
APP = 'artifacts/ems-territory-intelligence/'
REG = APP + 'public/registry/'
PACK = 'scripts/data/evidence/{}/2026-11-26/original.zip'
FILES = [REG+'state-ems/FL.json', REG+'state-ems/FL-contacts.json',
         REG+'locations/FL.json', REG+'neris-stations/FL.json',
         REG+'neris-station-map/FL.json', APP+'public/data/us-counties-boundaries.json.gz.txt',
         APP+'src/data/providerDepartmentAliases.json', APP+'src/data/providerSiteAliases.json',
         APP+'src/data/reviewedFloridaFederalRecipientLink.json',
         'research/clinical-intelligence/pecos-q4-2026/FL.json',
         *(PACK.format(k) for k in ('primary-nppes-native','primary-nppes-other-names','usfa-native-national'))]
# All involved files are pinned together. Any revision needs a fresh review.
EDITION = '8feb235760427c21e93432311e266b6017da8fef2fc00244506160b0b718ef0a'


def edition(root):
    return hashlib.sha256(b''.join(hashlib.sha256((root/f).read_bytes()).digest() for f in FILES)).hexdigest()


def phone(s):
    n = re.sub(r'\D','',s)
    if len(n)==11 and n.startswith('1'):
        n=n[1:]
    return n if len(n)==10 and n[0] in '23456789' else ''


def norm(s):
    return re.sub('[^a-z0-9]','',s.lower())


def street(s):
    return norm(re.sub(r'\blane\b','ln',re.sub(r'\bdrive\b','dr',s.lower()))).replace('northwest','nw')


def inventory(stream):
    # Decode the pinned array in blocks. Avoid materializing a 156 MB JSON object.
    decoder=json.JSONDecoder()
    buf=stream.read(65536).split('"phoneInventory":[',1)[1]
    while True:
        if len(buf)<20000:
            buf+=stream.read(65536)
        if buf.startswith(']'):
            return
        row, end=decoder.raw_decode(buf)
        yield row
        buf=buf[end:].removeprefix(',')


def review(root=ROOT):
    if edition(root)!=EDITION:
        raise ValueError('Retained Florida source edition requires review')
    def read(i):
        return json.loads((root/FILES[i]).read_bytes())
    roster=read(0)
    contacts=read(1)
    locations={r['key']:r for r in read(2)}
    departments={r['id']:r for r in read(3)}
    stations=read(4)
    counties={c['id']:c['properties']['NAME'] for c in json.loads(gzip.decompress(
        base64.b64decode((root/FILES[5]).read_bytes())))['features'] if c['id'].startswith('12')}
    fdids,sites,prior=read(6)['FL'],read(7)['FL'],read(8)
    pecos=Counter((r[0],r[3]) for r in read(9) if r[4]=='N')
    counts=Counter(phone(v['phone']) for v in contacts['records'].values() if v.get('phone'))
    links=[]
    for row in roster['records']:
        code=row['identifier']
        key='STATE-EMS:FL:license:'+code
        loc=locations.get(key)
        if not loc or loc['status']!='mapped' or loc['name']!=row['name']:
            continue
        county=loc['countyFips']
        if county not in counties:
            continue
        same=norm(counties[county]).replace('saint','st')==norm(row['county']).replace('saint','st')
        if same and code!=prior['license']:
            continue
        number=phone(contacts['records'][code].get('phone',''))
        if not number or counts[number]!=1 or row['headquartersState']!='FL':
            continue
        links.append((key,row,number,same,counties[county]))
    by_phone=Counter()
    wanted={n for _,_,n,_,_ in links}
    candidates=[]
    with zipfile.ZipFile(root/FILES[10]) as z, z.open('source/native-primary.json') as f:
        for r in inventory(io.TextIOWrapper(f,encoding='utf8')):
            number=phone(r['telephone'])
            by_phone[number]+=1
            if number in wanted or r['key']==prior['canonicalKey']:
                candidates.append(r)
    with zipfile.ZipFile(root/FILES[11]) as z:
        names=[a['native'] for a in json.loads(z.read('report.json'))['selectedNativeRows']]
    fire=[]
    with zipfile.ZipFile(root/FILES[12]) as z:
        for member in ('source/usfa-national.csv','source/usfa-national-confirmation.csv'):
            with z.open(member) as f:
                fire.append([r for r in csv.DictReader(io.TextIOWrapper(f, encoding='utf-8-sig'))
                             if phone(r[' HQ phone']) in wanted])
    result=[]
    for key,row,n,same,county in links:
        matches=[r for r in candidates if (r['key']==prior['canonicalKey'] if same
                 else phone(r['telephone'])==n and by_phone[n]==1)]
        if len(matches)!=1:
            continue
        r=matches[0]
        loc=r['primaryAddress']
        if r['deactivationDate'] or pecos[r['npi'],r['name']]!=1 or loc['state']!='FL' or loc['postalCode'][:5]!=row['postalCode'][:5]:
            continue
        names_found={x['Provider Other Organization Name'] for x in names
                     if x['NPI']==r['npi'] and x['Provider Other Organization Name Type Code']=='3'}
        keys=[key,r['key']]
        if same:
            # A verified EMS-to-billing alias cannot by itself establish a fire relationship.
            seen=[[v for v in table if phone(v[' HQ phone'])==n] for table in fire]
            if not all(len(group)==1 for group in seen) or seen[0]!=seen[1]:
                continue
            usfa=seen[0][0]
            fdid=usfa['FDID']
            parents=[d for d in departments.values() if fdids.get('NERIS:'+d['id'])==fdid]
            if (sites.get(key)!=r['key'] or norm(row['name'])!=norm(r['name']) or usfa[' HQ state']!='FL'
                or norm(usfa[' HQ city'])!=norm(row['city']) or usfa[' HQ zip'][:5]!=row['postalCode'][:5]
                or len(parents)!=1 or len({street(x) for x in [usfa[' HQ addr1'],row['address'],loc['line1'],parents[0]['address'][0]]})!=1):
                continue
            keys+=['FDID:FL:'+fdid,'NERIS:'+parents[0]['id']]
            reason='The state EMS and fire registries share a unique phone and headquarters. The billing link was reviewed separately. Keep both accounts distinct.'
            label=r['name']
        else:
            if len(names_found)!=1:
                continue
            label=next(iter(names_found))
            if street(row['address'])==street(loc['line1']):
                if not norm(label).startswith(norm(re.split(r'\s+dba\s+',row['name'],flags=re.I)[-1])):
                    continue
                reason='The EMS roster and billing record share a unique phone and street. The CMS trade name expands the shortened roster name.'
            else:
                if norm(row['name'])!=norm(r['name']):
                    continue
                def road(s):
                    return norm(s).replace('trailnorth','trl').replace('ntamiami','tamiami')
                site=[s for s in stations if road(s['address'][0])==road(loc['line1']) and
                      s['address'][4][:5]==row['postalCode'][:5] and norm(counties.get(s['countyFips'],''))==norm(row['county'])]
                if len(site)!=1:
                    continue
                reason='The EMS roster and billing record share a legal name and unique phone. The billing address matches a different reported fire station. Confirm the EMS entrance.'
            reason+=' The license lists '+row['county']+' County. The street range falls in '+county+' County. Directions remain withheld.'
        result.append(dict(keys=keys,name=label,license=row['identifier'],npi=r['npi'],reason=reason,date=roster['sourceDate']))
    if len(result)!=3 or len(set(k for r in result for k in r['keys']))!=sum(len(r['keys']) for r in result):
        raise ValueError('Ambiguous Florida relationship')
    return result


def build_projection(root=ROOT):
    # An alternate map preview is outside the reviewed source edition.
    # Suppress the optional panel there. The release test still enforces the original inputs.
    return review(root) if edition(root)==EDITION else []


if __name__=='__main__':
    print(json.dumps(build_projection(),separators=(',',':')))
