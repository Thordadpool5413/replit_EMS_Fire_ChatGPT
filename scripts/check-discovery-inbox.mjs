// Read-only inbox regression check against the shared development proxy.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const profile=await mkdtemp(path.join(os.tmpdir(),'discovery-inbox-'));
const server=net.createServer();
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const port=server.address().port;
await new Promise(resolve=>server.close(resolve));
const browser=spawn(process.env.CHROMIUM_PATH??'chromium',[
 '--headless','--no-sandbox','--disable-dev-shm-usage','--no-first-run',
 `--remote-debugging-port=${port}`,`--user-data-dir=${profile}`,'about:blank',
],{stdio:'ignore',env:{...process.env,HOME:profile,XDG_CONFIG_HOME:profile,XDG_CACHE_HOME:profile}});
let socket;
try{
 let pages;
 for(let i=0;i<100;i++){
  try{pages=await(await fetch(`http://127.0.0.1:${port}/json/list`)).json();break;}catch{await sleep(100);}
 }
 const page=pages?.find(candidate=>candidate.type==='page'&&candidate.url==='about:blank');
 assert.ok(page,'Chromium app page target');
 socket=new WebSocket(page.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
 let next=0;const pending=new Map();
 socket.addEventListener('message',({data})=>{
  const m=JSON.parse(data),p=pending.get(m.id);if(!p)return;
  pending.delete(m.id);clearTimeout(p.timer);
  m.error?p.reject(Error(m.error.message)):p.resolve(m.result);
 });
 const send=(method,params={})=>new Promise((resolve,reject)=>{
  const id=++next,timer=setTimeout(()=>{pending.delete(id);reject(Error('Timed out: '+method));},45_000);
  pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}));
 });
 const evaluate=async expression=>{
  const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);
  return r.result.value;
 };
 const wait=async(expression,label)=>{
  for(let i=0;i<160;i++){if(await evaluate(`Boolean(${expression})`))return;await sleep(250);}
  throw Error('Timed out: '+label);
 };
 await send('Page.enable');
 await send('Runtime.enable');
 await send('Page.navigate',{url:process.env.DISCOVERY_TEST_URL??'http://127.0.0.1:80/'});
 await wait(`document.querySelector('button')`,'app');
 await evaluate(`Array.from(document.querySelectorAll('button')).find(b=>/Skip intro/i.test(b.textContent))?.click()`);
 await wait(`Array.from(document.querySelectorAll('button')).some(b=>b.textContent.trim()==='Reports')`,'Reports navigation');
 await evaluate(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Reports').click()`);
 const inbox=`document.querySelector('[data-testid="recurring-discovery-inbox"]')`;
 await wait(inbox,'inbox');
 await evaluate(`${inbox}.querySelector('button').click()`);
 await wait(`${inbox}.textContent.includes('Discovery snapshot')`,'live public results');
 assert.ok(await evaluate(`${inbox}.querySelectorAll('li').length>0`),'Live results and source coverage rendered');
 assert.ok(await evaluate(`${inbox}.textContent.includes('source scope(s) unavailable')`),'Partial-source failure visible');
 console.log('PASS: live public results and failed-source warning rendered');

 // Browser-only failure injection: no backend state or private records changed.
 await evaluate(`window.__originalDiscoveryFetch=window.fetch;window.fetch=(url,init)=>String(url)==='/api/discovery/feed'?Promise.resolve(new Response('unavailable',{status:502})):window.__originalDiscoveryFetch(url,init)`);
 await evaluate(`${inbox}.querySelector('button').click()`);
 await wait(`${inbox}.querySelector('[role="alert"]')`,'failure message');
 assert.match(await evaluate(`${inbox}.querySelector('[role="alert"]').textContent`),/unavailable/i);
 assert.equal(await evaluate(`${inbox}.textContent.includes('Discovery snapshot')`),false,'Prior results cleared on failure');
 console.log('PASS: total failure displayed without stale successful results');

 const runAt=new Date().toISOString();
 const scopes=['fema-fl','federal-fl-grants','federal-fl-defibrillator','nyc-cardiac','nyc-cpr','nyc-ventilation','nyc-ambulance','nyc-brands','nyc-software','chicago-cardiac','chicago-cpr','chicago-ventilation','chicago-ambulance','chicago-software','chicago-brands'];
 const empty={schemaVersion:2,runAt,items:[],evicted:0,conflictingIds:0,scopes:scopes.map(id=>({id,status:'ok',sourceRows:0,withheld:0,hasMore:false,lastSuccess:runAt}))};
 await evaluate(`window.fetch=(url,init)=>String(url)==='/api/discovery/feed'?Promise.resolve(Response.json(${JSON.stringify(empty)})):window.__originalDiscoveryFetch(url,init)`);
 await evaluate(`${inbox}.querySelector('button').click()`);
 await wait(`${inbox}.textContent.includes('No records match this view')`,'valid empty response');
 assert.equal(await evaluate(`!!${inbox}.querySelector('[role="alert"]')`),false);
 console.log('PASS: successful empty sample distinguished from source failure');
 await evaluate(`window.fetch=window.__originalDiscoveryFetch;delete window.__originalDiscoveryFetch`);
}finally{
 socket?.close();
 const exited=new Promise(resolve=>browser.once('exit',resolve));
 browser.kill('SIGTERM');
 await Promise.race([exited,sleep(3000)]);
 await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});
}
