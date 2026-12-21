import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile,readFileSync,directBuildReadSnapshot} from './directBuildReads';
test('direct archive reads retain exact paths, separate outcomes and never payloads',async()=>{
 const previous=process.env.ATLAS_BUILD_LOADER_RECEIPT;
 process.env.ATLAS_BUILD_LOADER_RECEIPT='test-only';
 const source=new URL('./data/ohio-place-counties.json',import.meta.url);
 const missing=new URL('./data/direct-receipt-nonexistent-fixture.json',import.meta.url);
 try{
  const first=readFileSync(source,'utf8');
  assert.equal(await readFile(source,'utf8'),first);
  await assert.rejects(readFile(missing),{code:'ENOENT'});
  const rows=directBuildReadSnapshot();
  assert.deepEqual(rows.find(r=>r.asset.endsWith('/ohio-place-counties.json')),{asset:'artifacts/ems-territory-intelligence/build/data/ohio-place-counties.json',success:2,missing:0,failed:0});
  assert.equal(rows.find(r=>r.asset.endsWith('/direct-receipt-nonexistent-fixture.json'))?.missing,1);
  assert.ok(rows.every(r=>Object.keys(r).sort().join(',')==='asset,failed,missing,success'));
 }finally{if(previous===undefined)delete process.env.ATLAS_BUILD_LOADER_RECEIPT;else process.env.ATLAS_BUILD_LOADER_RECEIPT=previous;}
});
