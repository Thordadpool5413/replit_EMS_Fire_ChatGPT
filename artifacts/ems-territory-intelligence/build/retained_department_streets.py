"""Derive a minimal street-only supplement from fixed public archives, offline."""
import hashlib
import json
import re
from pathlib import Path
from zipfile import ZipFile

WEB = Path(__file__).resolve().parents[1]
ARCHIVES = WEB.parents[1] / 'scripts/data/evidence'
PINS = {
    'primary-nppes-native': '2d2b9e1a2b530c856134ad816ec283fbd9610c8bf9b569c4e222c248d102a322',
    'primary-nppes-other-names': '73135f965640df13e88d1752ceaef1b591a8178a34e4afed466e680c3836c364',
    'usfa-native-national': '4a450d369fa8b8f5ccec5a24fb1d7890d71184f4e54357a8fa7681d1c6b0f703',
    'primary-hifld-fire': 'b0888cabcda9f8b1fa3bf951b058154a38542fabcd694a42cdaf220e075b6e5d',
    'primary-usgs-all': '1771d0137a52da52f6730b8bbc0652da85ed27843d38d1a2b4ae7aea459ec214',
    'neris-department-mailing': 'ad90efba09e051afc7551bf3fb91dd284db75b97c427668653df515e096a240b',
}


def archive(name):
    path = ARCHIVES / name / '2026-11-26/original.zip'
    with path.open('rb') as stream:
        digest = hashlib.sha256()
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(block)
    if digest.hexdigest() != PINS[name]:
        raise ValueError('Retained street evidence edition changed')
    return ZipFile(path)


def words(s):
    return ' '.join(re.findall(r'[A-Z0-9]+', (s or '').upper()))


def stem(name):
    # Preserve district numbers, geographic names and directional qualifiers.
    return ' '.join(w for w in words(name).split() if w not in {
        'FIRE', 'DEPARTMENT', 'PROTECTION', 'VOLUNTEER', 'DISTRICT',
        'STATION', 'RESCUE', 'AND', 'RURAL'
    })


def street(s):
    short = {'AVENUE': 'AVE', 'STREET': 'ST', 'NORTH': 'N', 'ROAD': 'RD',
             'WEST': 'W', 'NORTHEAST': 'NE'}
    return ' '.join(short.get(w, w) for w in words(s).split())


def pages(name, postal):
    wanted = re.compile(rb'"(?:ZIP|zipcode)":"(?:' + b'|'.join(sorted(postal)) + rb')')
    with archive(name) as z:
        for member in z.namelist():
            if not member.startswith('source/pages/'):
                continue
            page = z.read(member)
            if wanted.search(page):
                for feature in json.loads(page)['features']:
                    yield feature['attributes']


def locality(state, city, postal):
    return state, words(city), (postal or '')[:5]


def fire_rescue_alias(r, n, address, place):
    # One fire operator must cover both parts of the USFA fire/rescue name.
    # Do not transfer CMS identifiers, coordinates or an independently sourced address.
    company = words(n.get('name'))
    if (company != place[1] + ' VOLUNTEER FIRE DEPARTMENT' or
            words(r['Fire dept name']) != place[1] + ' VOLUNTEER FIRE RESCUE'):
        return False
    with archive('primary-nppes-native') as z:
        records = json.loads(z.read('source/native-primary.json'))['phoneInventory']
    matches = [x for x in records if words(x['name']) == company and not x['deactivationDate']
               and locality(x['primaryAddress']['state'], x['primaryAddress']['city'],
                            x['primaryAddress']['postalCode']) == place]
    if len(matches) != 1:
        return False
    site = matches[0]['primaryAddress']
    if site['line2'] or street(site['line1']) != address:
        return False
    with archive('primary-nppes-other-names') as z:
        aliases = json.loads(z.read('report.json'))['selectedNativeRows']
    return any(x['native']['NPI'] == matches[0]['npi'] and
               x['native']['Provider Other Organization Name Type Code'] == '3' and
               words(x['native']['Provider Other Organization Name']) == place[1] + ' RESCUE'
               for x in aliases)


def make_rows():
    review = json.loads((WEB / 'src/data/officialProviderAddressResearch.json').read_bytes())
    missing = {r['key']: r for r in review['unresolved'] if r['status'] == 'needs-official-address'}
    with archive('usfa-native-national') as z:
        original = json.loads(z.read('source/native-usfa.json'))['rows']
    targets = {}
    for item in original:
        r = item['native']
        key = 'FDID:' + r['HQ state'] + ':' + r['FDID']
        m = missing.get(key)
        if not m:
            continue
        if key in targets:
            raise ValueError('Duplicate FDID in retained source')
        if (r['Fire dept name'] == m['name'] and not r['HQ addr1'] and r['Number Of Stations'] == '1' and
                r['HQ state'] == m['state'] and r['HQ city'] and
                re.fullmatch(r'\d{5}(?:-\d{4})?', r['HQ zip'])):
            targets[key] = r
    del original
    places = {locality(r['HQ state'], r['HQ city'], r['HQ zip']) for r in targets.values()}
    postal = {place[-1].encode() for place in places}
    fire = [f for f in pages('primary-hifld-fire', postal)
            if locality(f['STATE'], f['CITY'], f['ZIP']) in places]
    points = [g for g in pages('primary-usgs-all', postal)
              if g['fcode'] == 74026 and locality(g['state'], g['city'], g['zipcode']) in places]
    with archive('neris-department-mailing') as z:
        # Physical line only. Never use the mailing address as a destination.
        depts = [x['attributes'] for x in json.loads(z.read('neris-mailing-supplement.json'))['features']]
    rows = []
    for key, r in targets.items():
        m = missing[key]
        place = locality(r['HQ state'], r['HQ city'], r['HQ zip'])
        tag = stem(m['name'])
        if not tag:
            continue
        matching_depts = [x for x in depts if x['state'] == place[0] and stem(x['name']) == tag
                          and locality(x['state'], x['city'], x['zip_code']) == place]
        matches = [f for f in fire if locality(f['STATE'], f['CITY'], f['ZIP']) == place
                   and f['FIPS'] == m['countyFips']
                   and (f['FDID'].strip() == r['FDID'] or
                        (not f['FDID'].strip() and stem(f['NAME']) == tag))]
        landmarks = [g for g in points if locality(g['state'], g['city'], g['zipcode']) == place
                     and stem(g['name']) in (tag, tag + ' ' + place[1])]
        if len(landmarks) != 1 or len(matches) != 1 or len(matching_depts) > 1:
            continue
        g, f = landmarks[0], matches[0]
        address = street(g['address'])
        if not re.fullmatch(r'[1-9]\d* [A-Z0-9 ]+', address) or f['ADDRESS2'].strip():
            continue
        exact_id = f['FDID'].strip() == r['FDID']
        same_site = street(f['ADDRESS']) == address
        same_name = words(g['name']) == words(r['Fire dept name'])
        n = matching_depts[0] if matching_depts else {}
        line = street(n.get('address_line_1'))
        if line and line != place[2] and line != address:
            continue
        # Two newer sources must concur before superseding a historical number.
        # Keep distinct operators and competing district identifiers separate.
        current = line == address and (not n.get('address_line_2') or re.fullmatch(r'PO BOX \d+', words(n['address_line_2'])))
        strong = exact_id or same_name or words(n.get('name')) == words(r['Fire dept name'])
        alias = not strong and same_site and fire_rescue_alias(r, n, address, place)
        if not strong and not alias and not (same_site and current and words(n.get('name')) == words(f['NAME'])):
            continue
        if not same_site and not (current and (same_name or exact_id)):
            continue
        sources = 'USGS and NERIS' if current else 'USGS and HIFLD'
        if alias:
            sources = 'USGS, HIFLD and NPPES'
        rows.append(dict(key=key, name=m['name'], state=m['state'], countyFips=m['countyFips'],
                         address=dict(street=g['address'], city=r['HQ city'], state=m['state'], zip=place[2]),
                         authority=sources + ' • department site',
                         sourceUrl='https://carto-wfs.nationalmap.gov/arcgis/rest/services/structures/MapServer/0/' + str(g['objectid']),
                         checkedAt='2026-11-26',
                         note='Retained department site. Confirm the entrance before travel. No coordinate assigned.'))
    return sorted(rows, key=lambda row: row['key'])


if __name__ == '__main__':
    # Any input or output drift requires renewed review before admitting a site.
    result = json.dumps(make_rows(), separators=(',', ':')) + '\n'
    if hashlib.sha256(result.encode()).hexdigest() != '950c6821136563b6489b866034acbacd7e8bf94596f5152fcb7deb4d94dfa5f7':
        raise ValueError('Re-review retained street decisions')
    print(result, end='')
