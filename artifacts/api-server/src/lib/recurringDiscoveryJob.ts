import {readFile,writeFile,stat} from 'node:fs/promises';
import {FEED_SCOPE_IDS,validateDiscoveryFeed,type DiscoveryFeed} from './recurringDiscoveryContract';
import {collectWithRetry,publishableDiscoveryFeed,type ScopeResult} from './recurringDiscovery';
import {collectDiscoveryScope as collect} from './recurringDiscoveryCollector';
const maxBytes=2_000_000;
async function main(){
 const [previousPath,outputPath]=process.argv.slice(2);
 if(!previousPath||!outputPath||previousPath===outputPath||process.env.ATLAS_PUBLIC_DISCOVERY_ENABLED!=='true')throw Error('Explicit discovery enablement and distinct paths required.');
 let previous:DiscoveryFeed|undefined;
 if(previousPath!=='--initial'){
  const size=(await stat(previousPath)).size;
  if(size>maxBytes)throw Error('Prior feed exceeds size limit.');
  previous=validateDiscoveryFeed(JSON.parse(await readFile(previousPath,'utf8')));
 }
 const now=Date.now(),results:ScopeResult[]=[];
 // Retry budget is globally bounded to five failed scopes; remaining failures are reported honestly.
 let retries=0;
 for(const id of FEED_SCOPE_IDS){
  const result=retries<5?await collectWithRetry(id,scope=>collect(scope,now),async()=>{retries++;await new Promise(resolve=>setTimeout(resolve,1500));}):await collect(id,now);results.push(result);
  console.log(id+': '+result.status+'; '+result.candidates.length+' candidates');
 }
 const next=publishableDiscoveryFeed(previous,results,now);
 const json=JSON.stringify(next)+'\n';
 if(Buffer.byteLength(json)>maxBytes)throw Error('New feed exceeds size limit.');
 await writeFile(outputPath,json,{flag:'wx',mode:0o600});
 console.log('Public feed validated: '+next.items.length+' retained candidates, '+next.conflictingIds+' conflicting identities withheld.');
}
main().catch(()=>{console.error('Discovery run failed validation or storage. Prior published feed remains unchanged.');process.exitCode=1;});
