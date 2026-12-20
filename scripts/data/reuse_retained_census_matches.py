"""Replay exact, corroborated Census range results within one retained edition."""
from collections import defaultdict
from datetime import datetime, timezone
import json
from backfill_provider_locations import PUBLIC, compact, sha, physical, match_address, normal_street


def recover(rows):
    def key(a):
        return normal_street(a['street']), a['city'].strip().upper(), a['state'], a['zip']
    known = defaultdict(list)
    for r in rows:
        a = r['address']
        if r['status'] == 'mapped' and a and physical(a) and a['state'] == r['state']:
            known[key(a)].append(r)
    for r in rows:
        a = r['address']
        if r['status'] not in ('pending', 'unavailable', 'no-match') or not a or not physical(a):
            continue
        matches = known[key(a)]
        if a['state'] != r['state'] or not a['zip'] or len({q['source'] for q in matches}) < 2:
            continue
        first = matches[0]
        m, county = first['match'], first['countyFips']
        if not county or m['method'] != 'census-address-range' or not match_address(a, m['matchedAddress']):
            continue
        if any(q['match'] != m or q['countyFips'] != county for q in matches):
            continue
        if any(q['sourceCounty'] and q['sourceCounty'] != county for q in [r, *matches]):
            continue
        yield r, matches


if __name__ == '__main__':
    root = PUBLIC/'locations'
    index = json.loads((root/'index.json').read_bytes())
    proof = []
    for chunk in index['chunks']:
        path = root/chunk['file']
        raw = path.read_bytes()
        if sha(raw) != chunk['sha256']:
            raise ValueError('Location edition mismatch')
        rows = json.loads(raw)
        changes = list(recover(rows))
        if not changes:
            continue
        for row, donors in changes:
            proof.append(dict(key=row['key'], previousStatus=row['status'],
                              retainedAddressMatches=[d['key'] for d in donors]))
            counts = index['coverage'][row['source']]['statuses']
            counts[row['status']] -= 1
            counts['mapped'] += 1
            row.update(status='mapped', match=donors[0]['match'], countyFips=donors[0]['countyFips'])
        path.write_bytes(compact(rows))
        chunk['sha256'] = sha(path.read_bytes())
    if proof:
        index['generatedAt'] = datetime.now(timezone.utc).isoformat()
        index.setdefault('retainedCensusAddressReplay', []).extend(proof)
        target = index['primaryCoverageTarget']
        target['rawMapped'] += len(proof)
        target['usableMapped'] += len(proof)
        target['remainingToTarget'] = max(0, target['requiredMapped']-target['usableMapped'])
        target['usableCoveragePct'] = round(100*target['usableMapped']/target['totalPrimarySourceRecords'], 4)
        target['targetMet'] = target['remainingToTarget'] == 0
        (root/'index.json').write_bytes(compact(index))
    print(proof)
