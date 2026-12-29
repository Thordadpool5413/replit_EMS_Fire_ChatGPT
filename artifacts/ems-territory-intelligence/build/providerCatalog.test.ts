import test from 'node:test';
import assert from 'node:assert/strict';
import { requiredProviderCatalogAssets,providerCatalogRevisionMatches,summarizeCatalogWorkerError } from './providerCatalog';
test('prebuilt catalogs require the same source commit and every state/DC provider shard',()=>{
  const sha='a'.repeat(40);
  assert.equal(providerCatalogRevisionMatches({schemaVersion:1,sourceCommitSha:sha},sha),true);
  assert.equal(providerCatalogRevisionMatches({schemaVersion:1,sourceCommitSha:'b'.repeat(40)},sha),false);
  assert.equal(providerCatalogRevisionMatches(null,sha),false);
  const assets=requiredProviderCatalogAssets();
  assert.equal(new Set(assets).size,assets.length);
  for(const prefix of ['coverage-','service-classification-','service-segmentation-','official-eligibility-','clinical-linkage-','evidence-presence-','eligibility-facts-','ambulance-operators-','stations-','contacts-','awards-','nfirs-','practices-','funding-reconciliation-','operations-reconciliation-','reconciliation-','field-lineage-','integration-verification-','source-delivery-public-','source-delivery-supplemental-']){
    assert.equal(assets.filter(p=>new RegExp('/'+prefix+'[A-Z]{2}\\.json$').test(p)).length,51);
  }
  for(let digit=0;digit<10;digit++) assert.ok(assets.includes('data/providers/medicare-2024-'+digit+'.json'));
  assert.ok(assets.includes('data/providers/national-ambulance-reconciliation.json'));
  assert.ok(assets.includes('data/providers/equipment-evidence-priority.json.gz'));
  assert.ok(assets.includes('data/providers/wa-ambulance-rates.json'));
  assert.ok(assets.includes('data/providers/clinical-coverage-national.json'));
  assert.ok(assets.includes('data/providers/service-segmentation-national.json'));
  assert.ok(assets.includes('data/providers/physical-coverage.json'));
  assert.ok(assets.includes('data/providers/billing-reconciliation-national.json'));
  assert.ok(assets.includes('data/providers/funding-reconciliation-national.json'));
  assert.ok(assets.includes('data/providers/operations-reconciliation-national.json'));
  assert.ok(assets.includes('data/providers/practice-reconciliation-national.json'));
  assert.ok(assets.includes('data/providers/reconciliation-national.json'));
  assert.ok(assets.includes('data/providers/field-lineage-national.json'));
  assert.ok(assets.includes('data/providers/integration-verification-national.json'));
  assert.ok(assets.includes('data/providers/source-delivery-public-national.json'));
  assert.ok(assets.includes('data/providers/source-delivery-supplemental-national.json'));
  const ledgers = assets.filter(p=>p.includes('/reconciliation-source-') && p.endsWith('.json'));
  assert.equal(ledgers.length, 23);
  assert.ok(ledgers.every(ledger => assets.includes(ledger + '.gz')));
  const scoped=assets.filter(p=>p.includes('/reconciliation-scope-')&&p.endsWith('.json.gz'));
  assert.equal(scoped.length,51*23);
  assert.ok(scoped.includes('data/providers/reconciliation-scope-FL-funding-other.json.gz'));
  assert.ok(scoped.includes('data/providers/reconciliation-scope-DC-provider-facts.json.gz'));
});

test('catalog worker errors expose a safe first-error summary without row values or paths',()=>{
  assert.equal(
    summarizeCatalogWorkerError('Error: ENOSPC: no space left on device, write /tmp/private-row.json\n    at writeFile'),
    'Error [ENOSPC] during write',
  );
  assert.equal(
    summarizeCatalogWorkerError('TypeError: bad provider named private department at /private/path\n    at main'),
    'TypeError',
  );
  assert.equal(summarizeCatalogWorkerError(''),undefined);
});
