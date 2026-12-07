/** Preserve the original bounded procurement measurement; verify its facts in today's build. */
import { readFileSync } from 'node:fs';
import { findProviderEvidenceByConfirmedKeys } from '../artifacts/ems-territory-intelligence/src/data/providerProfileEvidence';
import { procurementEvidenceCycle } from '../artifacts/ems-territory-intelligence/src/data/procurementEvidenceCycle';
import mapping from '../DATA_DISPLAY_MAPPING.json';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const baseline = read('reports/evidence-cycle-baseline.json');
const historical = read('reports/evidence-cycle-results.json');
const current = read('DATA_COVERAGE_REPORT.json');

// The two dated cycle reports are historical snapshots, not the live coverage baseline.
// Never rewrite the original measurements to absorb unrelated subsequent acquisition.
assert.equal(historical.baseline, baseline.snapshot);
assert.equal(historical.population, baseline.population);
assert.deepEqual(historical.geography, baseline.geography);
assert.deepEqual(historical.baselineNational, baseline.national);
assert.deepEqual(historical.currentNational, { ...baseline.national, 'brief.procurement': 2 });
assert.deepEqual(historical.deltas, Object.fromEntries(Object.keys(historical.currentNational).map(key =>
  [key, Number(historical.currentNational[key]) - Number(baseline.national[key] ?? 0)])));
assert.equal(historical.affectedProviders.length, 2);
assert.equal(historical.acquired.newStructuredProcurementObservations, 2);

const providers = historical.affectedProviders.map((record: { key: string; state: string; directoryCounty: string; observationId: string; transactionId: string }) => {
  const provider = procurementEvidenceCycle.find(row => row.registryKey === record.key);
  assert.ok(provider, 'Missing original procurement source: ' + record.key);
  const expected = provider.procurement?.find(row => row.evidenceId === record.observationId && row.transactionId === record.transactionId);
  assert.ok(expected, 'Missing original procurement observation: ' + record.observationId);
  const combined = findProviderEvidenceByConfirmedKeys([record.key]);
  assert.equal(combined?.registryKey, record.key, 'Procurement identity changed');
  assert.ok(combined?.funding?.length, 'Legacy funding must survive: ' + record.key);
  const matching = combined?.procurement?.filter(row => row.evidenceId === record.observationId) ?? [];
  assert.equal(matching.length, 1, 'Original procurement observation missing or duplicated');
  assert.deepEqual(matching[0], expected, 'Original procurement source fields changed');
  const state = record.key.split(':')[1];
  assert.equal(state, record.state);
  const dir = 'artifacts/ems-territory-intelligence/dist/public/data/providers/';
  const rows = read(dir + state + '.json');
  const row = rows.find((entry: { ref: { id: string } }) => entry.ref.id === record.key.replace('FDID:', 'usfa:'));
  assert.ok(row, 'Original provider has no directory route: ' + record.key);
  const presence = read(dir + 'evidence-presence-' + state + '.json');
  const facts = presence[row.ref.source + '/' + row.ref.id];
  assert.ok(Array.isArray(facts), 'Missing built evidence-presence row');
  for (const field of ['brief.identity', 'brief.funding', 'brief.procurement']) {
    assert.ok(facts.includes(field), 'Missing built fact ' + field + ': ' + record.key);
  }
  return { ...record, directoryCounty: row.county };
});
assert.equal(new Set(providers.map((row: { key: string }) => row.key)).size, 2);
assert.ok(current.national['brief.procurement'] >= providers.length, 'Missing nationwide procurement coverage');
assert.equal(mapping.factSections.procurement, 'equipment');
assert.equal(mapping.categories.procurement.workspaceTopic, 'purchasing');
assert.ok(mapping.categories.procurement.fieldDefinitions.length >= historical.fieldContract.scalarFields);
const changes = Object.fromEntries(Object.entries(current.national)
  .filter(([key, value]) => value !== historical.currentNational[key])
  .map(([key, value]) => [key, { historical: historical.currentNational[key] ?? null, current: value }]));
console.log(JSON.stringify({ providers, historicalCyclePreserved: true, originalProcurementFactsRetained: true, subsequentCoverageChanges: changes }));
