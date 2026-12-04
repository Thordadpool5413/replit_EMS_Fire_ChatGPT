import test from 'node:test';
import assert from 'node:assert/strict';
import type { ProviderEquipmentEvidence } from '../data/providerProfileEvidence';
import { buildPortfolioEquipmentPriority, parsePortfolioEquipmentPriority, equipmentDirectoryCounties, equipmentPriorityDecision } from './portfolioEquipmentPriority';

const equipment = (
  category: ProviderEquipmentEvidence['category'],
  manufacturer?: string,
): ProviderEquipmentEvidence => ({
  category,
  ...(manufacturer ? { manufacturer } : {}),
  status: 'Purchase documented',
  details: 'Published provider-specific equipment record.',
  source: { label: 'Official public record', date: '2026-01-15', url: 'https://example.gov/equipment' },
});
const provider = (
  id: string,
  state: string,
  items: ProviderEquipmentEvidence[],
) => ({
  ref: { state, source: 'registry' as const, id: 'usfa:' + state + ':' + id },
  name: id + ' Fire Department',
  city: 'Example City',
  countyFips: '12009',
  countyName: 'Brevard',
  kind: 'fire' as const,
  equipment: items,
});

test('portfolio relevance includes every manufacturer and ranks AED evidence first', () => {
  const snapshot = buildPortfolioEquipmentPriority([
    provider('10', 'FL', [equipment('monitor', 'Stryker / Physio-Control')]),
    provider('20', 'FL', [equipment('aed', 'Philips'), equipment('monitor', 'ZOLL')]),
    provider('30', 'FL', [equipment('ventilator', 'Hamilton Medical')]),
  ]);
  assert.equal(snapshot.providerCount, 3);
  assert.equal(snapshot.equipmentRecordCount, 4);
  assert.equal(snapshot.categoryProviderCounts.aed, 1);
  assert.equal(snapshot.categoryProviderCounts.monitor, 2);
  assert.deepEqual(snapshot.providers.map(row => row.name), [
    '20 Fire Department',
    '10 Fire Department',
    '30 Fire Department',
  ]);
  assert.deepEqual(snapshot.providers[0].equipment.map(row => row.manufacturer), ['Philips', 'ZOLL']);
  assert.equal(snapshot.providers[0].priorityLabel, 'AEDs');
});

test('priority rows require exact profile identity and source-backed evidence', () => {
  const item = provider('10', 'FL', [equipment('aed', 'ZOLL')]);
  assert.throws(() => buildPortfolioEquipmentPriority([item, item]), /duplicate provider profile/);
  assert.throws(() => buildPortfolioEquipmentPriority([{
    ...item,
    equipment: [{ ...equipment('aed'), source: { label: 'Missing URL', date: '2026', url: 'http://example.gov' } }],
  }]), /source, status, and reporting context/);
  assert.throws(() => buildPortfolioEquipmentPriority([{ ...item, ref: { ...item.ref, state: 'Florida' } }]), /state-qualified/);
  assert.throws(() => buildPortfolioEquipmentPriority([{
    ...item,
    ref: { ...item.ref, id: 'name-match-only' },
  }]), /state-qualified/);
});

test('snapshot parsing rejects mismatched totals and preserves deterministic order', () => {
  const snapshot = buildPortfolioEquipmentPriority([
    provider('20', 'FL', [equipment('aed', 'Philips')]),
    provider('10', 'FL', [equipment('monitor', 'Stryker')]),
  ]);
  assert.deepEqual(parsePortfolioEquipmentPriority(snapshot).providers.map(row => row.evidenceKey), snapshot.providers.map(row => row.evidenceKey));
  assert.throws(() => parsePortfolioEquipmentPriority({ ...snapshot, providerCount: 9 }), /totals or ordering/);
});

test('all directory county associations are retained without duplicating equipment evidence',()=>{
  const input={...provider('10','FL',[equipment('aed','ZOLL')]),associatedCounties:[{fips:'12009',name:'Brevard'},{fips:'12095',name:'Orange'}]};
  const snapshot=buildPortfolioEquipmentPriority([input]);
  assert.deepEqual(equipmentDirectoryCounties(snapshot.providers[0]).map(c=>c.fips),['12009','12095']);
  assert.equal(snapshot.equipmentRecordCount,1);
  assert.equal(parsePortfolioEquipmentPriority(snapshot).providers[0].associatedCounties?.length,2);
});

test('individual and national equipment priority share a deterministic source-backed rule',()=>{
 const rows=[equipment('ventilator'),equipment('cpr'),equipment('supplies')];
 const decision=equipmentPriorityDecision(rows);
 const snapshot=buildPortfolioEquipmentPriority([provider('10','FL',rows)]);
 assert.equal(decision.rank,snapshot.providers[0].priorityRank);
 assert.equal(decision.label,snapshot.providers[0].priorityLabel);
 assert.equal(decision.supportingObservations.length,2);
 assert.ok(decision.supportingObservations.every(x=>x.sourceUrl==='https://example.gov/equipment'));
 assert.equal(equipmentPriorityDecision([]).rank,null);
});
