// Run with the workspace tsx loader from the repository root after a production build.
// The only output is aggregate JSON. No network, account, or database access.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve,sep} from 'node:path';
const root=resolve('artifacts/ems-territory-intelligence'),dist=resolve(root,'dist/public');
const services=resolve(root,'src/services');
const cache=new Map<string,Buffer>();
globalThis.fetch=async input=>{
 const url=new URL(String(input),'http://localhost');
 const path=resolve(dist,'.'+decodeURIComponent(url.pathname));
 assert.ok(url.origin==='http://localhost'&&path.startsWith(dist+sep));
 if(!cache.has(path))cache.set(path,readFileSync(path));
 return new Response(cache.get(path));
};
const {readSourceHistory}=await import(services+'/privateSourceHistory.ts');
const {providerPanel,sourceFields,fieldCoverage}=await import(services+'/privateProviderPanel.ts');
const {register}=await import(services+'/providerReviewRegister.ts');
const {heldSourceReview}=await import(services+'/heldSourceReview.ts');
const directory=dist+'/data/providers/';
const edition=(file:string)=>JSON.parse(readFileSync(directory+file+'.json','utf8'));
const states=readdirSync(directory).filter(f=>/^[A-Z]{2}\.json$/.test(f)).map(f=>f.slice(0,2));
const routes=new Set<string>(),candidates=new Set<string>(),recipients=new Set<string>();
const questions:Record<string,number>={},reported:Record<string,number>={};
const signal=new AbortController().signal;
let disputed=0,fields=0,total=0;
assert.equal(states.length,51);
for(const state of states){
 cache.clear();
 for(const {ref} of edition(state)){
  const route=state+'/'+ref.source+'/'+ref.id;
  assert.ok(ref.state===state&&!routes.has(route),route);
  routes.add(route);
  const history=await readSourceHistory(ref,signal),panel=await providerPanel(ref,history);
  assert.deepEqual(panel.issues,[],route);
  assert.ok(!Object.values(history).some((r:any)=>r?.status==='rejected'),route);
  const {source,blocked}=sourceFields(panel,history,[]);
  const score=fieldCoverage(register,source,blocked,null);
  assert.equal(score.total,91);
  fields+=score.total;total+=score.supported;disputed+=score.disputed;
  for(const group of score.groups)for(const f of group.fields){
   reported[f.key]=(reported[f.key]??0)+Number(f.status==='Source reported');
  }
 }
}
assert.equal(total,Object.values(reported).reduce((a,b)=>a+b,0));
for(const name of ['funding-afg','historical-stations']){
 const ids=new Set<string>();
 for(const r of edition('reconciliation-source-'+name).records){
  assert.ok(!ids.has(r.id));ids.add(r.id);
  const task=heldSourceReview(r);
  if(['linked','excluded','duplicate'].includes(r.status)){assert.equal(task,undefined);continue;}
  assert.ok(task&&!r.routes?.length);
  if(task.uei)recipients.add(task.uei);
  questions[task.task]=(questions[task.task]??0)+1;
  for(const c of r.candidates??[]){
   const route=c.state+'/'+c.route;
   assert.ok(routes.has(route),route);
   candidates.add(route);
  }
 }
}
console.log(JSON.stringify({states:states.length,profiles:routes.size,fields,total,disputed,gaps:fields-total-disputed,reported,
 questions,distinctRecipientIds:recipients.size,candidateProfiles:candidates.size},null,2));
