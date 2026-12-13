#!/usr/bin/env python3
"""Validate proposed package references only. No production test is performed."""
import json
from pathlib import Path
p=Path(__file__).resolve().parent
def load(name): return json.loads((p/name).read_text())
sources=load('SOURCE_SEEDS.json')['sources']
ids={s['id'] for s in sources}; assert len(ids)==len(sources)
fields=load('FIELD_MAPPING.json')['fields']; assert len({f['id'] for f in fields})==len(fields)
for f in fields:
    assert set(f['sourceIds']) <= ids, f['id']
    assert f['identityRule'] and f['permissionGate'] and f['missingPolicy']
    assert f['physicalBindingStatus']=='requires_repository_and_source_schema_verification'
    assert f['physicalStoragePath'] is None
jur=load('JURISDICTION_QUEUE.json')['jurisdictions']; assert len(jur)==51 and len({x['state'] for x in jur})==51
for j in jur: assert set(j['sourceSeeds']) <= ids and j['mappedCount'] is None
q=load('EXECUTION_QUEUE.json')['tasks']; seen=set()
for t in q:
    assert set(t['dependencies']) <= seen
    assert t['acceptance']; seen.add(t['id'])
measures=load('CLINICAL_MEASURE_REGISTRY.json')['measures']; assert len({x['id'] for x in measures})==len(measures)
for m in measures: assert set(m['sourceDefinitionIds']) <= ids and m['definitionVersion'] is None
cases=load('ACCEPTANCE_CASES.json')['cases']; assert len({x['id'] for x in cases})==len(cases)
assert all(x['result'] is None for x in cases)
assert all(v is None for v in load('CHECKPOINT_TEMPLATE.json')['actualCounts'].values())
print(f'Package references validated: {len(fields)} logical fields; {len(sources)} source seeds; {len(jur)} jurisdictions; {len(measures)} measure families/items; {len(q)} tasks; {len(cases)} acceptance scenarios. No app tests or live data validation performed.')
