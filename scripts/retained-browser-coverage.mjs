import assert from 'node:assert/strict';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const root = 'generated-artifacts/provider-intelligence/';
const json = async name => JSON.parse(await readFile(root + name + '.json','utf8'));
const digest = async file => createHash('sha256').update(await readFile(file)).digest('hex');

export async function observeBrowser(cdp, ev, base, output) {
  if (!process.env.GITHUB_ACTIONS) return;
  const {sourceCommit, modules} = await json('browser-modules');
  const matrix = await json('independent-matrix-arithmetic');
  assert.equal(matrix.sourceCommit,sourceCommit);
  assert.ok(Number.isSafeInteger(matrix.providersWithoutCounty));
  const targets = (await json('full-stack-inventory')).datasets.filter(
    row => row.disposition === 'exact_reachable_import_not_runtime_verified');
  const executed = new Set(), resources = new Set();
  const relative = url => url.startsWith(base) ? url.slice(base.length).split('?')[0] : '';
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.startPreciseCoverage',{callCount:false,detailed:false});
  async function collect() {
    const {result} = await cdp.send('Profiler.takePreciseCoverage');
    for (const script of result.result) {
      if (script.functions.some(fn => fn.ranges.some(r => r.count > 0))) executed.add(relative(script.url));
    }
    const urls = await ev("performance.getEntriesByType('resource').filter(r=>r.decodedBodySize>0 && r.responseStatus===200).map(r=>r.name)");
    for (const url of urls) resources.add(relative(url));
  }
  async function finish() {
    await collect();
    await cdp.send('Profiler.stopPreciseCoverage');
    const assets = new Map();
    const dist = 'artifacts/ems-territory-intelligence/dist/public/';
    for (const name of await readdir(dist+'assets')) {
      if (name.endsWith('.gz') && resources.has('assets/'+name))
        assets.set(await digest(dist+'assets/'+name),'assets/'+name);
    }
    const rows = [];
    for (const {path} of targets) {
      const chunks = modules.filter(m=>m.file===path && m.rendered>0).map(m=>m.chunk);
      const ran = chunks.filter(c=>executed.has(c));
      const asset = path.endsWith('.gz') ? assets.get(await digest(path)) : undefined;
      rows.push({path,chunks,ran,asset,status:asset?'matching_asset_loaded':
        ran.length?'containing_chunk_executed':'unobserved'});
    }
    const counts = Object.fromEntries(['matching_asset_loaded','containing_chunk_executed','unobserved']
      .map(status=>[status,rows.filter(r=>r.status===status).length]));
    const scope = 'Local production preview. Chunk execution does not establish individual exports, field display or live deployment.';
    await writeFile(output+'/browser-coverage.json',JSON.stringify({sourceCommit,scope,counts,rows},null,2));
    console.log('Retained browser coverage',JSON.stringify({counts,rows}));
    assert.ok(modules.some(m=>executed.has(m.chunk)), 'No emitted data chunks matched browser execution');
  }
  return {collect,finish,waiting:matrix.providersWithoutCounty};
}

export function trackReads(ev, output) {
  const seen = new Set();
  async function collect() {
    if (!process.env.GITHUB_ACTIONS) return;
    for (const entry of await ev('Array.from(globalThis.__atlasReads ?? [])')) seen.add(entry);
  }
  async function finish() {
    if (!process.env.GITHUB_ACTIONS) return;
    await collect();
    const targets = (await json('full-stack-inventory')).datasets.filter(
      row=>row.disposition==='exact_reachable_import_not_runtime_verified');
    const reads = [...seen].map(entry=>JSON.parse(entry));
    const rows = targets.map(({path})=>({path,reads:reads.filter(([file])=>file===path).map(([,consumer,binding])=>({consumer,binding}))}));
    await writeFile(output+'/import-reads.json',JSON.stringify(rows,null,2));
    const inventory=await json('full-stack-inventory');
    const documentary=await json('documentary-lineage-verification');
    const sourceCommit=inventory.buildLoaderReceipt.sourceCommit;
    assert.equal(documentary.sourceCommit,sourceCommit);
    const lineage=new Map(documentary.files.map(f=>[f.path,f.disposition]));
    const imports=new Map(rows.map(r=>[r.path,r.reads]));
    const dispositions=inventory.datasets.map(r=>{
      const evidence=imports.get(r.path);
      const stage=lineage.get(r.path)??(evidence?(evidence.length?'browser_binding_read':'browser_binding_unobserved'):r.disposition);
      return {path:r.path,buildDisposition:r.disposition,stage,reads:evidence};
    });
    assert.equal(new Set(dispositions.map(r=>r.path)).size,inventory.datasets.length);
    assert.equal(dispositions.filter(r=>lineage.has(r.path)).length,documentary.files.length);
    const counts={};
    for(const {stage} of dispositions)counts[stage]=(counts[stage]??0)+1;
    await writeFile(output+'/dataset-reconciliation.json',JSON.stringify({sourceCommit,
      scope:'Observed reads, lineage checks and retained dispositions. A read alone does not establish rendered delivery.',counts,dispositions},null,2));
    console.log('Evaluated imports',JSON.stringify(rows.filter(r=>r.reads.length).map(r=>r.path.split('/').pop())));
  }
  return {collect,finish};
}

// Join only completed suites from the same build. Keep the original file-level
// disposition so a browser read cannot promote a review-only or historical row.
export async function reconcileSuites(output) {
  const inventory = await json('full-stack-inventory');
  const receipt = inventory.buildLoaderReceipt;
  assert.equal(receipt.status, 'collected');
  assert.ok(receipt.sourceCommit);
  const documentary = await json('documentary-lineage-verification');
  assert.equal(documentary.sourceCommit, receipt.sourceCommit);
  const paths = new Set(inventory.datasets.map(row => row.path));
  assert.equal(paths.size, inventory.datasets.length);
  const suites = {};
  for (const name of ['mobile-field-polish', 'profile-redesign']) {
    const report = JSON.parse(await readFile('generated-artifacts/'+name+'/dataset-reconciliation.json','utf8'));
    assert.equal(report.sourceCommit, receipt.sourceCommit, name);
    const rows = new Map(report.dispositions.map(row => [row.path,row]));
    assert.equal(rows.size, report.dispositions.length, name);
    assert.deepEqual(new Set(rows.keys()), paths, name);
    suites[name] = rows;
  }
  const counts = {}, stages = {}, missing = [];
  const files = inventory.datasets.filter(row => row.runtimeReadStatus !== 'build_read_observed').map(row => {
    const readings = {};
    const browser = row.disposition === 'exact_reachable_import_not_runtime_verified';
    let stage;
    for (const [name,rows] of Object.entries(suites)) {
      const entry = rows.get(row.path);
      assert.equal(entry.buildDisposition, row.disposition, row.path);
      if (browser) {
        assert.ok(Array.isArray(entry.reads), row.path);
        if (entry.reads.length) readings[name] = entry.reads;
      } else {
        assert.ok(entry.stage, row.path);
        stage ??= entry.stage;
        assert.equal(entry.stage, stage, row.path);
      }
    }
    if (browser) {
      stage = Object.keys(readings).length ? 'browser_binding_read' : 'browser_binding_unobserved';
      if (!Object.keys(readings).length) missing.push(row.path);
    }
    const group = row.catalogModuleLoaded ? 'catalog_module_loaded' :
      browser ? stage : row.disposition !== 'retained_documentary_lineage_requires_review' ? 'other_disposition' :
      stage === 'prior_replay_matching_retained_bytes' ? 'documentary_prior_replay' :
      stage === 'retained_bytes_observed_lineage_still_unresolved' || stage === row.disposition ?
      'documentary_unresolved' : 'documentary_checked';
    counts[group] = (counts[group] ?? 0) + 1;
    stages[stage] = (stages[stage] ?? 0) + 1;
    return {path:row.path, buildDisposition:row.disposition, group, stage, readings:browser ? readings : undefined};
  });
  assert.equal(counts.documentary_unresolved ?? 0, documentary.remainingOtherLineage);
  assert.equal(counts.documentary_prior_replay ?? 0, documentary.priorReplayMatchingBytes ?? 0);
  assert.equal(counts.documentary_checked ?? 0, documentary.explicitTIGERLineageChecks);
  assert.equal(counts.catalog_module_loaded ?? 0, receipt.additionalCatalogModules);
  assert.equal(files.length, receipt.trackedDatasetsWithoutObservedBuildRead);
  assert.equal(files.length + receipt.trackedDatasetsReadByEither, paths.size);
  const report = {sourceCommit:receipt.sourceCommit, total:paths.size, buildReads:receipt.trackedDatasetsReadByEither,
    withoutBuildRead:files.length, counts, stages, missing, files,
    scope:'Local preview and documentary evidence only. Reads do not certify display, ownership or live delivery.'};
  await writeFile(output+'/combined-dataset-reconciliation.json',JSON.stringify(report,null,2));
  console.log('Retained files without observed build reads',files.length,counts);
  assert.deepEqual(missing, [], 'Retained frontend imports without a runtime read');
  return report;
}
