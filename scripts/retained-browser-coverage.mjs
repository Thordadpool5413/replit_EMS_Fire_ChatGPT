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
