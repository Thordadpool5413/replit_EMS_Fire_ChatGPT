import {mkdir,readFile,writeFile,rename,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {collectNationalState} from '../artifacts/api-server/src/lib/nationalProcurementCollector';
import {nationalStates,validateNationalSample,type NationalSample} from '../artifacts/api-server/src/lib/nationalProcurementContract';
const root=process.argv[2];
if(!root||process.env.ATLAS_PUBLIC_DISCOVERY_ENABLED!=='true')throw Error('Explicit monitoring enablement required');
await mkdir(root,{recursive:true});
const now=Date.now(),results:NationalSample[]=[];
async function run(state:string){
 const path=join(root,state+'.json');let prior:NationalSample|undefined;
 try{const info=await lstat(path);if(!info.isFile()||info.size>500000)throw Error('Invalid prior national snapshot');prior=validateNationalSample(JSON.parse(await readFile(path,'utf8')),state,now);}
 catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}
 const sample=await collectNationalState(state,prior,now);
 const json=JSON.stringify(sample)+'\n';if(Buffer.byteLength(json)>500000)throw Error('National state snapshot exceeds byte cap');
 const temp=path+'.next';await writeFile(temp,json,{flag:'wx',mode:0o600});await rename(temp,path);
 results.push(sample);console.log(state+': '+sample.scopes.map(s=>s.id+'='+s.status).join(' '));
}
// Fixed jurisdiction list and bounded concurrency; no arbitrary target URLs.
for(let i=0;i<nationalStates.length;i+=4)await Promise.all(nationalStates.slice(i,i+4).map(run));
if(results.length!==nationalStates.length||new Set(results.map(s=>s.state)).size!==nationalStates.length)throw Error('Incomplete national jurisdiction report');
console.log('Validated '+results.length+' state samples. Failed scopes preserve prior data; no opportunity status changed.');
