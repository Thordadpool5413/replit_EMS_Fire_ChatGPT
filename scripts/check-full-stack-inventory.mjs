import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

const report=JSON.parse(readFileSync('generated-artifacts/provider-intelligence/full-stack-inventory.json','utf8'));
assert.equal(report.provenance.gitHead,execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim());
assert.equal(typeof report.provenance.trackedWorkingTreeChanged,'boolean');
const byPath=new Map(report.datasets.map(row=>[row.path,row]));
assert.equal(byPath.size,report.datasets.length,'Inventory paths must be unique');

const tracked=(...roots)=>execFileSync('git',['ls-files','-z','--',...roots],{encoding:'utf8'})
 .split('\0').filter(Boolean).sort();
const app='artifacts/ems-territory-intelligence';
const expectedByKind={
 previous_scope_file:tracked('research',app+'/public/registry',app+'/public/data',app+'/build/data',app+'/src/data')
  .filter(path=>/\.(json|gz|csv|zip|ts|pdf|xlsx|parquet)$/.test(path)),
 retained_evidence_file:tracked('scripts/data/evidence'),
 encoded_registry_file:tracked(app+'/public/registry').filter(path=>path.endsWith('.b64')),
 build_reference_file:['scripts/fixtures/census-2026-county-identities.json'],
};
for(const [kind,paths] of Object.entries(expectedByKind)){
 const observed=report.datasets.filter(row=>row.inventoryKind===kind).map(row=>row.path).sort();
 assert.deepEqual(observed,paths,`Tracked inventory file mismatch for ${kind}`);
 assert.equal(report.datasetInventory.fileCountsByKind[kind],paths.length);
}
assert.equal(Object.values(expectedByKind).reduce((sum,paths)=>sum+paths.length,0),byPath.size);

const source='scripts/data/evidence/primary-hifld-fire/2026-11-26/';
assert.equal(byPath.get(source+'original.zip')?.inventoryKind,'retained_evidence_file');
assert.equal(byPath.get(source+'manifest.json')?.inventoryKind,'retained_evidence_file');
assert.equal(byPath.get(app+'/public/registry/nppes/part-000.gz.b64')?.inventoryKind,'encoded_registry_file');
assert.ok(byPath.get('scripts/fixtures/census-2026-county-identities.json')?.consumers.some(
 ref=>ref.consumer===app+'/build/assembleProviders.ts'&&ref.kind==='exact_static_path',
),'The Census county identity reference must trace to the production catalog build');
console.log('Tracked dataset inventory verified',JSON.stringify(report.datasetInventory.fileCountsByKind));
