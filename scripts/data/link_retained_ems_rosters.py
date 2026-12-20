from collections import Counter, defaultdict
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2] / 'artifacts/ems-territory-intelligence'
DATA = ROOT / 'src/data/stateNativeEmsRosters.json'
DIRECTORY = ROOT / 'dist/public/data/providers'
WORDS = dict(dept='department', vol='volunteer', vfd='volunteer fire department',
             fpd='fire protection district', twnshp='township', fd='fire department', twp='township', twshp='township', amb='ambulance',
             svc='service', dist='district', incorporated='inc', corp='corporation',
             assoc='association', prot='protection', ems='emergency medical services',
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
    # Only a municipal prefix repeating the exact locality can be elided.
    for prefix in ('city of ', 'town of ', 'village of '):
        if name.startswith(prefix + locality + ' fire '):
            name = name[len(prefix):]
    return name, locality


def additional(state, data, providers, counties):
    """Retained directory only. Keep legal suffixes, unit numbers and locality. No fuzzy scoring."""
    index = defaultdict(list)
    for provider in providers:
        index[pair(provider['name'], provider.get('city'))].append(provider)
    columns = data['columns']
    pairs = {r[0]: pair(r[1], r[columns.index('city')]) for r in data['rows']}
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
        if key not in used:
            used.add(key)
            yield dict(licenseId=row[0], key=key, matchBasis='unique-expanded-name-city')


def extend(payload):
    counties = json.loads((ROOT/'public/registry/national/index.json').read_bytes())['countyNames']
    for state, data in payload['states'].items():
        if not data.get('exactNativeLinks'):
            continue
        data['exactNativeLinks'] = [r for r in data['exactNativeLinks'] if not r.get('matchBasis')]
        providers = json.loads((DIRECTORY/(state+'.json')).read_bytes())
        extra = list(additional(state, data, providers, counties))
        data['exactNativeLinks'].extend(extra)
        print(state, len(extra))


if __name__ == '__main__':
    snapshot = json.loads(DATA.read_bytes())
    extend(snapshot)
    DATA.write_text(json.dumps(snapshot, indent=2)+'\n')
