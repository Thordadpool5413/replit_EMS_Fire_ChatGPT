"""Independent conservation audit of a published national matrix ZIP or directory.
Run: python3 scripts/data/verify_runtime_matrix.py provider-intelligence-gaps.zip
This checks exported arithmetic, not raw source identity or browser behavior.
"""
import collections as c
import json
from pathlib import Path
import sys
import zipfile


class Directory:
    def __init__(self, path):
        self.path = Path(path)

    def read(self, name):
        return (self.path / name).read_bytes()

    def open(self, name):
        return (self.path / name).open('rb')


def rollup():
    return {'profiles': 0, 'categories': c.defaultdict(c.Counter),
            'functionalDestinationCounts': c.defaultdict(lambda: [0, 0])}


def add(target, row):
    target['profiles'] += 1
    for category, status in row['categories'].items():
        target['categories'][category][status] += 1
    for destination, pair in row['functionalDestinationCounts'].items():
        assert len(pair) == 2 and all(type(v) is int and v >= 0 for v in pair)
        for i in range(2):
            target['functionalDestinationCounts'][destination][i] += pair[i]


def verify(z):
    matrix = json.loads(z.read('completion-matrix/national.json'))
    receipt = json.loads(z.read('build-loader-reads.json'))
    inventory = json.loads(z.read('full-stack-inventory.json'))
    summary = json.loads(z.read('source-destination-exception-summary.json'))
    assert len({matrix['inventoryRevision'], receipt['sourceCommit'],
                inventory['provenance']['gitHead'], summary['staticInventoryProvenance']['gitHead']}) == 1
    nation = rollup()
    counties = {key: rollup() for key in matrix['countyResults']}
    keys = set()
    fields = unmapped = unassigned = memberships = 0
    for state, expected in matrix['stateResults'].items():
        actual = rollup()
        with z.open('completion-matrix/' + state + '.jsonl') as stream:
            for line in stream:
                row = json.loads(line)
                key = (state, row['route'])
                assert key not in keys, ('duplicate provider route', key)
                keys.add(key)
                assert set(row['categories']) == set(matrix['categoryGroups'])
                add(actual, row)
                add(nation, row)
                fields += row['registeredFieldOccurrences']
                unmapped += row['unmappedFieldOccurrences']
                assert len(set(row['counties'])) == len(row['counties'])
                unassigned += not row['counties']
                for county in row['counties']:
                    assert matrix['countyResults'][county]['state'] == state
                    add(counties[county], row)
                    memberships += 1
        assert actual == expected, ('state rollup mismatch', state)
    for county, actual in counties.items():
        expected = {k: v for k, v in matrix['countyResults'][county].items() if k != 'state'}
        for key in ('categories', 'functionalDestinationCounts'):
            expected[key] = {k:v for k,v in expected[key].items() if v and v != [0,0]}
        assert actual == expected, ('county rollup mismatch', county)
    assert nation['profiles'] == matrix['profiles'] == receipt['profiles'] == summary['profiles']
    assert nation['categories'] == matrix['categoryCounts']
    assert nation['functionalDestinationCounts'] == matrix['functionalDestinationCounts']
    assert fields == matrix['registeredFieldOccurrences'] == summary['mappedOccurrences']
    assert unmapped == matrix['unmappedFieldOccurrences']
    return {'sourceCommit': receipt['sourceCommit'], 'profiles': len(keys),
            'states': len(matrix['stateResults']), 'counties': len(counties),
            'countyMemberships': memberships, 'providersWithoutCounty': unassigned,
            'registeredFieldOccurrences': fields, 'unmappedFieldOccurrences': unmapped,
            'scope': 'Independent exported projection rollup arithmetic only; no live consumer or market certification.'}


if __name__ == '__main__':
    if Path(sys.argv[1]).is_dir():
        result = verify(Directory(sys.argv[1]))
    else:
        with zipfile.ZipFile(sys.argv[1]) as archive:
            result = verify(archive)
    print(json.dumps(result, indent=2))
