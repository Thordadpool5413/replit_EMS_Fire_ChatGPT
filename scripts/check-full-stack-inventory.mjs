import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';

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
if(report.buildLoaderReceipt.status==='collected'&&report.buildLoaderReceipt.trackedDatasetsReadByEither!==undefined){
 const observed=report.datasets.filter(d=>d.runtimeReadStatus==='build_read_observed');
 assert.equal(observed.length,report.buildLoaderReceipt.trackedDatasetsReadByEither);
 if(report.buildLoaderReceipt.catalogModulesLoaded){
  const additional=report.datasets.filter(d=>d.catalogModuleLoaded&&d.runtimeReadStatus!=='build_read_observed');
  assert.equal(additional.length,report.buildLoaderReceipt.additionalCatalogModules);
  assert.equal(observed.length+additional.length+report.buildLoaderReceipt.withoutObservedReadOrModuleLoad,report.datasets.length);
  assert.equal(Object.values(report.buildLoaderReceipt.remainingByDisposition).reduce((a,b)=>a+b,0),report.buildLoaderReceipt.withoutObservedReadOrModuleLoad);
  assert.ok(byPath.get(app+'/src/data/nationalAmbulanceReconciliation.json')?.catalogModuleLoaded);
 }
 assert.equal(observed.length+report.buildLoaderReceipt.trackedDatasetsWithoutObservedBuildRead,report.datasets.length);
 for(const p of [app+'/build/data/department-awards.json.gz',app+'/build/data/nfirs-2024.json.gz','scripts/fixtures/census-2026-county-identities.json','research/clinical-intelligence/pecos-q4-2026/manifest.json','research/clinical-intelligence/mo-medical-direction-2026-12-02.json','research/clinical-intelligence/ohiohealth-medical-direction-2026-12-02.json']){
  assert.equal(byPath.get(p)?.directBuildReadReceipt?.status,'read_success_observed','Expected exact direct read: '+p);
 }
 assert.ok(report.endpoints.find(x=>x.route==='/auth/user')?.sharedClientReferences.some(x=>x.path==='lib/replit-auth-web/src/use-auth.ts'));
}
assert.equal(Object.values(report.datasetDispositions).reduce((n,v)=>n+v,0),report.datasets.length);
for(const file of ['acs-county-metrics-2024.json.gz','all-counties-database.json.gz']){
 const row=byPath.get(app+'/src/data/'+file);
 assert.ok(row?.importReferences.some(r=>r.assetMode==='url'&&!r.typeOnly&&r.staticEntryPaths.includes('frontend')),'Packed geographic asset import missing: '+file);
}
assert.equal(byPath.get(app+'/public/registry/national/PR.json')?.indexedSourceContract?.purpose,'retained_outside_51_jurisdiction_catalog');
assert.equal(byPath.get(app+'/public/registry/usfa-stations/FL.json')?.indexedSourceContract?.purpose,'review_only_historical_station_evidence');
assert.equal(byPath.get(app+'/public/registry/nppes/part-003.gz.b64')?.indexedSourceContract?.purpose,'optional_bulk_registry_candidate_import');
const reviewed=report.datasets.filter(row=>row.sourceDispositionContract);
const trackedRepositoryPaths=new Set(tracked());
const reachableByModule=new Map(report.dependencyTrace.nodes.map(node=>[node.path,node.reachableFrom]));
// Regression: a valid service consuming a dataset must not itself be classified as a dataset.
const areaSource=app+'/public/data/medicaid/areas.json';
const areaConsumer=app+'/src/services/medicaidAreaEvidence.ts';
assert.equal(byPath.get(areaSource)?.sourceDispositionContract?.consumer,areaConsumer);
assert.ok(trackedRepositoryPaths.has(areaConsumer));
assert.ok(!byPath.has(areaConsumer),'Executable geographic consumer is not a dataset');
assert.equal(reviewed.length,21,'Explicit reviewed source role population, including the Idaho acquisition receipt');
for(const row of reviewed){
 const contract=row.sourceDispositionContract;
 assert.ok(contract.scope&&contract.remainingVerification&&contract.purpose);
 if(contract.consumer)assert.ok(trackedRepositoryPaths.has(contract.consumer),'Documented source consumer is missing: '+contract.consumer);
 if(['browser_geographic_source_contract','review_only_browser_source_contract'].includes(contract.purpose)){
  assert.ok(reachableByModule.get(contract.consumer)?.includes('frontend'),'Documented browser consumer lost its frontend dependency path: '+row.path);
 }
 if(contract.purpose==='retained_unverified_legacy_no_delivery'){
  assert.equal(row.disposition,contract.purpose);
  assert.ok(!row.importReferences.some(ref=>!ref.typeOnly&&ref.staticEntryPaths.length));
  assert.notEqual(row.runtimeReadStatus,'build_read_observed');
 }
}
assert.equal(reviewed.filter(r=>r.sourceDispositionContract.purpose==='retained_unverified_legacy_no_delivery').length,3);
assert.equal(reviewed.filter(r=>['browser_geographic_source_contract','review_only_browser_source_contract'].includes(r.sourceDispositionContract.purpose)).length,5);
console.log('Tracked dataset inventory verified',JSON.stringify(report.datasetInventory.fileCountsByKind));

assert.equal(report.legacySources.length,3);
for(const source of report.legacySources){
 assert.ok(source.rows>0,source.path);
 assert.equal(source.rows,source.distinctKeys+source.missingKeys+source.duplicateKeys);
}
for(const table of report.tables)assert.ok(Array.isArray(table.backendReferences));
// Check the actual mount and require a reachable consumer for each private route.
assert.match(readFileSync('artifacts/api-server/src/routes/agency-records.ts','utf8'),/router\.use\("\/agencies\/retained",\s*retainedWorkspace\)/);
for(const [method,route] of [
 ['GET','field/queue/:state'],['GET','field/directory/:state'],
 ['GET','field/profile/:state/:slug'],['POST','field/profile/:state/:slug'],
 ['GET','identity/:state/:slug'],['POST','identity/:state/:slug']
]){
 const found=report.endpoints.find(e=>e.route==='/agencies/retained/'+route&&e.method===method);
 assert.ok(found?.frontendReferences.some(r=>r.path===app+'/src/components/FieldReview.tsx'&&r.staticEntryPaths.length),method+' '+route);
}
for(const endpoint of report.endpoints){
 assert.ok(Array.isArray(endpoint.frontendReferences));
 assert.ok(endpoint.routeModuleTables.every(name=>report.tables.some(t=>t.table===name)));
}
assert.ok(report.endpoints.find(e=>e.route==='/fema/afg-grants').frontendReferences.some(r=>r.kind==='hook_call'));
assert.ok(report.endpoints.find(e=>e.route==='/evidence/workspaces/:workspaceId/role').frontendReferences.some(r=>r.path.endsWith('/sharedEvidenceReplit.ts')));

for(const name of ['working_pipeline','working_pipeline_history','facility_equipment_observations','agency_authority_observations','provider_source_snapshots'])
 assert.ok(report.tables.find(t=>t.table===name)?.backendReferences.length,name);
for(const route of ['/agencies/:agencyId/authority/:submissionId/review','/agencies/:agencyId/coordinate-decisions'])
 assert.ok(report.endpoints.find(e=>e.route===route)?.frontendReferences.length,route);

// Legacy modules remain for compatibility tests. Production returns 410 after access checks.
const retiredPath='/agencies/:agencyId/working-pipeline';
const retired=report.endpoints.filter(e=>e.route===retiredPath);
assert.ok(retired.some(e=>e.method==='GET')&&retired.some(e=>e.method==='PUT'));
for(const e of retired){
 assert.equal(e.classification.purpose,'retired_workspace_endpoint');
 assert.ok(!e.frontendReferences.some(r=>r.staticEntryPaths.length),'Retired deal endpoint reconnected to the application');
}
const mounted=readFileSync('artifacts/api-server/src/routes/index.ts','utf8');
assert.ok(mounted.includes("router.all('"+retiredPath+"', requireAgencyWorkspace,"));
assert.ok(mounted.includes('.status(410)'));
assert.doesNotMatch(mounted,/from ['"]\.\/working-pipeline['"]/);

for(const endpoint of report.endpoints){
 assert.notEqual(endpoint.classification.purpose,'needs_review',endpoint.route);
 if(endpoint.classification.relatedModule)assert.ok(readFileSync(endpoint.classification.relatedModule,'utf8').length);
}
for(const table of report.tables)assert.notEqual(table.classification,'needs_review',table.table);
assert.ok(report.countyComparison.matched>0);
assert.equal(report.countyComparison.matched+report.countyComparison.unmatched.length,report.legacySources[0].rows);

assert.equal(report.legacyAgencyReview.length,report.legacySources.slice(1).reduce((n,s)=>n+s.rows,0));
assert.ok(report.legacyAgencyReview.every(row=>row.line>0&&row.status!=='missing_registry'));

// Preserve shared clients and application references, even for dynamically assembled URLs.
const operationKey=(method,path)=>method.toUpperCase()+' '+path.replace(/:([A-Za-z_]\w*)/g,'{$1}');
const operations=new Map(report.schemaFields.filter(f=>f.kind==='operation').map(f=>[operationKey(f.method,f.route),f.id]));
const contracts=report.endpoints.map(e=>({
 route:operationKey(e.method,e.route),operation:operations.get(operationKey(e.method,e.route))??null,
 purpose:e.classification.purpose,tablesReferencedByRouteModule:e.routeModuleTables,
 frontend:[...new Set(e.frontendReferences.map(r=>r.path))],shared:[...new Set(e.sharedClientReferences.map(r=>r.path))],
 runtime:'not assessed by static analysis'
}));
for(const key of operations.keys())assert.ok(contracts.some(c=>c.route===key),'Unmatched OpenAPI operation '+key);
writeFileSync('generated-artifacts/provider-intelligence/api-contracts.json',JSON.stringify({revision:report.provenance.gitHead,contracts})+'\n');
