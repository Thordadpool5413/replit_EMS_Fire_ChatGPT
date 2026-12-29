import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const spec=read('lib/api-spec/openapi.yaml');
const generated=read('lib/api-zod/src/generated/api.ts');
const paths=new Map();
for(const match of spec.matchAll(/^  (\/[^:]*):\n([\s\S]*?)(?=^  \/|^components:)/gm)){
 for(const op of match[2].matchAll(/^    (get|put|post|patch|delete):\n([\s\S]*?)(?=^    (?:get|put|post|patch|delete):|$(?![\s\S]))/gm)){
  paths.set(op[1]+' '+match[1],op[2]);
 }
}
const actual=new Set();
for(const file of ['agency-records','agency-authority','facility-equipment','facility-notes','provider-sources','working-pipeline','retainedWorkspace','fieldReview','retainedIdentity','health']){
 const src=read('artifacts/api-server/src/routes/'+file+'.ts');
 const base=['retainedWorkspace','fieldReview','retainedIdentity'].includes(file)?'/agencies/retained':'';
 const path=src.match(/\bpath\s*=\s*['"]([^'"]+)['"]/)?.[1]??'';
 for(const m of src.matchAll(/^\s*(?:router|retained)\.(get|post|put|patch|delete)\((\[.*?\]|[^,]+),/gm)){
  for(const raw of m[2].replace(/^\[|\]$/g,'').split(',')){
   const url=base+raw.trim().replace(/^path/,path).replace(/[+'"\s]/g,'').replace(/:(\w+)/g,'{$1}');
   if(file==='health'&&!url.startsWith('/readyz'))continue;
   const key=m[1]+' '+url;
   actual.add(key);
   test('Workspace contract '+key,()=>{
    const body=paths.get(key);
    assert.ok(body,'No contract for '+key);
    const id=body.match(/operationId:\s*"?(\w+)/)?.[1];
    assert.ok(id);
    const name=id[0].toUpperCase()+id.slice(1);
    assert.ok(generated.includes('export const '+name+'Response ='),name+' missing runtime validation');
    if(!body.includes('security: [{"atlasSession"')&&!url.startsWith('/readyz')){
     assert.ok(url.startsWith('/public-agencies')||/^\/agencies(?:\/\{agencyId\}(?:\/(?:mutations|workspace-profile))?|\/batch-create)?$/.test(url));
     return;
    }
    const lines=Object.fromEntries([...body.matchAll(/^      (\w+): (.+)$/gm)].map(([,k,v])=>[k,JSON.parse(v)]));
    const params=lines.parameters??[];
    assert.deepEqual(params.filter(p=>p.in==='path'&&p.required).map(p=>p.name),[...url.matchAll(/\{(\w+)\}/g)].map(v=>v[1]));
    if(/\/retained\/(?:field|identity)\//.test(url))assert.ok(params.some(p=>p.in==='header'&&p.name==='x-atlas-workspace'&&p.required));
    if(m[1]!=='get'){
     assert.ok(lines.requestBody.required);
     const schema=lines.requestBody.content['application/json'].schema;
     for(const branch of schema.oneOf??[schema])assert.ok(branch.required.length>0);
    }
    assert.ok(lines.responses[200]||lines.responses[201]);
    assert.ok(lines.responses[503]);
    if(!url.startsWith('/readyz'))assert.ok(lines.responses[401]&&lines.responses[403]);
   });
  }
 }
}
test('Workspace route inventory matches OpenAPI in both directions',()=>{
 const documented=[...paths.keys()].filter(k=>/ \/((public-)?agencies|readyz)(\/|$)/.test(k));
 assert.deepEqual([...actual].sort(),documented.sort());
 assert.equal(actual.size,38);
});
