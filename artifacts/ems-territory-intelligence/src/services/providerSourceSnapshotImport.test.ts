import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseProviderSourceRows,
  providerSourceHeadings,
  type ProviderSourceKind,
} from '@workspace/api-zod/provider-sources';

const registryKey = 'FDID:FL:61091';
const csv = (kind: ProviderSourceKind, row: string) =>
  providerSourceHeadings[kind].join(',') + '\n' + registryKey + ',' + row;

test('aggregate clinical and operations imports retain period, source and precise geography', () => {
  const clinical = parseProviderSourceRows(
    csv('clinical', '2025-01-01,2025-12-31,ROSC rate,24.5,percent,49,200,agency,,,NEMSIS row 4'),
    'clinical',
    registryKey,
  )[0];
  assert.deepEqual(
    [clinical.start, clinical.end, clinical.measure, clinical.value, clinical.unit, clinical.numerator, clinical.denominator, clinical.geography],
    ['2025-01-01', '2025-12-31', 'ROSC rate', 24.5, 'percent', 49, 200, 'agency'],
  );
  const operations = parseProviderSourceRows(
    csv('operations', '2025-01-01,2025-12-31,Annual calls,1200,count,,,county,12099,Brevard County,Report row 9'),
    'operations',
    registryKey,
  )[0];
  assert.deepEqual([operations.geography, operations.geographyId, operations.scopeReference], ['county', '12099', 'Brevard County']);
});

test('metric input rejects fabricated rates, mismatched identities, duplicate rows and person-level columns', () => {
  const valid = csv('clinical', '2025-01-01,2025-12-31,ROSC rate,24.5,percent,49,200,agency,,,NEMSIS row 4');
  assert.throws(() => parseProviderSourceRows(valid.replace(',24.5,percent,49,200,', ',29,percent,49,200,'), 'clinical', registryKey));
  assert.throws(() => parseProviderSourceRows(valid.replace(',agency,,,', ',county,,,') , 'clinical', registryKey));
  assert.throws(() => parseProviderSourceRows(valid.replace(registryKey, 'FDID:FL:61092'), 'clinical', registryKey), /exact registry key/);
  assert.throws(() => parseProviderSourceRows(valid.replace('source_record_id', 'patient_name'), 'clinical', registryKey), /template/);
  assert.throws(() => parseProviderSourceRows(valid + '\n' + valid.split('\n')[1], 'clinical', registryKey), /Duplicate/);
});

test('funding records keep parent and county awards distinct from the provider recipient', () => {
  const funding = parseProviderSourceRows(
    csv('funding', '2025-01-20,AFG,EMW-2025-FG-00001,awarded,100000,20000,2026-12-31,provider,,,OpenFEMA row 5'),
    'funding',
    registryKey,
  )[0];
  assert.deepEqual([funding.amount, funding.localMatch, funding.status, funding.relationship], [100000, 20000, 'awarded', 'provider']);
  const countyAward = parseProviderSourceRows(
    csv('funding', '2025-01-20,AFG,,awarded,100000,20000,2026-12-31,countywide program,12099,Brevard County,OpenFEMA row 6'),
    'funding',
    registryKey,
  )[0];
  assert.equal(countyAward.relationship, 'countywide program');
  assert.equal(countyAward.geographyId, '12099');
  assert.throws(() => parseProviderSourceRows(
    csv('funding', '2025-01-20,AFG,,awarded,100000,20000,2026-12-31,provider,12099,Brevard County,OpenFEMA row 6'),
    'funding',
    registryKey,
  ));
});
