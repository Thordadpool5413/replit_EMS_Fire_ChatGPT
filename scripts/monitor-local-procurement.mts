import {mkdir,lstat,readFile,writeFile,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {localStates,localScopeIds,validateLocalSample,type LocalSample} from '../artifacts/api-server/src/lib/localProcurementContract';
import {collectLocalState} from '../artifacts/api-server/src/lib/localProcurementCollector';
const root=process.argv[2];
if(!root||process.env.ATLAS_PUBLIC_DISCOVERY_ENABLED!=='true')throw Error('Explicit monitoring enablement required');
await mkdir(root,{recursive:true});
const now=Date.now(),states=localStates.filter(s=>localScopeIds(s).length>0);
for(let i=0;i<states.length;i+=3)await Promise.all(states.slice(i,i+3).map(async state=>{
 const path=join(root,state+'.json');let prior:LocalSample|undefined;
 try{const info=await lstat(path);if(!info.isFile()||info.size>1000000)throw Error('Invalid prior local snapshot');prior=validateLocalSample(JSON.parse(await readFile(path,'utf8')),state,now);}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}
 const sample=await collectLocalState(state,prior,now);
 const json=JSON.stringify(sample)+'\n';if(Buffer.byteLength(json)>1000000)throw Error('Local snapshot exceeds bound');
 await writeFile(path+'.next',json,{flag:'wx',mode:0o600});await rename(path+'.next',path);
 console.log(state+': '+sample.scopes.map(s=>s.id+'='+s.status).join(' '));
}));
console.log('Local source checks complete for '+states.length+' configured jurisdictions; no automatic opportunity status writes.');
