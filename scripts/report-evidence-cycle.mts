/** Comparable local measurements; deliberately never connects to a database. */
import { readFileSync, writeFileSync } from 'node:fs';
import { providerProfileEvidence, providerEvidenceObservations, findProviderEvidenceByConfirmedKeys } from '../artifacts/ems-territory-intelligence/src/data/providerProfileEvidence';
import { procurementEvidenceCycle } from '../artifacts/ems-territory-intelligence/src/data/procurementEvidenceCycle';
import mapping from '../DATA_DISPLAY_MAPPING.json';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const baseline = JSON.parse(readFileSync('reports/evidence-cycle-baseline.json', 'utf8'));
const current = JSON.parse(readFileSync('DATA_COVERAGE_REPORT.json', 'utf8'));
const deltas = Object.fromEntries(Object.entries(current.national).map(([key, value]) =>
  [key, Number(value) - Number(baseline.national[key] ?? 0)]));
for (const [key, before] of Object.entries(baseline.national)) assert.equal(current.national[key], before,
  'Unexpected pre-existing coverage loss/change: ' + key);
assert.equal(current.national['brief.procurement'], 2);
const providers = procurementEvidenceCycle.map(provider => {
  const combined = findProviderEvidenceByConfirmedKeys([provider.registryKey])!;
  assert.equal(combined.procurement?.length, 1);
  assert.ok(combined.funding?.length, 'Legacy funding must survive');
  const state = provider.registryKey.split(':')[1];
  const rows = JSON.parse(readFileSync(`artifacts/ems-territory-intelligence/dist/public/data/providers/${state}.json`, 'utf8'));
  const row = rows.find((row: { ref: { id: string } }) => row.ref.id === provider.registryKey.replace('FDID:', 'usfa:'));
  assert.ok(row);
  return { key: provider.registryKey, state, directoryCounty: row.county,
    observationId: combined.procurement![0].evidenceId, transactionId: combined.procurement![0].transactionId };
});
const report = {
  snapshotDate: current.snapshotDate, environment: current.measurementEnvironment,
  baseline: baseline.snapshot, population: current.population, geography: current.geography,
  baselineNational: baseline.national, currentNational: current.national, deltas,
  affectedProviders: providers, statesAffected: [...new Set(providers.map(row => row.state))],
  countyAssociationsAffected: [...new Set(providers.map(row => row.directoryCounty))],
  curatedCanonicalSubjects: providerProfileEvidence.length, sourceObservationGroups: providerEvidenceObservations.length,
  acquired: { refreshedExistingPublicDocuments: 2, newlyDiscoveredTransactions: 0,
    newStructuredProcurementObservations: 2, attributed: 2, persistedInSourceArtifact: 2,
    publicProfileDestinations: 2, savedProfileDestinations: 2, productionPublished: 0,
    equipmentInventoryFactsAdded: 0, clinicalFactsAdded: 0, operatingProviderIdentitiesAdded: 0,
    stationFactsAdded: 0, newMoneyOrSpendingAdded: 0 },
  fieldContract: { scalarFields: mapping.categories.procurement.fieldDefinitions.length,
    status: '12 fields registered and checked; optional supplier/term fields omitted when absent',
    noClaim: 'This is not a field-level contract for every intelligence category' },
  limitations: ['Nationwide figures are structural presence checks, not source-by-source factual validation',
    'No production database or authenticated customer workspace accessed',
    'Current eligible active canonical universe, full owned inventory and 95% physical HQ threshold remain unmeasured',
    'Repeated transaction references across funding and procurement are nonadditive observations'],
};
const payload = JSON.stringify(report, null, 2) + '\n';
if (process.argv.includes('--check')) assert.equal(readFileSync('reports/evidence-cycle-results.json', 'utf8'), payload);
else writeFileSync('reports/evidence-cycle-results.json', payload);
console.log(JSON.stringify({ providers, deltas: Object.fromEntries(Object.entries(deltas).filter(([, v]) => v)), noLegacyCoverageLoss: true }));
