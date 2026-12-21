from collections import Counter, defaultdict
import json
import hashlib
import zipfile
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2] / 'artifacts/ems-territory-intelligence'
DATA = ROOT / 'src/data/stateNativeEmsRosters.json'
DIRECTORY = ROOT / 'dist/public/data/providers'
WORDS = dict(dept='department', vol='volunteer', vfd='volunteer fire department',
             fpd='fire protection district', twnshp='township', fd='fire department', twp='township', twshp='township', amb='ambulance',
             svc='service', dist='district', incorporated='inc', corp='corporation',
             assn='association', assoc='association', prot='protection', ems='emergency medical services',
             svcs='services', vfc='volunteer fire company', emt='emergency medical technician')


def clean(name):
    return re.sub('[^a-z0-9]+', ' ', (name or '').lower()).strip()


def pair(name, city):
    normalized = re.sub(r'\b(fire|rescue) and (rescue|ems|emergency|ambulance|fire)\b', r'\1 \2', clean((name or '').replace('&', ' and ')))
    words = re.sub(r'\b(e m s|v f d|v f c|f p d|f d)\b', lambda m: m[0].replace(' ', ''), normalized).split()
    name = ' '.join(WORDS.get(w, w) for w in words)
    locality = re.sub(r' (town|city) of$', '', clean(city))
    name = re.sub(r'\b(fire|engine|hose) co\b', r'\1 company', name)
    name = re.sub(r'\b(ambulance|medical|rescue) services\b', r'\1 service', name)
    if name.endswith(' inc the'):
        name = 'the ' + name[:-4]
    # Only a municipal prefix repeating the exact locality can be elided.
    for prefix in ('city of ', 'town of ', 'village of '):
        if name.startswith(prefix + locality + ' fire '):
            name = name[len(prefix):]
    return name, locality


def company_pair(name, city):
    name, locality = pair(name, city)
    # Preserve company numbers, corporate suffixes and the full jurisdiction.
    # Punctuation stripping already represents '#1' as '1'.
    name = re.sub(r'^the (?=.+ (?:company|department)(?: inc)?$)', '', name)
    name = re.sub(r'\bcompany (?:number|no) (?=[0-9]+(?: |$))', 'company ', name)
    locality = re.sub(r'^saint ', 'st ', locality)
    name = re.sub(r'^saint ', 'st ', name)
    return name, locality


def additional(state, data, providers, counties, *, company=False, aliases=None):
    """Retained directory only. Keep legal suffixes, unit numbers and locality. No fuzzy scoring."""
    normalize = company_pair if company else pair
    index = defaultdict(list)
    alternate = defaultdict(set)
    for provider in providers:
        ref = provider['ref']
        if company and aliases and ref['source']=='registry' and ref['id'].startswith('nppes:'):
            npi = 'NPI:'+ref['id'][6:]
            for alias, _ in aliases.get(npi, []):
                alternate[normalize(alias, provider.get('city'))].add(npi)
        index[normalize(provider['name'], provider.get('city'))].append(provider)
    columns = data['columns']
    pairs = {r[0]: normalize(r[1], r[columns.index('city')]) for r in data['rows']}
    assert len(pairs) == len(data['rows'])
    occurrences = Counter(pairs.values())
    used = {item['key'] for item in data['exactNativeLinks']}
    known = {item['licenseId'] for item in data['exactNativeLinks']}
    for row in data['rows']:
        identity = pairs[row[0]]
        if row[0] in known or not all(identity) or occurrences[identity] != 1 or len(index[identity]) != 1:
            continue
        provider = index[identity][0]
        ref = provider['ref']
        if ref['state'] != state or provider.get('countyConflict'):
            continue
        if 'county' in columns:
            county = counties.get(provider.get('county'), '')
            if not county or clean(county.removesuffix(' County')) != clean(row[columns.index('county')]):
                continue
        if ref['source'] == 'neris' and re.fullmatch(r'FD[0-9]+', ref['id']):
            key = 'NERIS:' + ref['id']
        elif ref['source'] == 'registry' and re.fullmatch(r'nppes:[0-9]{10}|usfa:'+state+r':[A-Z0-9]+',ref['id']):
            key = ref['id'].replace('usfa:', 'FDID:').replace('nppes:', 'NPI:')
        else:
            continue
        if key not in used and not alternate[identity].difference({key}):
            used.add(key)
            yield dict(licenseId=row[0], key=key, matchBasis='unique-company-name-city' if company else 'unique-expanded-name-city')


def retained_dbas():
    archive = Path(__file__).parent/'evidence/primary-nppes-other-names/2026-11-26/original.zip'
    with zipfile.ZipFile(archive) as bundle:
        raw = bundle.read('report.json')
    if hashlib.sha256(raw).hexdigest() != '93a4efffc6a859b480394e0b8530857a97e605e01e3f83da7b7db7ad1e04e518':
        raise ValueError('Unexpected NPPES other-name edition')
    aliases = defaultdict(list)
    for record in json.loads(raw)['selectedNativeRows']:
        item = record['native']
        if item['Provider Other Organization Name Type Code']=='3':
            aliases['NPI:'+item['NPI']].append((item['Provider Other Organization Name'],record['sourceRowNumber']))
    return aliases


def operating_names(state,data,providers,counties,aliases):
    # Require a unique provider across both primary and explicit DBA names.
    # Repeat filings for a single NPI do not create additional departments.
    index = defaultdict(dict)
    primary = set()
    for provider in providers:
        city = provider.get('city')
        primary.add(pair(provider['name'],city))
        ref = provider['ref']
        if ref['source']!='registry' or ref['state']!=state or not re.fullmatch(r'nppes:[12][0-9]{9}',ref['id']):
            continue
        key = 'NPI:'+ref['id'][6:]
        for name,number in aliases.get(key,[]):
            index[pair(name,city)].setdefault(key,(provider,name,number))
    columns = data['columns']
    identities = {r[0]:pair(r[1],r[columns.index('city')]) for r in data['rows']}
    counts = Counter(identities.values())
    used = {entry['key'] for entry in data['exactNativeLinks']}
    known = {entry['licenseId'] for entry in data['exactNativeLinks']}
    candidates = []
    for row in data['rows']:
        identity = identities[row[0]]
        if row[0] in known or not all(identity) or identity in primary or counts[identity]!=1 or len(index[identity])!=1:
            continue
        key,(provider,name,number) = next(iter(index[identity].items()))
        if key in used or provider.get('countyConflict') or not provider.get('county'):
            continue
        if 'county' in columns:
            county = counties.get(provider['county'],'').removesuffix(' County')
            if not county or clean(county)!=clean(row[columns.index('county')]):
                continue
        candidates.append(dict(licenseId=row[0],key=key,matchBasis='unique-nppes-dba-city',operatingName=name,otherNameRow=number))
    frequency = Counter(c['key'] for c in candidates)
    yield from (c for c in candidates if frequency[c['key']]==1)



def directory_names(state, data, providers, counties, dbas):
    """Reuse names already bound to a canonical department. Never join a peer by name alone."""
    candidates = defaultdict(dict)
    competing = defaultdict(set)
    for p in providers:
        ref = p['ref']
        city = p.get('city')
        key = ref['id'].replace('usfa:', 'FDID:').replace('nppes:', 'NPI:')
        if ref['source'] == 'neris':
            key = 'NERIS:' + ref['id']
        for name in [p['name'], *p.get('aliases', []), *(name for name, _ in dbas.get(key, []))]:
            competing[company_pair(name, city)].add(key)
        if ref['state'] != state or ref['source'] != 'registry' or not re.fullmatch('FDID:'+state+':[A-Z0-9]+',key):
            continue
        if p.get('countyConflict') or not p.get('county'):
            continue
        for alias in p.get('aliases', []):
            if not re.search('[a-zA-Z]',alias) or re.fullmatch(r'FD[0-9]+|nppes:[0-9]+|usfa:.*',alias):
                continue
            candidates[company_pair(alias, city)][key] = (p,alias)
    columns = data['columns']
    pairs = {r[0]:company_pair(r[1], r[columns.index('city')]) for r in data['rows']}
    occurrences = Counter(pairs.values())
    used = {link['key'] for link in data['exactNativeLinks']}
    existing = {link['licenseId'] for link in data['exactNativeLinks']}
    possible = defaultdict(list)
    for row in data['rows']:
        identity = pairs[row[0]]
        if row[0] in existing or not all(identity) or occurrences[identity]!=1 or len(competing[identity])!=1:
            continue
        if len(candidates[identity]) != 1:
            continue
        key, (p,alias) = next(iter(candidates[identity].items()))
        if key in used or company_pair(p['name'],p.get('city'))==identity:
            continue
        if 'county' in columns:
            county = counties.get(p['county'],'').removesuffix(' County')
            if not county or clean(county)!=clean(row[columns.index('county')]):
                continue
        possible[key].append(dict(licenseId=row[0], key=key, matchBasis='unique-directory-alias-city', directoryAlias=alias))
    for matches in possible.values():
        if len(matches)==1:
            yield matches[0]


def extend(payload):
    aliases = retained_dbas()
    counties = json.loads((ROOT/'public/registry/national/index.json').read_bytes())['countyNames']
    for state, data in payload['states'].items():
        if not data.get('exactNativeLinks'):
            continue
        data['exactNativeLinks'] = [r for r in data['exactNativeLinks'] if not r.get('matchBasis')]
        providers = json.loads((DIRECTORY/(state+'.json')).read_bytes())
        extra = list(additional(state, data, providers, counties))
        data['exactNativeLinks'].extend(extra)
        linked = list(operating_names(state,data,providers,counties,aliases))
        data['exactNativeLinks'].extend(linked)
        # A looser spelling must never replace a stronger primary or DBA match.
        more = list(additional(state, data, providers, counties, company=True, aliases=aliases))
        data['exactNativeLinks'].extend(more)
        named = list(directory_names(state,data,providers,counties,aliases))
        data['exactNativeLinks'].extend(named)
        print(state,len(extra),len(linked),len(more),len(named))


if __name__ == '__main__':
    snapshot = json.loads(DATA.read_bytes())
    extend(snapshot)
    DATA.write_text(json.dumps(snapshot, indent=2)+'\n')
