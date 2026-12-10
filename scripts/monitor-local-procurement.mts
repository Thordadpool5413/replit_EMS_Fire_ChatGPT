import {mkdir,lstat,readFile,writeFile,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {localStates,localScopeIds,validatePriorLocalSample,type LocalSample} from '../artifacts/api-server/src/lib/localProcurementContract';
import {providerProfileEvidence} from '../artifacts/ems-territory-intelligence/src/data/providerProfileEvidence';
import {localReview} from '../artifacts/ems-territory-intelligence/src/services/localProcurementResolution';
import {collectLocalState} from '../artifacts/api-server/src/lib/localProcurementCollector';
const root=process.argv[2],auditPath=process.argv[3];
const samples:LocalSample[]=[];
if(!root||process.env.ATLAS_PUBLIC_DISCOVERY_ENABLED!=='true')throw Error('Explicit monitoring enablement required');
await mkdir(root,{recursive:true});
const now=Date.now(),states=localStates.filter(s=>localScopeIds(s).length>0);
for(let i=0;i<states.length;i+=3)await Promise.all(states.slice(i,i+3).map(async state=>{
 const path=join(root,state+'.json');let prior:LocalSample|undefined;
 try{const info=await lstat(path);if(!info.isFile()||info.size>1000000)throw Error('Invalid prior local snapshot');prior=validatePriorLocalSample(JSON.parse(await readFile(path,'utf8')),state,now);}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}
 const sample=await collectLocalState(state,prior,now);
 samples.push(sample);
 const json=JSON.stringify(sample)+'\n';if(Buffer.byteLength(json)>1000000)throw Error('Local snapshot exceeds bound');
 await writeFile(path+'.next',json,{flag:'wx',mode:0o600});await rename(path+'.next',path);
 console.log(state+': '+sample.scopes.map(s=>s.id+'='+s.status).join(' '));
}));
console.log('Local source checks complete for '+states.length+' configured jurisdictions; no automatic opportunity status writes.');

if(auditPath){
 const states=samples.sort((a,b)=>a.state.localeCompare(b.state)).map(sample=>{
  const regional=localReview(sample);
  const bindings=providerProfileEvidence.flatMap(e=>localReview(sample,undefined,e).documents.map(d=>({providerKey:e.registryKey,projectId:d.watch.projectId,source:d.watch.url,scopeId:d.watch.id,lastSuccess:d.scope?.lastSuccess??null,resolution:d.resolution})));
  return {state:sample.state,runAt:sample.runAt,registeredDocumentWatches:regional.documents.length,bindings,unmatchedDocumentWatches:regional.documents.filter(d=>!bindings.some(b=>b.scopeId===d.watch.id)).map(d=>d.watch.id),unresolvedAwardCandidates:regional.unresolvedAwards,conflictingAwards:regional.conflictingAwards};
 });
 await writeFile(auditPath,JSON.stringify({schemaVersion:1,states,limitation:'Public source review audit only; no current solicitation or purchasing-stage promotion.'},null,2)+'\n',{flag:'wx',mode:0o600});
}
