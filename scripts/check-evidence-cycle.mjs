import {memberPreview} from './isolated-member-preview.mjs';
/** Read-only source-to-render checks. All non-loopback traffic and all writes are blocked. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp, mkdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const base = process.env.PROFILE_TEST_URL || 'http://127.0.0.1:5173/';
assert(['127.0.0.1', 'localhost'].includes(new URL(base).hostname), 'Local preview only');
const home = await mkdtemp(path.join(os.tmpdir(), 'evidence-render-'));
const output = path.resolve('generated-artifacts/evidence-cycle');
await mkdir(output, { recursive: true });
const chrome = spawn('chromium', ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage',
  '--remote-debugging-port=0', `--user-data-dir=${home}`, 'about:blank'],
{ env: { ...process.env, HOME: home, XDG_CONFIG_HOME: home, XDG_CACHE_HOME: home }, stdio: 'ignore' });
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
let socket;
const results = [];
const publicContextReceipts = new Map();
const procurementReceipts = new Map();
const originalGroupReceipts = new Map();
let blockedExternal = 0, blockedWrites = 0;
let injectedBillingFailurePath, injectedBillingFailures=0;
try {
  let port;
  for (let i = 0; i < 80; i++) {
    try { port = (await readFile(path.join(home, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break; }
    catch { await pause(150); }
  }
  assert(port);
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  socket = new WebSocket(targets.find(row => row.type === 'page' && row.url === 'about:blank').webSocketDebuggerUrl);
  await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
  let nextId = 0;
  const pending = new Map();
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    const timeout = setTimeout(() => { pending.delete(id); reject(Error(method + ' timeout')); }, 30000);
    pending.set(id, message => { clearTimeout(timeout); message.error ? reject(Error(JSON.stringify(message.error))) : resolve(message.result); });
    socket.send(JSON.stringify({ id, method, params }));
  });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id) { pending.get(message.id)?.(message); pending.delete(message.id); return; }
    if (message.method === 'Fetch.requestPaused') {
      const { request, requestId } = message.params;
      const url = new URL(request.url);
      if (url.origin !== new URL(base).origin || request.method !== 'GET') {
        if (request.method !== 'GET') blockedWrites++; else blockedExternal++;
        void send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }).catch(() => {});
      } else if(injectedBillingFailurePath&&url.pathname===injectedBillingFailurePath){
        injectedBillingFailures++;
        void send('Fetch.failRequest',{requestId,errorReason:'Failed'}).catch(()=>{});
      } else void send('Fetch.continueRequest', { requestId }).catch(() => {});
    }
  });
  const ev = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    assert(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const wait = async (expression, label) => {
    for (let i = 0; i < 100; i++) { if (await ev(`Boolean(${expression})`)) return; await pause(300); }
    throw Error('Not rendered: ' + label + ' ' + await ev('document.body.innerText.slice(-500)'));
  };
  const openUntil = async (panelSelector, expression, label) => {
    for (let i = 0; i < 100; i++) {
      const ready = await ev(`(() => {
        const panel = document.querySelector(${JSON.stringify(panelSelector)});
        if (!panel) return false;
        let closed;
        for (let detail = panel.closest('details'); detail; detail = detail.parentElement?.closest('details')) {
          if (!detail.open) closed = detail;
        }
        if (closed) {
          closed.querySelector(':scope > summary')?.click();
          return false;
        }
        return Boolean(${expression});
      })()`);
      if (ready) return;
      await pause(300);
    }
    throw Error('Not rendered: ' + label + ' ' + await ev('document.body.innerText.slice(-500)'));
  };
  const dismissOpeningSplash = async () => {
    for (let i = 0; i < 100; i++) {
      const state = await ev(`(()=>{const splash=document.querySelector('.opening-splash');const skip=splash?.querySelector('.opening-splash__skip');if(skip&&skip.getBoundingClientRect().height>0){skip.click();return 'dismissed';}if(splash)return 'waiting';return document.readyState==='complete'&&document.querySelector('main')?'ready':'waiting';})()`);
      if (state === 'dismissed') {
        await wait('!document.querySelector(".opening-splash")', 'opening splash dismissal');
        await wait('Boolean(document.querySelector("main"))', 'workspace after opening splash');
        return;
      }
      if (state === 'ready') return;
      await pause(300);
    }
    throw Error('Opening splash did not settle ' + await ev('document.body.innerText.slice(-500)'));
  };
  const selectNativeEvidenceGroup = async (group, label) => {
    const panel='[aria-label="Provider source observations"]';
    const selector=panel+' select[data-testid="provider-evidence-group"][aria-label="Evidence group"]';
    const option=selector+' option[value='+JSON.stringify(group)+']';
    await openUntil(panel,'document.querySelector('+JSON.stringify(option)+')',label+' selector');
    const before=await ev('(()=>{const p=document.querySelector('+JSON.stringify(panel)+');return [...p.querySelectorAll(\'[data-testid="product-account-qualification"] select\')].map(e=>e.value);})()');
    await ev('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');e.value='+JSON.stringify(group)+';e.dispatchEvent(new Event("change",{bubbles:true}));})()');
    const row=panel+' [data-field-group='+JSON.stringify(group)+']';
    await wait('document.querySelector('+JSON.stringify(selector)+')?.value==='+JSON.stringify(group)+' && document.querySelector('+JSON.stringify(row)+')',label+' original values');
    const after=await ev('(()=>{const p=document.querySelector('+JSON.stringify(panel)+');return [...p.querySelectorAll(\'[data-testid="product-account-qualification"] select\')].map(e=>e.value);})()');
    assert.deepEqual(after,before,'Native field selection must not change the adjacent product filter');
    await ev('document.querySelectorAll('+JSON.stringify(row)+').forEach(e=>{e.open=true;})');
    return row;
  };
  const nativeReceipts = async selector => ev('(()=>[...document.querySelectorAll('+JSON.stringify(selector)+')].map(row=>({sourceRecordId:row.dataset.sourceRecordId,observationId:row.dataset.observationId,revisionId:row.dataset.revisionId,fields:[...row.querySelectorAll("[data-source-field]")].map(field=>({field:field.dataset.sourceField,path:field.querySelector("dt").innerText,value:field.querySelector("dd").innerText})),overflow:row.scrollWidth>row.clientWidth+2||document.documentElement.scrollWidth>innerWidth+2})))()');
  const functionalReceipts = async (mode,section,group) => {
    const panel='[data-testid="functional-field-evidence"][data-functional-mode='+JSON.stringify(mode)+'][data-functional-section='+JSON.stringify(section)+']';
    const select=panel+' [data-testid="functional-evidence-group"]';
    const option=select+' option[value='+JSON.stringify(group)+']';
    await openUntil(panel,'document.querySelector('+JSON.stringify(option)+')',mode+' functional '+section+' '+group);
    await ev('(()=>{const e=document.querySelector('+JSON.stringify(select)+');e.value='+JSON.stringify(group)+';e.dispatchEvent(new Event("change",{bubbles:true}));})()');
    const row=panel+' [data-field-group='+JSON.stringify(group)+']';
    await wait('document.querySelector('+JSON.stringify(select)+')?.value==='+JSON.stringify(group)+' && document.querySelector('+JSON.stringify(row)+')',mode+' functional source values');
    await ev('document.querySelectorAll('+JSON.stringify(row)+').forEach(e=>{e.open=true;})');
    const receipt=await nativeReceipts(row);
    assert.ok(receipt.length&&receipt.every(r=>r.sourceRecordId&&r.observationId&&r.revisionId&&!r.overflow),'Functional source records must retain identities and fit the viewport');
    return receipt;
  };
  const functionalPublicReceipts=new Map();
  const sourceReceipt = (selector='[aria-label="Provider source context"]') => ev(`(() => {
    const panel=document.querySelector(${JSON.stringify(selector)});
    return {items:[...panel.querySelectorAll('[data-source-context-item]')].map(row=>({
      id:row.dataset.sourceContextItem,sourceRecordId:row.dataset.sourceRecordId,observationId:row.dataset.observationId,
      revisionId:row.dataset.revisionId,text:row.innerText,
      sources:[...row.querySelectorAll('a')].map(link=>link.href)
    })),detailLink:[...panel.querySelectorAll('a')].find(link=>link.innerText==='Open all provider source observations')?.getAttribute('href'),
      overflow:panel.scrollWidth>panel.clientWidth+2||document.documentElement.scrollWidth>innerWidth+2};
  })()`);
  const verifyDiscovery = async (item, width, kind) => {
    const expected=procurementReceipts.get(item.profile+'/'+width);
    await wait(`document.querySelector('.discovery-room option[value=${JSON.stringify(expected.observationId)}]')`, 'discovery source association');
    await ev(`(() => {const option=document.querySelector('.discovery-room option[value=${JSON.stringify(expected.observationId)}]');const select=option.parentElement;select.value=option.value;select.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await wait(`document.querySelector('[data-discovery-source-record][data-observation-id=${JSON.stringify(expected.observationId)}]')`, 'selected discovery source');
    await ev(`document.querySelectorAll('[data-discovery-source-record] details').forEach(row=>{row.open=true;})`);
    const actual=await ev(`(() => {const row=document.querySelector('[data-discovery-source-record][data-observation-id=${JSON.stringify(expected.observationId)}]');return {
      sourceRecordId:row.dataset.discoverySourceRecord,observationId:row.dataset.observationId,revisionId:row.dataset.revisionId,
      fields:[...row.querySelectorAll('[data-source-field]')].map(field=>({field:field.dataset.sourceField,path:field.querySelector('dt').innerText,value:field.querySelector('dd').innerText})),
      overflow:row.scrollWidth>row.clientWidth+2||document.documentElement.scrollWidth>innerWidth+2
    };})()`);
    assert.deepEqual({...actual,overflow:undefined},{...expected,overflow:undefined},'Discovery must retain the exact source association, revision and every original procurement field');
    assert(!actual.overflow,'Discovery source values overflow');
    results.push({kind,profile:item.profile,width,sourceFields:actual.fields.length,parityVerified:true,passed:true});
  };
  await send('Page.enable'); await send('Runtime.enable');
  // County views can load over 250 resources before the first funding search.
  // Keep the full navigation history for both scoped and unexpected national requests.
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: 'performance.setResourceTimingBufferSize(5000);',
  });
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  const overviewReceipts=new Map();
  const overviewReceipt=async()=>{
    const selector='[data-testid="overview-preparation-ready"]';
    await wait('document.querySelector('+JSON.stringify(selector)+')','overview canonical account preparation');
    return ev('(()=>{const p=document.querySelector('+JSON.stringify(selector)+');return {observations:[...p.querySelectorAll("[data-overview-observation]")].map(e=>({id:e.dataset.overviewObservation,revision:e.dataset.revisionId,source:e.dataset.sourceRecordId})),link:p.querySelector("a[href$=\\"#sources\\"]")?.getAttribute("href"),overflow:p.scrollWidth>p.clientWidth+2};})()');
  };
  const cases = [
    { profile: 'FL/registry/usfa:FL:19182', name: 'Brevard County Fire Rescue',
      terms: ['$397,667.78', 'Authorization', 'brevard-legistar-7981', '2025-05-20'], id: '19182', state: 'FL' },
    { profile: 'IL/registry/usfa:IL:CS931', name: 'Chicago Fire Department',
      terms: ['$10,000,000', 'Contract ceiling', 'ZOLL MEDICAL CORP', '2023-12-20', '2028-12-19'], id: 'CS931', state: 'IL' },
  ];
  const geography={profile:'IA/registry/usfa:IA:85010',name:'Nevada Fire Department',id:'85010',state:'IA',terms:['19169','19095','1209 6th St','candidate_pending_reconciliation']};
  // The isolated saved-account fixtures exist only in this temporary browser; no server writes.
  const fixture = JSON.parse(await readFile(new URL('./fixtures/profile-test-accounts.json', import.meta.url)))[0];
  const entries = [...cases,geography].map(item => {
    const record = structuredClone(fixture);
    Object.assign(record, { id: 'qa-evidence-' + item.id, name: item.name, stateCode: item.state, fdid: item.id,
      registryIdentity: { sourceName: 'USFA NFDR', stateCode: item.state, identifier: item.id, name: item.name,
        sourceUrl: 'https://apps.usfa.fema.gov/registry/search' } });
    return [record.id, { record }];
  });
  for (const width of [390, 1440]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 950, deviceScaleFactor: 1, mobile: width < 700 });
    for (const item of cases) {
      const url = new URL(base); url.searchParams.set('profile', item.profile); url.hash = 'equipment';
      await send('Page.navigate', { url: url.href });
      await dismissOpeningSplash();
      await wait('document.querySelector(\'[aria-label="Documented procurement"]\')', item.profile);
      await ev('document.fonts.ready.then(()=>true)');
      for (const dark of [false, true]) {
        await ev(`document.documentElement.classList.toggle('dark', ${dark})`);
        const data = await ev(`(() => {const panel=document.querySelector('[aria-label="Documented procurement"]');
          return {text:panel.innerText, overflow:panel.scrollWidth>panel.clientWidth+2 || document.documentElement.scrollWidth>innerWidth+2};})()`);
        for (const term of item.terms) assert(data.text.includes(term), item.profile + ' missing ' + term);
        assert(!data.overflow, 'Public procurement overflow');
        results.push({ kind: 'public', profile: item.profile, width, dark, passed: true });
      }
      await ev(`document.querySelector('[aria-label="Documented procurement"]').scrollIntoView({block:'start',behavior:'instant'})`);
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      await writeFile(path.join(output, `${item.state}-${width}.png`), Buffer.from(shot.data, 'base64'));
      functionalPublicReceipts.set(item.profile+'/'+width,await functionalReceipts('public','equipment','procurement'));
      url.hash='sources';
      await send('Page.navigate',{url:url.href});
      await dismissOpeningSplash();
      await wait('document.querySelector(\'[aria-label="Provider source observations"]\')', 'public source observations');
      await ev('document.querySelector(\'[aria-label="Provider source observations"]\').open=true');
      await wait('document.querySelector(\'[aria-label="Provider source context"] [data-source-context-item]\')', 'public source context');
      const nativeSelector=await selectNativeEvidenceGroup('procurement','public procurement');
      const originals=await nativeReceipts(nativeSelector);
      assert.ok(originals.length&&originals.every(r=>r.sourceRecordId&&r.observationId&&r.revisionId&&!r.overflow),'Public original procurement records must be identifiable and fit the viewport');
      originalGroupReceipts.set(item.profile+'/'+width,originals);
      assert.deepEqual(functionalPublicReceipts.get(item.profile+'/'+width).map(({overflow,...r})=>r),originals.map(({overflow,...r})=>r),'Public equipment and Sources must deliver the same original procurement rows');
      results.push({kind:'public-functional-source-parity',profile:item.profile,width,group:'procurement',passed:true});
      const originalValues=await ev(`[...document.querySelectorAll('[data-field-group="procurement"]')].map(row=>row.innerText).join('\\n')`);
      for(const term of item.terms.filter(term=>!term.startsWith('$')))assert(originalValues.includes(term),'Original source field missing '+item.profile+' '+term);
      assert(originalValues.includes(item.state==='FL'?'397667.78':'10000000'),'Original amount must survive field projection');
      const receipt=await sourceReceipt();
      assert(receipt.items.length>0&&receipt.items.every(row=>row.id&&row.sourceRecordId&&row.observationId&&row.revisionId),'Source context requires observation and revision identities');
      assert(!receipt.overflow,'Public source context overflow');
      publicContextReceipts.set(item.profile+'/'+width,receipt);
      procurementReceipts.set(item.profile+'/'+width,await ev(`(() => {const row=document.querySelector('[data-field-group="procurement"]');return {
        sourceRecordId:row.dataset.sourceRecordId,observationId:row.dataset.observationId,revisionId:row.dataset.revisionId,
        fields:[...row.querySelectorAll('[data-source-field]')].map(field=>({field:field.dataset.sourceField,path:field.querySelector('dt').innerText,value:field.querySelector('dd').innerText}))
      };})()`));
      results.push({kind:'public-source-context',profile:item.profile,width,observations:receipt.items.length,originalValuesVerified:true,passed:true});
      url.hash='overview';
      await send('Page.navigate',{url:url.href});await dismissOpeningSplash();
      const overview=await overviewReceipt();
      assert.ok(overview.observations.length&&overview.observations.every(o=>o.id&&o.source&&o.revision));
      assert.equal(overview.link,receipt.detailLink);
      assert(!overview.overflow,'Public overview account preparation overflow');
      overviewReceipts.set(item.profile+'/'+width,overview);
      results.push({kind:'public-overview-preparation',profile:item.profile,width,observations:overview.observations.length,passed:true});
      url.hash='discovery';
      await send('Page.navigate',{url:url.href});
      await dismissOpeningSplash();
      await verifyDiscovery(item,width,'public-discovery-source-context');
    }
  }

  // Verify real built funding observations, not synthetic display fixtures.
  // Only exact provider routes may appear as provider-linked records.
  const fundingLedger=async dataset=>ev("fetch('/data/providers/reconciliation-source-"+dataset+".json',{cache:'no-store'}).then(async r=>({status:r.status,type:r.headers.get('content-type'),body:await r.json()}))");
  const stateFunding=await fundingLedger('funding-state-ems');
  const otherFunding=await fundingLedger('funding-other');
  for(const response of [stateFunding,otherFunding]){assert.equal(response.status,200);assert.match(response.type,/application\/json/);}
  const award=stateFunding.body.records.find(r=>r.stateEmsObservation&&r.status==='linked'&&r.routes?.length);
  const contract=otherFunding.body.records.find(r=>r.otherFundingObservation?.kind==='federal-contract'&&r.sourceState==='FL'&&r.sourceCounty==='12031'&&!r.routes?.length);
  assert(award,'A verified state grant provider route is required');assert(contract,'A retained recipient-only Duval federal record is required');
  const inspectFunding=async(selector,dataset,row,grain,expected,openSourceDetails=false)=>{
    const select=selector+' select[aria-label="Retained source dataset"]';
    await openUntil(selector,'document.querySelector('+JSON.stringify(select)+')','funding reconciliation controls');
    const changeSelect=async(s,v)=>ev('(()=>{const e=document.querySelector('+JSON.stringify(s)+');e.value='+JSON.stringify(v)+';e.dispatchEvent(new Event("change",{bubbles:true}));})()');
    await changeSelect(select,dataset);
    const statusSelector=selector+' select[aria-label="Retained source status"]';
    await wait('document.querySelector('+JSON.stringify(statusSelector)+')','funding status selector');
    await changeSelect(statusSelector,'all');
    const search=selector+' input[aria-label="Search retained source records"]';
    await ev('(()=>{const e=document.querySelector('+JSON.stringify(search)+');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(row.id)+');e.dispatchEvent(new Event("input",{bubbles:true}));})()');
    const rowSelector=selector+' tr[data-reconciliation-record='+JSON.stringify(row.id)+']';
    const dl=rowSelector+' [data-source-grain='+JSON.stringify(grain)+']';
    if(openSourceDetails)await openUntil(rowSelector+' details[data-operational-record]','document.querySelector('+JSON.stringify(rowSelector+' details[data-operational-record][open]')+')','original operational details '+row.id);
    await wait('document.querySelector('+JSON.stringify(dl)+')?.innerText.trim()','visible original retained source '+row.id);
    const rendered=await ev('(()=>{const d=document.querySelector('+JSON.stringify(dl)+');const tr=d.closest("tr");return {fields:Object.fromEntries([...d.querySelectorAll("dt")].map(t=>[t.innerText,t.nextElementSibling.innerText])),text:tr.innerText,providerLinks:tr.lastElementChild.querySelectorAll("a").length};})()');
    // Check the actual frontend network destination, not only the built payload.
    const destination=await ev('(()=>{const p=document.querySelector('+JSON.stringify(selector)+');const count=p.querySelector("[data-testid=scoped-source-count]");return {state:p.dataset.reconciliationState,county:p.dataset.reconciliationCounty,route:p.dataset.reconciliationRoute,count:count?.innerText,scope:count?.dataset.sourceScope,requests:performance.getEntriesByType("resource").map(e=>new URL(e.name).pathname)};})()');
    const scopedName=destination.state==='all'?'reconciliation-source-'+dataset+'.json.gz':'reconciliation-scope-'+destination.state+'-'+dataset+'.json.gz';
    assert.equal(destination.scope,destination.state,'Evidence count identifies the actual destination');
    assert.match(destination.count,/retained at this destination/);
    assert.ok(destination.requests.some(p=>p.endsWith('/'+scopedName)),'Actual browser must fetch '+scopedName);
    if(destination.state!=='all')assert.ok(!destination.requests.some(p=>p.endsWith('/reconciliation-source-'+dataset+'.json.gz')),'Local inspector must not download the national compressed ledger');
    results.push({kind:'scoped-retained-ledger-browser-delivery',state:destination.state,county:destination.county,route:destination.route,dataset,asset:scopedName,passed:true});
    for(const [label,value] of Object.entries(expected))assert.equal(rendered.fields[label],value,'Original funding field '+label);
    if(!row.routes?.length)assert.equal(rendered.providerLinks,0,'Held funding may not create a provider link');
    return rendered;
  };
  const money=v=>v==null?'Not reported':v.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:2});
  const grantRoute=award.routes[0],grant=award.stateEmsObservation;
  const grantUrl=new URL(base);grantUrl.searchParams.set('profile',grantRoute.state+'/'+grantRoute.route);grantUrl.hash='sources';
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:950,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:grantUrl.href});await dismissOpeningSplash();
  const providerSelector='[data-testid="national-reconciliation"][data-reconciliation-route='+JSON.stringify(grantRoute.route)+']';
  await wait('document.querySelector('+JSON.stringify(providerSelector)+')','state grant provider reconciliation');
  await inspectFunding(providerSelector,'funding-state-ems',award,'state-ems-award',{'Source record ID':grant.recordId,'Recipient as reported':grant.recipient,'Purpose as reported':grant.purpose,'Reported award':money(grant.reportedAward),'Local match':money(grant.localMatch)});
  results.push({kind:'retained-state-grant-provider-original-values',profile:grantRoute.state+'/'+grantRoute.route,passed:true});
  // New row-level identity review: test the original source in reconciliation
  // and the actual provider Equipment presentation without promoting the grant.
  const recoveredAward=stateFunding.body.records.find(r=>r.stateEmsObservation?.recordId.endsWith(':BR-C03/06-26:item-1')&&r.status==='linked'&&r.routes?.length===1);
  assert(recoveredAward?.equipmentReferences?.mentions.some(m=>m.family==='ventilator'&&m.quantity===1),'New Bedford grant review and original ventilator count must be published');
  const recoveredRoute=recoveredAward.routes[0],recoveredNative=recoveredAward.stateEmsObservation;
  const recoveredUrl=new URL(base);recoveredUrl.searchParams.set('profile',recoveredRoute.state+'/'+recoveredRoute.route);recoveredUrl.hash='sources';
  await send('Page.navigate',{url:recoveredUrl.href});await dismissOpeningSplash();
  const recoveredSelector='[data-testid="national-reconciliation"][data-reconciliation-route='+JSON.stringify(recoveredRoute.route)+']';
  await wait('document.querySelector('+JSON.stringify(recoveredSelector)+')','new equipment award provider source reconciliation');
  const recoveredReceipt=await inspectFunding(recoveredSelector,'funding-state-ems',recoveredAward,'state-ems-award',{'Source record ID':recoveredNative.recordId,'Purpose as reported':recoveredNative.purpose});
  assert.match(recoveredReceipt.text,/Equipment text references/);assert.match(recoveredReceipt.text,/Literal count in source text: 1/);
  recoveredUrl.hash='equipment';
  await send('Page.navigate',{url:recoveredUrl.href});await dismissOpeningSplash();
  const refPanel='details[data-testid="provider-equipment-text-references"]';
  await wait('document.querySelector('+JSON.stringify(refPanel)+')','provider equipment original research references');
  await openUntil(refPanel,'document.querySelector('+JSON.stringify(refPanel+'[open]')+')','equipment reference details');
  const researchText=await ev('document.querySelector('+JSON.stringify(refPanel)+').innerText');
  assert.ok(researchText.includes(recoveredNative.recordId));assert.ok(researchText.includes(recoveredNative.purpose));assert.match(researchText,/grant-recipient/);
  assert.match(researchText,/Do not add counts or infer ownership, delivery or installed stock/);
  results.push({kind:'retained-equipment-reference-provider-source-and-equipment-presentation',profile:recoveredRoute.state+'/'+recoveredRoute.route,passed:true});
  // The exact retained Westbrook apparatus allocation must render without
  // mapping Engine 3 to Station 3 or adding proposed replacements to inventory.
  const lifecycleUrl=new URL(base);lifecycleUrl.searchParams.set('profile','ME/registry/usfa:ME:C0260');lifecycleUrl.hash='equipment';
  await send('Page.navigate',{url:lifecycleUrl.href});await dismissOpeningSplash();
  const assetPanel='[data-testid="provider-asset-lifecycle"]';
  await wait('document.querySelector('+JSON.stringify(assetPanel)+')','Westbrook lifecycle evidence');
  const assetText=await ev('document.querySelector('+JSON.stringify(assetPanel)+').innerText');
  for(const value of ['Engine 3','Ladder 4','6 · Dated reported inventory','2 · Requested quantity','No verified station assignment'])assert.ok(assetText.includes(value),value);
  const capitalPanel='[data-testid="provider-capital-planning"]';
  await wait('document.querySelector('+JSON.stringify(capitalPanel)+')','Westbrook capital project');
  assert.equal(await ev('document.querySelector('+JSON.stringify(capitalPanel+' [data-project-id="westbrook-fy2025-monitor-replacement"]')+').getAttribute("data-project-state")'),'proposal-review');
  const brownCapital=new URL(base);brownCapital.searchParams.set('profile','TX/registry/usfa:TX:BV701');brownCapital.hash='equipment';
  await send('Page.navigate',{url:brownCapital.href});await dismissOpeningSplash();
  const brownProject=capitalPanel+' [data-project-id="brownsville-commission-2026-12-01-lp35"]';
  await wait('document.querySelector('+JSON.stringify(brownProject)+')','Brownsville reconciled contract approval');
  assert.equal(await ev('document.querySelector('+JSON.stringify(brownProject)+').getAttribute("data-project-state")'),'restricted-procurement');
  const commercial='[data-testid="commercial-opportunity-summary"]';
  await wait('document.querySelector('+JSON.stringify(commercial+' [data-outcome="restricted-purchasing"]')+')','Brownsville restricted commercial classification');
  assert.equal(await ev('document.querySelectorAll('+JSON.stringify(commercial+' [data-outcome="active-competitive"]')+').length'),0);
  results.push({kind:'capital-project-status-presentation',profile:'TX/registry/usfa:TX:BV701',passed:true});
  lifecycleUrl.hash='stations';
  await send('Page.navigate',{url:lifecycleUrl.href});await dismissOpeningSplash();
  const allocations='[data-testid="provider-asset-allocations"]';
  await wait('document.querySelector('+JSON.stringify(allocations)+')','Westbrook Stations apparatus allocations');
  const allocationText=await ev('document.querySelector('+JSON.stringify(allocations)+').innerText');
  for(const value of ['Engine 3','Ladder 4','No verified station assignment'])assert.ok(allocationText.includes(value),value);
  assert.equal(await ev('document.querySelectorAll("[data-testid=station-asset-allocations]").length'),0);
  results.push({kind:'retained-asset-lifecycle-and-apparatus-placement',profile:'ME/registry/usfa:ME:C0260',passed:true});


  // Merced council authorization identifies an intended apparatus, not an installed device.
  // Verify the original field is rendered from the same observation in Equipment,
  // Sources and Discovery at both mobile and desktop widths.
  const merced={profile:'CA/registry/usfa:CA:24030'};
  for(const width of [390,1440]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:950,deviceScaleFactor:1,mobile:width<700});
    const url=new URL(base);url.searchParams.set('profile',merced.profile);url.hash='equipment';
    await send('Page.navigate',{url:url.href});await dismissOpeningSplash();
    await wait('document.querySelector('+JSON.stringify(assetPanel)+')','Merced asset lifecycle');
    const lifecycleText=await ev('document.querySelector('+JSON.stringify(assetPanel)+').innerText');
    assert.match(lifecycleText,/Intended apparatus: Truck 51/);
    assert.match(lifecycleText,/allocation, installation and current possession are not confirmed/);
    const project=capitalPanel+' [data-project-id="merced-council-26-798"]';
    await wait('document.querySelector('+JSON.stringify(project)+')','Merced purchasing project');
    assert.equal(await ev('document.querySelector('+JSON.stringify(project)+').getAttribute("data-project-state")'),'restricted-procurement');
    const functional=await functionalReceipts('public','equipment','equipment');
    const field='assetContext.capitalProject.intendedApparatus';
    const matches=functional.filter(r=>r.fields.some(v=>v.field===field&&v.value==='Truck 51'));
    assert.equal(matches.length,1,'Intended apparatus must appear once in the equipment source group');
    const expected=matches[0];
    url.hash='sources';await send('Page.navigate',{url:url.href});await dismissOpeningSplash();
    const selector=await selectNativeEvidenceGroup('equipment','Merced original equipment evidence');
    const source=(await nativeReceipts(selector)).find(r=>r.observationId===expected.observationId);
    assert.deepEqual(source,expected,'Equipment and Sources must retain the same original observation and values');
    url.hash='discovery';await send('Page.navigate',{url:url.href});await dismissOpeningSplash();
    // Reuse the existing Discovery receipt comparison against the original native fields.
    procurementReceipts.set(merced.profile+'/'+width,expected);
    await verifyDiscovery(merced,width,'merced-intended-apparatus-discovery-parity');
    results.push({kind:'merced-intended-apparatus-equipment-source-parity',profile:merced.profile,width,passed:true});
  }


  // The exact verified baseline route has both operating USFA and NPPES
  // billing organization evidence. Compare the actual built native receipts,
  // directory, functional People section, Sources and Discovery.
  const contactCase={profile:'FL/registry/usfa:FL:10082'};
  const contactReceipts=await ev("fetch('/data/providers/source-delivery-public-FL.json',{cache:'no-store'}).then(r=>r.json()).then(s=>s.providers['registry/usfa:FL:10082'].contactObservations)");
  assert.equal(contactReceipts['operating-contacts'].length,1);
  assert.equal(contactReceipts['billing-contacts'].length,1);
  for(const width of [390,1440]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:950,deviceScaleFactor:1,mobile:width<700});
    const url=new URL(base);url.searchParams.set('profile',contactCase.profile);
    for(const group of ['operating-contacts','billing-contacts']){
      const expectedNative=contactReceipts[group][0];
      url.hash='people';await send('Page.navigate',{url:url.href});await dismissOpeningSplash();
      const card='[data-retained-contact-key='+JSON.stringify(expectedNative.key)+']';
      await wait('document.querySelector('+JSON.stringify(card)+')','retained organization directory card');
      const directory=await ev('(()=>{const p=document.querySelector('+JSON.stringify(card)+');return {scope:p.dataset.contactScope,url:[...p.querySelectorAll("a")].find(a=>a.innerText==="Registry reference")?.href};})()');
      assert.deepEqual(directory,{scope:expectedNative.scope,url:expectedNative.sourceUrl});
      const functional=await functionalReceipts('public','people',group);
      const expected=functional.find(r=>r.observationId===expectedNative.observationId);
      assert.ok(expected,'Contact observation missing from People');
      assert.equal(expected.sourceRecordId,expectedNative.sourceRecordId);
      assert.equal(expected.revisionId,expectedNative.revisionId);
      assert.equal(expected.fields.find(v=>v.field==='sourceUrl')?.value,expectedNative.sourceUrl);
      url.hash='sources';await send('Page.navigate',{url:url.href});await dismissOpeningSplash();
      const selector=await selectNativeEvidenceGroup(group,'original archived contact');
      assert.deepEqual((await nativeReceipts(selector)).find(r=>r.observationId===expected.observationId),expected);
      url.hash='discovery';await send('Page.navigate',{url:url.href});await dismissOpeningSplash();
      procurementReceipts.set(contactCase.profile+'/'+width,expected);
      await verifyDiscovery(contactCase,width,'retained-contact-discovery-parity-'+group);
      results.push({kind:'retained-contact-directory-people-sources-parity',profile:contactCase.profile,group,width,passed:true});
    }
  }

  const countyUrl=new URL(base);countyUrl.search=new URLSearchParams({state:'FL',county:'Duval County'});
  await send('Page.navigate',{url:countyUrl.href});await dismissOpeningSplash();
  const countySelector='[data-testid="national-reconciliation"][data-reconciliation-county="12031"]';
  await openUntil('.county-reference-sources details.cv-note','document.querySelector('+JSON.stringify(countySelector)+')','county public source coverage');
  const federalRecord=contract.otherFundingObservation.record;
  const fields={'Federal award identifier':federalRecord.id,'Award recipient / contractor':federalRecord.recipient,'Recipient-address county FIPS':federalRecord.county,'Federal award amount':money(federalRecord.awardAmount)};
  const paFunding=await fundingLedger('funding-pa');
  assert.equal(paFunding.status,200);assert.match(paFunding.type,/application\/json/);
  const fundingRecords=[...stateFunding.body.records,...otherFunding.body.records,...paFunding.body.records];
  const checkEquipmentGaps=async(selector,state,county)=>{
    const queue=selector+' [data-testid="commercial-equipment-gap-queue"]';
    const count=queue+' [data-testid="unlinked-equipment-document-count"][data-coverage="complete"]';
    await openUntil(queue,'document.querySelector('+JSON.stringify(count)+')','unlinked equipment source queue');
    const expected=fundingRecords.filter(r=>(r.equipmentReferences?.mentions.length||r.equipmentNarratives?.some(n=>n.reference?.mentions.length))&&!r.routes?.length&&r.sourceScopeStates?.includes(state)&&(!county||r.counties?.includes(county))).length;
    assert.equal(Number(await ev('document.querySelector('+JSON.stringify(count)+').getAttribute("data-unlinked-count")')),expected);
    results.push({kind:'retained-unlinked-equipment-source-queue',state,...(county?{county}:{}),count:expected,passed:true});
  };
  const countyReceipt=await inspectFunding(countySelector,'funding-other',contract,'federal-contract-recipient',fields);
  assert.match(countyReceipt.text,/Source geography only/);
  assert.match(countyReceipt.text,/not the purchasing agency/);
  results.push({kind:'retained-federal-recipient-county-original-values',county:'12031',passed:true});
  await checkEquipmentGaps(countySelector,'FL','12031');
  // The top-level geographic panel now follows the selected county, so explicitly return to state scope.
  const stateUrl=new URL(base);stateUrl.search=new URLSearchParams({state:'FL'});
  await send('Page.navigate',{url:stateUrl.href});await dismissOpeningSplash();
  const stateSelector='[data-testid="national-reconciliation"][data-reconciliation-state="FL"][data-reconciliation-county=""][data-reconciliation-route=""]';
  await wait('document.querySelector('+JSON.stringify(stateSelector)+')','state reconciliation');
  await inspectFunding(stateSelector,'funding-other',contract,'federal-contract-recipient',fields);
  results.push({kind:'retained-federal-recipient-state-original-values',state:'FL',passed:true});
  await checkEquipmentGaps(stateSelector,'FL');

  const physicianAnnual=await fundingLedger('physician-annual');
  assert.equal(physicianAnnual.status,200);assert.match(physicianAnnual.type,/application\/json/);
  const clinician=physicianAnnual.body.records.find(r=>r.physicianObservation&&r.routes?.length);
  assert(clinician,'A linked retained clinician row is required');
  const clinicianRoute=clinician.routes[0],obs=clinician.physicianObservation;
  const clinicianUrl=new URL(base);clinicianUrl.searchParams.set('profile',clinicianRoute.state+'/'+clinicianRoute.route);clinicianUrl.hash='sources';
  await send('Page.navigate',{url:clinicianUrl.href});await dismissOpeningSplash();
  const clinicianSelector='[data-testid="national-reconciliation"][data-reconciliation-route='+JSON.stringify(clinicianRoute.route)+']';
  await wait('document.querySelector('+JSON.stringify(clinicianSelector)+')','physician source reconciliation');
  const expectedNative=Object.fromEntries(Object.entries(obs.values).map(([k,v])=>[k,v==null||v===''?'Not reported':String(v)]));
  const clinicianReceipt=await inspectFunding(clinicianSelector,'physician-annual',clinician,'physician-cms-source-row',{'Physician NPI':obs.npi,'Source record ID':obs.sourceId,...expectedNative});
  assert.match(clinicianReceipt.text,/not agency claims/);
  results.push({kind:'retained-physician-provider-original-values',profile:clinicianRoute.state+'/'+clinicianRoute.route,nativeFields:Object.keys(expectedNative).length,passed:true});

  // Select an actual retained ECG procedure through its established medical
  // oversight relationship. No synthetic provider or clinical value.
  const physicianProcedures=await fundingLedger('physician-procedures');
  assert.equal(physicianProcedures.status,200);
  const relatedProcedure=physicianProcedures.body.records.find(r=>r.routes?.length&&/\b(ecg|ekg|12.lead)\b/i.test(r.physicianObservation?.values?.HCPCS_Desc??''));
  assert.ok(relatedProcedure,'A retained related clinician procedure is required');
  const relatedRoute=relatedProcedure.routes[0],relatedProfile=relatedRoute.state+'/'+relatedRoute.route;
  const relatedUrl=new URL(base);relatedUrl.searchParams.set('profile',relatedProfile);
  const relatedReceipts=await ev("fetch('/data/providers/source-delivery-public-"+relatedRoute.state+".json',{cache:'no-store'}).then(r=>r.json()).then(s=>s.providers["+JSON.stringify(relatedRoute.route)+"])");
  assert.ok(relatedReceipts.clinicianResearch?.monitor?.some(r=>r.sourceId===relatedProcedure.id),'Native clinician candidate missing product research receipt');
  const inspectWorkflow=async(panel,family,kind)=>{
    const select=panel+' select';
    await openUntil(panel,'document.querySelector('+JSON.stringify(select+' option[value='+JSON.stringify(family)+']')+')','product workflow family selector');
    await ev('(()=>{const e=document.querySelector('+JSON.stringify(select)+');e.value='+JSON.stringify(family)+';e.dispatchEvent(new Event("change",{bubbles:true}));})()');
    const question=panel+' [data-workflow-question='+JSON.stringify(family+'/'+kind)+']';
    await openUntil(question,'document.querySelector('+JSON.stringify(question)+')','product workflow research question');
    const result=await ev('(()=>{const row=document.querySelector('+JSON.stringify(question)+');return {text:row.innerText,support:[...row.querySelectorAll("[data-workflow-observation]")].map(e=>e.dataset.workflowObservation),overflow:row.scrollWidth>row.clientWidth+2||document.documentElement.scrollWidth>innerWidth+2};})()');
    assert.ok(result.support.length);assert(!result.overflow,'Product workflow question overflow');
    return result;
  };
  const requireOriginalSupport=async(group,ids)=>{
    const selector=await selectNativeEvidenceGroup(group,'original '+group+' supporting workflow');
    for(let page=0;page<12;page++){
      const native=await nativeReceipts(selector);
      if(native.some(o=>ids.includes(o.observationId)))return;
      const more=await ev('(()=>{const p=document.querySelector(\'[aria-label="Provider source observations"]\');const b=[...p.querySelectorAll("button")].find(e=>e.innerText==="Show more observations");if(!b)return false;b.click();return true;})()');
      if(!more)break;await pause(120);
    }
    assert.fail('Workflow support must retain the original '+group+' association');
  };
  for(const width of [390,1440]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:950,deviceScaleFactor:1,mobile:width<700});
    relatedUrl.hash='sources';await send('Page.navigate',{url:relatedUrl.href});await dismissOpeningSplash();
    const panel='[aria-label="Provider source observations"] [data-testid="product-account-qualification"]';
    // Source fields mount their children only after the outer details is opened.
    // Wait on that existing ancestor, not on the not-yet-mounted product panel.
    await openUntil('[aria-label="Provider source observations"]','document.querySelector('+JSON.stringify(panel+' select option[value="monitor"]')+')','source workflow panel mounted');
    const research=await inspectWorkflow(panel,'monitor','clinician-context');
    assert.match(research.text,/not agency outcomes/);
    assert.match(research.text,/No purchasing authority inferred/);
    assert.ok(research.support.length>=2,'Exact clinician and oversight records are required');
    // A related MIPS measure may be newer than the procedure. Verify the
    // selected original kind rather than assuming procedure precedence.
    const kinds=['physician-procedures',...(relatedReceipts.groupRows['physician-measures']?['physician-measures']:[])];
    let foundClinicalSupport=false;
    for(const group of kinds){
      const selector=await selectNativeEvidenceGroup(group,'original clinician workflow support');
      for(let page=0;page<12;page++){
        if((await nativeReceipts(selector)).some(o=>research.support.includes(o.observationId))){foundClinicalSupport=true;break;}
        const more=await ev(`(()=>{const p=document.querySelector('[aria-label="Provider source observations"]');const b=[...p.querySelectorAll("button")].find(e=>e.innerText==="Show more observations");if(!b)return false;b.click();return true;})()`);
        if(!more)break;await pause(120);
      }
      if(foundClinicalSupport)break;
    }
    assert.ok(foundClinicalSupport,'Workflow must retain an original clinician procedure or measure');
    await requireOriginalSupport('medical-oversight',research.support);
    relatedUrl.hash='discovery';await send('Page.navigate',{url:relatedUrl.href});await dismissOpeningSplash();
    await openUntil('.discovery-room','document.querySelector(\'.discovery-room [data-testid="product-account-qualification"] select option[value="monitor"]\')','discovery workflow panel mounted');
    const discovery=await inspectWorkflow('.discovery-room [data-testid="product-account-qualification"]','monitor','clinician-context');
    assert.deepEqual(discovery.support,research.support,'Discovery must reuse the same supporting observations');
    assert.equal(discovery.text,research.text);
    results.push({kind:'native-clinician-product-workflow-parity',profile:relatedProfile,width,support:research.support.length,passed:true});
  }
  const clinicalSummary=await ev("fetch('/data/providers/clinical-coverage-national.json',{cache:'no-store'}).then(r=>r.json())");
  assert.equal(clinicalSummary.physicianApiQueries.length,8);
  assert.equal(clinicalSummary.physicianApiQueries.filter(q=>q.matchedRows===0).length,2);

  // Inspect actual published organizational billing shards and confirm source-to-render parity.
  const billingResponse=await fundingLedger('organization-billing');
  assert.equal(billingResponse.status,200);assert.match(billingResponse.type,/application\/json/);
  const billingRows=billingResponse.body.records;
  const linkedBilling=billingRows.find(r=>r.billingReference?.medicare&&r.billingReference?.medicaid&&r.routes?.some(t=>t.state==='FL')&&r.verifiedRouteCounties?.includes('12031'));
  assert(linkedBilling,'A retained Duval billing identity with both payer sources is required');
  const heldBilling=billingRows.find(r=>r.billingReference?.medicare&&r.sourceState==='FL'&&!r.routes?.length);
  assert(heldBilling,'An unresolved retained Florida billing identity is required');
  const heldMedicaid=billingRows.find(r=>r.billingReference?.medicaid&&!r.billingReference?.medicare&&!r.routes?.length);
  assert(heldMedicaid,'A Medicaid-only retained identity without a provider route is required');
  const billingSelect=async(selector,row,failedPayer)=>{
    const select=selector+' select[aria-label="Retained source dataset"]';
    await openUntil(selector,'document.querySelector('+JSON.stringify(select)+')','billing reconciliation controls');
    const change=async(s,v)=>ev('(()=>{const e=document.querySelector('+JSON.stringify(s)+');e.value='+JSON.stringify(v)+';e.dispatchEvent(new Event("change",{bubbles:true}));})()');
    await change(select,'organization-billing');
    const status=selector+' select[aria-label="Retained source status"]';
    await wait('document.querySelector('+JSON.stringify(status)+')','billing status');await change(status,'all');
    const search=selector+' input[aria-label="Search retained source records"]';
    await ev('(()=>{const e=document.querySelector('+JSON.stringify(search)+');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(row.id)+');e.dispatchEvent(new Event("input",{bubbles:true}));})()');
    const record=selector+' tr[data-reconciliation-record='+JSON.stringify(row.id)+']';
    const detail=record+' details[data-billing-reference='+JSON.stringify(row.id)+']';
    const grain=detail+' [data-source-grain="organization-billing-values"]';
    const payerStates=Object.fromEntries(['medicare','medicaid'].filter(p=>row.billingReference[p]).map(p=>[p,p===failedPayer?'unavailable':'available']));
    const settled=Object.entries(payerStates).map(([payer,state])=>'document.querySelector('+JSON.stringify(detail+' [data-billing-payer="'+payer+'"][data-billing-status="'+state+'"]')+')').join(' && ');
    await openUntil(detail,'document.querySelector('+JSON.stringify(grain)+') && '+settled,'independently settled retained billing '+row.id);
    const rendered=await ev('(()=>{const d=document.querySelector('+JSON.stringify(grain)+');return {text:d.innerText,rows:Object.fromEntries([...d.querySelectorAll("tr[data-billing-source-row]")].map(t=>[t.dataset.billingSourceRow,[...t.cells].map(c=>c.innerText)])),providerLinks:d.closest("tr[data-reconciliation-record]").lastElementChild.querySelectorAll("a").length};})()');
    const expected={};const ref=row.billingReference;const value=v=>v==null||v===''?'Not reported':String(v);
    if(ref.medicare&&failedPayer!=='medicare'){
      const m=await ev("fetch('/"+ref.medicare.shard+"',{cache:'no-store'}).then(r=>r.json())");
      const p=m.providers[row.id];
      assert.equal(m.dataset,ref.medicare.dataset);assert.equal(m.checked,ref.medicare.checked);
      assert.equal(p[4].length,ref.medicare.rowCount);
      for(const r of p[4])expected['medicare/'+row.id+'/'+r[0]+'/'+r[1]]=[r[0],m.codes[r[0]],...r.slice(1)].map(value);
    }
    if(ref.medicaid&&failedPayer!=='medicaid'){
      const m=await ev("fetch('/"+ref.medicaid.shard+"',{cache:'no-store'}).then(r=>r.json())");
      assert.deepEqual(Object.keys(m[row.id]).sort(),ref.medicaid.years);
      for(const [year,[lines,cents]] of Object.entries(m[row.id]))expected['medicaid/'+row.id+'/'+year]=[year,String(lines),String(cents),money(cents/100)];
    }
    assert.deepEqual(rendered.rows,expected,'Retained billing rendered values mismatch '+row.id);
    assert.match(rendered.text,/not individual physician claims/);
    if(!row.routes?.length)assert.equal(rendered.providerLinks,0,'Held billing identity may not establish a provider route');
    if(failedPayer){
      const alert=detail+' [data-billing-payer="'+failedPayer+'"] [role="alert"]';
      assert.match(await ev('document.querySelector('+JSON.stringify(alert)+').innerText'),/other payer source remains independent/);
    }
    return Object.keys(expected).length;
  };
  const billingRoute=linkedBilling.routes.find(t=>t.state==='FL');
  const billingUrl=new URL(base);billingUrl.searchParams.set('profile',billingRoute.state+'/'+billingRoute.route);billingUrl.hash='sources';
  await send('Page.navigate',{url:billingUrl.href});await dismissOpeningSplash();
  const billingProviderSelector='[data-testid="national-reconciliation"][data-reconciliation-route='+JSON.stringify(billingRoute.route)+']';
  const providerBillingRows=await billingSelect(billingProviderSelector,linkedBilling);
  results.push({kind:'retained-organization-billing-provider-original-values',profile:billingRoute.state+'/'+billingRoute.route,rows:providerBillingRows,passed:true});
  // Compare actual canonical Claims, Sources and Discovery values to the original
  // retained Medicaid NPI/year shard, independently of the projected receipt.
  const medicaidCase={profile:billingRoute.state+'/'+billingRoute.route};
  for(const width of [390,1440]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:950,deviceScaleFactor:1,mobile:width<700});
    billingUrl.hash='claims';await send('Page.navigate',{url:billingUrl.href});await dismissOpeningSplash();
    const directPanel='[data-testid="provider-retained-organization-billing"]';
    const directBilling=directPanel+' [data-provider-billing-npi='+JSON.stringify(linkedBilling.id)+']';
    await openUntil(directPanel,'document.querySelector('+JSON.stringify(directBilling)+')','direct provider original billing relationship');
    const directDetail=directBilling+' details[data-billing-reference='+JSON.stringify(linkedBilling.id)+']';
    const directGrain=directDetail+' [data-source-grain="organization-billing-values"]';
    await openUntil(directDetail,'document.querySelector('+JSON.stringify(directGrain)+') && document.querySelector('+JSON.stringify(directDetail+' [data-billing-payer="medicare"][data-billing-status="available"]')+') && document.querySelector('+JSON.stringify(directDetail+' [data-billing-payer="medicaid"][data-billing-status="available"]')+')','direct original payer observations');
    const directCount=await ev('document.querySelectorAll('+JSON.stringify(directGrain+' tr[data-billing-source-row]')+').length');
    assert.equal(directCount,linkedBilling.billingReference.medicare.rowCount+linkedBilling.billingReference.medicaid.years.length);
    results.push({kind:'direct-provider-original-payer-observations',profile:medicaidCase.profile,width,sourceRows:directCount,passed:true});
    const functional=await functionalReceipts('public','claims','medicaid');
    const expected=functional[0];
    const fields=Object.fromEntries(expected.fields.map(v=>[v.field,v.value]));
    assert.match(fields.npi,/^\d{10}$/);
    assert.match(fields.year,/^\d{4}$/);
    const retained=await ev("fetch('/data/medicaid/"+fields.npi.slice(0,2)+".json',{cache:'no-store'}).then(r=>r.json())");
    const tuple=retained[fields.npi][fields.year];
    assert.equal(fields.claimLines,String(tuple[0]));
    assert.equal(fields.paidCents,String(tuple[1]));
    assert.equal(fields.sourceUrl,'https://opendata.hhs.gov/datasets/medicaid-provider-spending');
    billingUrl.hash='sources';await send('Page.navigate',{url:billingUrl.href});await dismissOpeningSplash();
    const selector=await selectNativeEvidenceGroup('medicaid','original retained Medicaid values');
    assert.deepEqual((await nativeReceipts(selector)).find(r=>r.observationId===expected.observationId),expected);
    billingUrl.hash='discovery';await send('Page.navigate',{url:billingUrl.href});await dismissOpeningSplash();
    procurementReceipts.set(medicaidCase.profile+'/'+width,expected);
    await verifyDiscovery(medicaidCase,width,'retained-medicaid-discovery-parity');
    results.push({kind:'retained-medicaid-claims-source-parity',profile:medicaidCase.profile,width,passed:true});
  }
  await send('Page.navigate',{url:countyUrl.href});await dismissOpeningSplash();
  await openUntil('.county-reference-sources details.cv-note','document.querySelector('+JSON.stringify(countySelector)+')','county billing evidence coverage');
  const countyBillingRows=await billingSelect(countySelector,linkedBilling);
  results.push({kind:'retained-organization-billing-county-original-values',county:'12031',rows:countyBillingRows,passed:true});
  // Fail one real retained shard at a time in a fresh local county view. The
  // other payer must retain every original row and the failed payer must be
  // explicitly unavailable, not zero. Retry restores only that source.
  await send('Network.enable');await send('Network.setCacheDisabled',{cacheDisabled:true});
  for(const payer of ['medicare','medicaid']){
    injectedBillingFailurePath='/'+linkedBilling.billingReference[payer].shard;
    const before=injectedBillingFailures;
    try{
      await send('Page.navigate',{url:countyUrl.href});await dismissOpeningSplash();
      await openUntil('.county-reference-sources details.cv-note','document.querySelector('+JSON.stringify(countySelector)+')','county billing partial failure');
      const survivingRows=await billingSelect(countySelector,linkedBilling,payer);
      assert.ok(survivingRows>0,'Independent payer rows must survive');
      assert.ok(injectedBillingFailures>before,'Failure injection must reach the intended native shard');
      injectedBillingFailurePath=undefined;
      const detail=countySelector+' tr[data-reconciliation-record='+JSON.stringify(linkedBilling.id)+'] details[data-billing-reference='+JSON.stringify(linkedBilling.id)+']';
      const retry=detail+' [data-billing-payer="'+payer+'"] button';
      await ev('document.querySelector('+JSON.stringify(retry)+').click()');
      const restoredRows=await billingSelect(countySelector,linkedBilling);
      assert.ok(restoredRows>survivingRows,'Retry must restore the failed source');
      results.push({kind:'retained-billing-independent-source-recovery',county:'12031',failedPayer:payer,survivingRows,restoredRows,passed:true});
    }finally{injectedBillingFailurePath=undefined;}
  }
  await send('Network.setCacheDisabled',{cacheDisabled:false});
  await send('Page.navigate',{url:stateUrl.href});await dismissOpeningSplash();
  const stateBillingRows=await billingSelect(stateSelector,heldBilling);
  results.push({kind:'retained-organization-billing-state-held-original-values',state:'FL',rows:stateBillingRows,passed:true});
  const nationalBillingSelector='[data-testid="national-reconciliation"][data-reconciliation-state="all"][data-reconciliation-county=""][data-reconciliation-route=""]';
  // Home is intentionally map-only. Enter the actual national evidence route,
  // independent of whether the authenticated saved-agency directory is available.
  const openNationalIntelligence=async()=>{
    await send('Page.navigate',{url:base});await dismissOpeningSplash();
    const entry='[data-testid="button-national-intelligence"]';
    await wait('document.querySelector('+JSON.stringify(entry)+')','national intelligence navigation entry');
    await ev('(()=>{const button=document.querySelector('+JSON.stringify(entry)+');if(!button.getClientRects().length){const browse=document.querySelector(".home-map-browse-toggle");if(browse&&browse.getAttribute("aria-expanded")!=="true")browse.click();}})()');
    await wait('document.querySelector('+JSON.stringify(entry)+')?.getClientRects().length>0','visible national intelligence entry');
    await ev('document.querySelector('+JSON.stringify(entry)+').click()');
    await wait('document.querySelector('+JSON.stringify(nationalBillingSelector)+')','national reconciliation route');
    assert.equal(await ev('document.querySelectorAll('+JSON.stringify(nationalBillingSelector)+').length'),1,'Exactly one national reconciliation panel is required');
  };
  await openNationalIntelligence();
  const nationalBillingRows=await billingSelect(nationalBillingSelector,heldMedicaid);
  results.push({kind:'retained-organization-billing-national-held-original-values',rows:nationalBillingRows,passed:true});

  // A linked identity-only station must reach the actual public Stations view
  // even though the older compact station directory intentionally omits it.
  const stationLedger=await fundingLedger('historical-stations');
  assert.equal(stationLedger.status,200);
  const identityOnly=stationLedger.body.records.find(r=>r.status==='linked'&&r.routes?.length===1&&r.stationIdentity?.scope==='historical-site-identity-only'&&r.stationObservation);
  assert(identityOnly,'A retained verified historical identity-only row is required');
  const stationTarget=identityOnly.routes[0],stationUrl=new URL(base);
  stationUrl.searchParams.set('profile',stationTarget.state+'/'+stationTarget.route);stationUrl.hash='stations';
  const stationPanel='[data-testid="provider-historical-station-observations"]';
  const stationSearch=stationPanel+' input[aria-label="Find an archived site"]';
  const stationRow=stationPanel+' [data-historical-source-id='+JSON.stringify(identityOnly.id)+']';
  for(const width of [390,1440]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:950,deviceScaleFactor:1,mobile:width<700});
    await send('Page.navigate',{url:stationUrl.href});await dismissOpeningSplash();
    await openUntil(stationPanel,'document.querySelector('+JSON.stringify(stationSearch)+')','provider original historical station records');
    await ev('(()=>{const e=document.querySelector('+JSON.stringify(stationSearch)+');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(identityOnly.id)+');e.dispatchEvent(new Event("input",{bubbles:true}));})()');
    await wait('document.querySelector('+JSON.stringify(stationRow)+')','identity-only original station row');
    const actual=await ev('(()=>{const p=document.querySelector('+JSON.stringify(stationRow)+');return {basis:p.querySelector("[data-testid=historical-site-identity-basis]").innerText,values:Object.fromEntries([...p.querySelectorAll("dd[data-source-field]")].map(e=>[e.dataset.sourceField,e.innerText])),text:p.innerText,url:p.querySelector("a").href};})()');
    assert.equal(actual.basis,identityOnly.stationIdentity.basis);
    assert.deepEqual(actual.values,Object.fromEntries(Object.entries(identityOnly.stationObservation.measurements).map(([k,v])=>[k,v===null?'Not reported':v<0?String(v)+' (negative source value; not a count)':String(v)])));
    assert.match(actual.text,/Identity only; no publishable positive measures or station phone/);
    assert.match(actual.text,/not current fleet or staff totals/);
    assert.equal(actual.url,identityOnly.stationObservation.sourceUrl);
    results.push({kind:'provider-original-historical-station-identity-only',profile:stationTarget.state+'/'+stationTarget.route,width,sourceId:identityOnly.id,passed:true});
    const identityReceipts=await functionalReceipts('public','stations','historical-station-identity-only');
    const identityReceipt=identityReceipts.find(r=>r.fields.some(f=>f.field==='sourceId'&&f.value===identityOnly.id));
    assert.ok(identityReceipt,'Original identity-only station missing from shared functional projection');
    assert.ok(identityReceipt.fields.some(f=>f.field==='identityBasis'&&f.value===identityOnly.stationIdentity.basis));
    results.push({kind:'shared-functional-historical-station-identity',profile:stationTarget.state+'/'+stationTarget.route,width,sourceId:identityOnly.id,passed:true});
    stationUrl.hash='discovery';
    await send('Page.navigate',{url:stationUrl.href});await dismissOpeningSplash();
    const optionExpression='[...document.querySelectorAll(".discovery-room option")].find(o=>o.value.includes('+JSON.stringify('Historical HIFLD source observation '+identityOnly.id+';')+')&&o.value.includes('+JSON.stringify(identityOnly.stationObservation.sourceUrl)+'))';
    await wait(optionExpression,'provider historical station Discovery evidence');
    await ev('(()=>{const o='+optionExpression+';const s=o.parentElement;s.value=o.value;s.dispatchEvent(new Event("change",{bubbles:true}));})()');
    await wait('document.querySelector("[data-testid=discovery-visible-source-evidence]")?.innerText.includes('+JSON.stringify('Historical HIFLD source observation '+identityOnly.id+';')+')','selected historical Discovery observation');
    const discoveryText=await ev('document.querySelector("[data-testid=discovery-visible-source-evidence]").innerText');
    assert.match(discoveryText,/Not current fleet, staff or equipment inventory/);
    assert.ok(discoveryText.includes(identityOnly.stationIdentity.basis));
    results.push({kind:'provider-original-historical-station-discovery',profile:stationTarget.state+'/'+stationTarget.route,width,sourceId:identityOnly.id,passed:true});
    stationUrl.hash='stations';
  }

  // Retained source values at all four geographic/provider levels; no synthetic rows.
  const incidents=await fundingLedger('neris-incidents');
  const departments=await fundingLedger('neris-departments');
  const historical=await fundingLedger('nfirs-incidents');
  for(const result of [incidents,departments,historical]){assert.equal(result.status,200);assert.match(result.type,/application\/json/);}
  const opsRow=departments.body.records.find(r=>r.operationalObservation?.kind==='neris-departments'&&r.routes?.some(t=>t.state==='FL')&&r.verifiedRouteCounties?.includes('12031')&&Object.keys(r.operationalObservation.row.counts).length>0);
  const reportRow=incidents.body.records.find(r=>r.operationalObservation?.kind==='neris-incidents'&&r.sourceState==='FL');
  const historicRow=historical.body.records.find(r=>r.operationalObservation?.kind==='nfirs-incidents'&&r.sourceState==='FL');
  assert(opsRow&&reportRow&&historicRow,'Actual retained operational source fixtures required');
  const origValue=v=>v==null||v===''?'Not reported':String(v);
  const stamp=v=>v===null?'Not reported':new Date(v).toISOString()+' (epoch ms '+v+')';
  const deptNames={station_count:'NERIS reported stations',unit_count:'NERIS registered units (all types)',ems_only_career_ft:'Full-time EMS-only personnel',ems_only_career_pt:'Part-time EMS-only personnel',ems_only_volunteer:'Volunteer EMS-only personnel',firefighters_career_ft:'Full-time firefighters',firefighters_career_pt:'Part-time firefighters',firefighters_volunteer:'Volunteer firefighters',civilians_career_ft:'Full-time civilian personnel',civilians_career_pt:'Part-time civilian personnel',civilians_volunteer:'Volunteer civilian personnel',ems_services:'NERIS reported EMS capabilities',fire_services:'NERIS reported fire capabilities'};
  const operationalFields=o=>({
   ...(o.kind==='nfirs-incidents'?{'State FDID':o.nativeId}:{'NERIS department ID':o.nativeId}),
   'Source department state':o.state,
   ...(o.kind==='neris-incidents'?{'Public report rows':String(o.row[0]),'First call timestamp':stamp(o.row[1]),'Last call timestamp':stamp(o.row[2])}:o.kind==='nfirs-incidents'?{'Reporting year':'2024','Primary incident report rows':String(o.row[0]),'Rescue and EMS report rows (300 series)':String(o.row[1])}:{
     ...Object.fromEntries(Object.entries(deptNames).map(([k,label])=>[label+' ('+k+')',origValue(o.row.counts[k]??o.row.capabilities[k])])),
     'Source-reported website':origValue(o.row.website),'Department export timestamp':stamp(o.row.exportDate)
   })
  });
  const opRoute=opsRow.routes.find(t=>t.state==='FL'),opUrl=new URL(base);
  opUrl.searchParams.set('profile',opRoute.state+'/'+opRoute.route);opUrl.hash='sources';
  await send('Page.navigate',{url:opUrl.href});await dismissOpeningSplash();
  const opSelector='[data-testid="national-reconciliation"][data-reconciliation-route='+JSON.stringify(opRoute.route)+']';
  const providerOps=await inspectFunding(opSelector,'neris-departments',opsRow,'operational-source-row',operationalFields(opsRow.operationalObservation),true);
  assert.match(providerOps.text,/not validated current inventory/);
  results.push({kind:'retained-neris-department-provider-original-values',profile:opRoute.state+'/'+opRoute.route,passed:true});
  await send('Page.navigate',{url:countyUrl.href});await dismissOpeningSplash();
  await openUntil('.county-reference-sources details.cv-note','document.querySelector('+JSON.stringify(countySelector)+')','county operational evidence coverage');
  const countyOps=await inspectFunding(countySelector,'neris-departments',opsRow,'operational-source-row',operationalFields(opsRow.operationalObservation),true);
  assert.match(countyOps.text,/not incident locations or a service area/);
  results.push({kind:'retained-neris-department-county-original-values',county:'12031',passed:true});
  await send('Page.navigate',{url:stateUrl.href});await dismissOpeningSplash();
  const stateOps=await inspectFunding(stateSelector,'neris-incidents',reportRow,'operational-source-row',operationalFields(reportRow.operationalObservation),true);
  assert.match(stateOps.text,/not unique incidents/);
  results.push({kind:'retained-neris-incident-state-original-values',state:'FL',passed:true});
  await openNationalIntelligence();
  const nationalOps=await inspectFunding(nationalBillingSelector,'nfirs-incidents',historicRow,'operational-source-row',operationalFields(historicRow.operationalObservation),true);
  assert.match(nationalOps.text,/not an additional total/);
  results.push({kind:'retained-nfirs-national-original-values',passed:true});

  // Inspect exact retained enrollment and credential values. The independent
  // Python verifier reconstructs the ledger payload from original source files.
  const enrollmentLedger=await fundingLedger('official-enrollment'),credentialLedger=await fundingLedger('official-credential');
  for(const result of [enrollmentLedger,credentialLedger]){assert.equal(result.status,200);assert.match(result.type,/application\/json/);}
  const heldEnrollment=enrollmentLedger.body.records.find(r=>r.eligibilityObservation?.kind==='enrollment'&&r.sourceState==='FL'&&!r.routes?.length);
  const linkedCredential=credentialLedger.body.records.find(r=>r.eligibilityObservation?.kind==='credential'&&r.routes?.some(t=>t.state==='MO'));
  const heldCredential=credentialLedger.body.records.find(r=>r.eligibilityObservation?.kind==='credential'&&r.eligibilityObservation.scope==='air'&&r.sourceCounty==='29097'&&!r.routes?.length);
  assert(heldEnrollment&&linkedCredential&&heldCredential,'Actual retained enrollment and Missouri credential source fixtures required');
  const eligibilityFields=o=>({
    ...(o.kind==='enrollment'?{'Enrollment state':o.state,'CMS extract date':o.extractDate}:{'Credential directory scope':o.scope,'Directory observation date':o.observedOn}),
    ...Object.fromEntries((o.kind==='enrollment'?['NPI','ENRLMT_ID','PECOS_ASCT_CNTL_ID','ORG_NAME','MULTIPLE_NPI_FLAG']:[o.identifierField,'service_classification','service_name','service_street_1','service_city','service_state','service_postal_code','service_county']).map(k=>[k,o.values[k]===undefined?'Not retained':o.values[k]===''?'Not reported':o.values[k]]))
  });
  await openNationalIntelligence();
  const enrollmentReceipt=await inspectFunding(nationalBillingSelector,'official-enrollment',heldEnrollment,'official-eligibility-source-row',eligibilityFields(heldEnrollment.eligibilityObservation));
  assert.match(enrollmentReceipt.text,/not a state operating license/);
  results.push({kind:'retained-official-enrollment-national-held-original-values',passed:true});
  const moState=new URL(base);moState.search=new URLSearchParams({state:'MO'});
  await send('Page.navigate',{url:moState.href});await dismissOpeningSplash();
  const moStateSelector='[data-testid="national-reconciliation"][data-reconciliation-state="MO"][data-reconciliation-county=""][data-reconciliation-route=""]';
  const credentialStateReceipt=await inspectFunding(moStateSelector,'official-credential',heldCredential,'official-eligibility-source-row',eligibilityFields(heldCredential.eligibilityObservation));
  assert.match(credentialStateReceipt.text,/active status and expiration are not reported/);
  results.push({kind:'retained-official-credential-state-held-original-values',passed:true});
  const jasperUrl=new URL(base);jasperUrl.search=new URLSearchParams({state:'MO',county:'Jasper County'});
  await send('Page.navigate',{url:jasperUrl.href});await dismissOpeningSplash();
  const jasperSelector='[data-testid="national-reconciliation"][data-reconciliation-county="29097"]';
  await openUntil('.county-reference-sources details.cv-note','document.querySelector('+JSON.stringify(jasperSelector)+')','independent credential county evidence');
  const credentialCountyReceipt=await inspectFunding(jasperSelector,'official-credential',heldCredential,'official-eligibility-source-row',eligibilityFields(heldCredential.eligibilityObservation));
  assert.match(credentialCountyReceipt.text,/Source geography only/);
  assert.match(credentialCountyReceipt.text,/not a provider service area/);
  results.push({kind:'retained-official-credential-county-held-original-values',county:'29097',passed:true});
  const credentialRoute=linkedCredential.routes.find(t=>t.state==='MO'),credentialUrl=new URL(base);
  credentialUrl.searchParams.set('profile',credentialRoute.state+'/'+credentialRoute.route);credentialUrl.hash='sources';
  await send('Page.navigate',{url:credentialUrl.href});await dismissOpeningSplash();
  const credentialProviderSelector='[data-testid="national-reconciliation"][data-reconciliation-route='+JSON.stringify(credentialRoute.route)+']';
  const credentialProviderReceipt=await inspectFunding(credentialProviderSelector,'official-credential',linkedCredential,'official-eligibility-source-row',eligibilityFields(linkedCredential.eligibilityObservation));
  assert.match(credentialProviderReceipt.text,/does not establish present operating authority/);
  results.push({kind:'retained-official-credential-provider-original-values',profile:credentialRoute.state+'/'+credentialRoute.route,passed:true});

  const geographyDelivery=await ev(`fetch('/data/providers/reviewed-geography-delivery-national.json',{cache:'no-store'}).then(async response=>({status:response.status,contentType:response.headers.get('content-type'),payload:await response.json()}))`);
  assert.equal(geographyDelivery.status,200,'Reviewed geography delivery must be served successfully');
  assert.match(geographyDelivery.contentType,/application\/json/,'Reviewed geography delivery must be JSON');
  const geographyRows=geographyDelivery.payload.rows;
  assert.equal(geographyRows.length,26,'All reviewed geography records must be delivered');
  assert.equal(new Set(geographyRows.map(row=>row.route)).size,geographyRows.length,'Reviewed geography provider routes must be unique');
  const geographySourceIds=geographyRows.map(row=>row.fields.find(field=>field.field==='sourceId')?.value);
  assert.equal(new Set(geographySourceIds).size,geographyRows.length,'Reviewed geography source identities must be unique');
  for(const width of [390,1440]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:950,deviceScaleFactor:1,mobile:width<700});
    for(const candidate of geographyRows){
      const profile=candidate.route;
      const sourceId=candidate.fields.find(field=>field.field==='sourceId')?.value;
      assert.equal(sourceId,profile,'Each geography record must use its exact provider route');
      const packagedFields=new Map(candidate.fields.map(field=>[field.field,field.value]));
      assert.equal(packagedFields.get('exceptionClosed'),false,'Geography exceptions remain open');
      assert.equal(packagedFields.get('countyAssignmentChanged'),false,'Candidate evidence must not assign a county');
      assert.equal(packagedFields.get('productionVerified'),false,'Local candidates are not production-verified');
      const url=new URL(base);url.searchParams.set('profile',profile);url.hash='sources';
      await send('Page.navigate',{url:url.href});
      await dismissOpeningSplash();
      await wait('document.querySelector(\'[aria-label="Provider source observations"]\')','geography source panel');
      await ev('navigator.serviceWorker?.ready?.then(()=>true)??Promise.resolve(true)');
      const nativeSelector=await selectNativeEvidenceGroup('reviewed-provider-geography','reviewed geography');
      const originals=await nativeReceipts(nativeSelector);
      assert.ok(originals.length&&originals.every(r=>r.sourceRecordId&&r.observationId&&r.revisionId&&!r.overflow),'Public original geography records must be identifiable and fit the viewport');
      originalGroupReceipts.set(profile+'/'+width,originals);
      const rendered=await ev(`(()=>{const row=document.querySelector('[data-field-group="reviewed-provider-geography"]');const fields=[...row.querySelectorAll('[data-source-field]')].map(field=>({field:field.dataset.sourceField,path:field.querySelector('dt').innerText,value:field.querySelector('dd').innerText}));return {text:row.innerText,fields,overflow:row.scrollWidth>row.clientWidth+2||document.documentElement.scrollWidth>innerWidth+2};})()`);
      assert.deepEqual(rendered.fields,candidate.fields.map(field=>({field:field.field,path:field.path,value:String(field.value)})),'Rendered geography fields must exactly match the compiled evidence');
      assert(rendered.fields.some(field=>field.field==='sourceId'&&field.value===sourceId),'Rendered geography source ID must match its exact record');
      for(const requiredField of ['exceptionClosed','countyAssignmentChanged','productionVerified'])assert(rendered.fields.some(field=>field.field===requiredField),'Missing geography status field '+requiredField);
      assert(rendered.text.includes('Not an assigned provider county'),'Candidate limitation is missing');
      if(sourceId===geography.profile)for(const term of geography.terms)assert(rendered.text.includes(term),'Geography original missing '+term);
      assert(!rendered.overflow,'Geography context overflow');
      await wait('document.querySelector(\'[data-geography-review="candidate"]\')','shared candidate preparation');
      const receipt=await sourceReceipt();
      assert(receipt.items.length>0&&receipt.items.every(row=>row.id&&row.sourceRecordId&&row.observationId&&row.revisionId),'Geography source context requires observation and revision identities');
      assert(!receipt.overflow,'Geography source context overflow');
      publicContextReceipts.set(profile+'/'+width,receipt);
      procurementReceipts.set(profile+'/'+width,await ev(`(()=>{const row=document.querySelector('[data-field-group="reviewed-provider-geography"]');return {sourceRecordId:row.dataset.sourceRecordId,observationId:row.dataset.observationId,revisionId:row.dataset.revisionId,fields:[...row.querySelectorAll('[data-source-field]')].map(field=>({field:field.dataset.sourceField,path:field.querySelector('dt').innerText,value:field.querySelector('dd').innerText}))};})()`));
      results.push({kind:'public-geography-original-context',profile,width,passed:true});
      url.hash='discovery';await send('Page.navigate',{url:url.href});await dismissOpeningSplash();
      await verifyDiscovery({profile},width,'public-discovery-geography');
    }
  }
  await send('Page.addScriptToEvaluateOnNewDocument',{source:memberPreview(base,entries)});
  for (const width of [390, 1440]) for (const item of [...cases,geography]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 950, deviceScaleFactor: 1, mobile: width < 700 });
    await send('Page.navigate', { url: base });
    await dismissOpeningSplash();
    await wait('Boolean(document.querySelector("main"))', 'workspace');
    await wait(`([...document.querySelectorAll('button')].some(b=>(b.getAttribute('aria-label')||b.innerText).trim()==='Agencies' && b.getBoundingClientRect().height>0))`, 'visible Agencies navigation');
    await ev(`([...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||b.innerText).trim()==='Agencies' && b.getBoundingClientRect().height>0)).click()`);
    await wait(`([...document.querySelectorAll('.agency-lead-cards-grid > div')].some(e=>e.innerText.includes(${JSON.stringify(item.name)})))`, 'saved fixture');
    await ev(`([...document.querySelectorAll('.agency-lead-cards-grid > div')].find(e=>e.innerText.includes(${JSON.stringify(item.name)}))).click()`);
    await wait('Boolean(document.querySelector(".profile-redesign .acp-header"))', 'saved profile');
    if(item!==geography){
    const overview=await overviewReceipt();
    const expectedOverview=overviewReceipts.get(item.profile+'/'+width);
    assert.ok(expectedOverview,'Public overview preparation receipt missing');
    assert.deepEqual(overview.observations,expectedOverview.observations,'Saved and public overview must use the same exact source observations and revisions');
    assert.equal(overview.link,expectedOverview.link);
    assert(!overview.overflow,'Saved overview account preparation overflow');
    results.push({kind:'saved-overview-preparation',profile:item.profile,width,observations:overview.observations.length,passed:true});
    await ev(`([...document.querySelectorAll('.acp-nav button')].find(e=>e.innerText.includes('Purchasing'))).click()`);
    await wait(`document.querySelector('[aria-label="Documented procurement"]')?.innerText.includes(${JSON.stringify(item.terms[0])})`, 'saved procurement');
    for (const dark of [false, true]) {
      await ev(`document.documentElement.classList.toggle('dark', ${dark})`);
      const data = await ev(`(() => {const panel=document.querySelector('[aria-label="Documented procurement"]');return {text:panel.innerText,overflow:panel.scrollWidth>panel.clientWidth+2};})()`);
      for (const term of item.terms) assert(data.text.includes(term), 'Saved profile missing ' + term);
      assert(!data.overflow, 'Saved procurement overflow');
      results.push({ kind: 'isolated-saved-fixture', profile: item.profile, width, dark, passed: true });
    }
    const functionalSaved=await functionalReceipts('saved','purchasing','procurement');
    assert.deepEqual(functionalSaved.map(({overflow,...r})=>r),functionalPublicReceipts.get(item.profile+'/'+width).map(({overflow,...r})=>r),'Saved purchasing must deliver the exact public equipment procurement observations');
    results.push({kind:'saved-functional-source-parity',profile:item.profile,width,group:'procurement',passed:true});
    }
    // Exercise the actual saved Sources panel, not just the shared preparation
    // summary or Discovery. Compare all original fields to the public receipt.
    await wait('document.querySelector(\'[data-testid="tab-profile-evidence"]\')','saved Sources tab');
    await ev(`document.querySelector('[data-testid="tab-profile-evidence"]').click()`);
    const nativeGroup=item===geography?'reviewed-provider-geography':'procurement';
    const savedNativeSelector=await selectNativeEvidenceGroup(nativeGroup,'saved '+nativeGroup);
    const savedNative=await nativeReceipts(savedNativeSelector);
    const expectedNative=originalGroupReceipts.get(item.profile+'/'+width);
    assert.ok(expectedNative?.length,'Public native record receipts missing');
    assert.deepEqual(savedNative.map(({overflow,...r})=>r),expectedNative.map(({overflow,...r})=>r),'Saved Sources must preserve every displayed original public row, field, record, observation and revision');
    assert.ok(savedNative.every(r=>!r.overflow),'Saved native source values overflow');
    results.push({kind:'saved-original-source-values',profile:item.profile,width,group:nativeGroup,sourceRows:savedNative.length,sourceFields:savedNative.reduce((n,r)=>n+r.fields.length,0),parityVerified:true,passed:true});
    await ev(`([...document.querySelectorAll('.acp-nav button')].find(e=>e.innerText.includes('Visit plan'))).click()`);
    await wait('document.querySelector(\'[data-testid="provider-precall-planner"]\')', 'saved preparation');
    const savedPanel='[data-testid="provider-precall-planner"] [aria-label="Provider source context"]';
    const expected=publicContextReceipts.get(item.profile+'/'+width);
    assert(expected?.items.length,'Public comparison receipt is missing');
    await wait(`document.querySelector(${JSON.stringify(savedPanel)})`, 'saved source context');
    await ev(`([...document.querySelectorAll('[data-testid="provider-precall-planner"] details')].find(row=>row.querySelector('summary')?.innerText==='Published provider context')).open=true`);
    // A mounted panel is not a completed asynchronous query. Wait for the actual
    // canonical context link or an explicit load error, then compare every value.
    await wait(`(() => {const p=document.querySelector(${JSON.stringify(savedPanel)});return p&&(p.querySelector('a[href$="#sources"]')||p.querySelector('[role="alert"]'));})()`, 'saved source context settled '+item.profile);
    const receipt=await sourceReceipt(savedPanel);
    assert(receipt.items.length>0,'Saved provider source context failed or has no observations: '+await ev(`document.querySelector(${JSON.stringify(savedPanel)}).innerText.slice(0,1200)`));
    assert.deepEqual(receipt.items,expected.items,'Public profile and saved preparation must use the same observations, values, source dates and revisions');
    assert.equal(receipt.detailLink,expected.detailLink,'Saved preparation must link to the same canonical provider');
    assert(!receipt.overflow,'Saved source context overflow');
    results.push({kind:'saved-source-context',profile:item.profile,width,observations:receipt.items.length,parityVerified:true,passed:true});
    const tpsPanel='[data-testid="tps-source-context"] [aria-label="Provider source context"]';
    await wait('document.querySelector(\'[data-testid="tps-source-context"] > details\')','TPS working plan');
    await ev('document.querySelector(\'[data-testid="tps-source-context"] > details\').open=true');
    await wait(`(()=>{const p=document.querySelector(${JSON.stringify(tpsPanel)});return p&&(p.querySelector('a[href$="#sources"]')||p.querySelector('[role="alert"]'));})()`,'TPS shared evidence settled');
    const tps=await sourceReceipt(tpsPanel);
    assert.deepEqual(tps.items,expected.items,'TPS must preserve exactly the original provider evidence and revision');
    assert.equal(tps.detailLink,expected.detailLink,'TPS must link to the same canonical provider');
    assert(!tps.overflow,'TPS source context overflow');
    results.push({kind:'saved-tps-source-context',profile:item.profile,width,observations:tps.items.length,parityVerified:true,passed:true});
    if(item.id==='19182'){
      const select='[data-testid="tps-working-plan"] select';
      const panel='[data-testid="tps-equipment-research"]';
      await wait(`document.querySelector('${select}')?.options.length===5`,'Brevard product choices');
      for(const [family,model,date,other] of [
        ['monitor','LIFEPAK 15','2022-04-18','FY2018–19'],
        ['cpr','LUCAS','FY2018–19','2022-04-18'],
      ]){
        await ev(`(()=>{const s=document.querySelector('${select}');s.value='${family}';s.dispatchEvent(new Event('change',{bubbles:true}))})()`);
        await wait(`document.querySelector('${panel}')?.textContent.includes('${model}')`,family+' equipment record');
        await ev(`document.querySelector('${panel}').open=true`);
        const evidence=await ev(`(()=>{const p=document.querySelector('${panel}');return {
          visible:p.clientWidth>0 && p.scrollWidth<=p.clientWidth+2,
          records:[...p.querySelectorAll('article')].filter(a=>a.querySelector('button')).map(a=>a.innerText)
        }})()`);
        assert.ok(evidence.visible, family+' evidence must fit at '+width);
        const record=evidence.records.find(text=>text.includes(model)&&text.includes(date));
        assert.ok(record, family+' must retain equipment and source date together');
        assert.ok(!evidence.records.some(text=>text.includes(other)), 'Previous product evidence leaked');
        if(family==='cpr'){
          assert.match(record,/Proposed purchase/);
          assert.match(record,/\b53\b/);
        } else assert.match(record,/Documented historically/);
        results.push({kind:'saved-tps-product-evidence',profile:item.profile,width,family,model,date,passed:true});
      }
    }
    await ev(`([...document.querySelectorAll('.acp-nav button')].find(e=>e.innerText.includes('Discovery'))).click()`);
    await verifyDiscovery(item,width,'saved-discovery-source-context');
  }
  assert.equal(await ev('Boolean(window.__atlasAttemptedWrite || sessionStorage.getItem("atlas-preview-write"))'),false,'No saved-account writes');
  assert.equal(blockedWrites, 0, 'UI must not attempt background writes');
  const report = { results, blockedExternal, blockedWrites, screenshots: output };
  await writeFile(path.join(output, 'render-checks.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
} finally {
  socket?.close();
  const exited = new Promise(resolve => chrome.once('exit', resolve));
  chrome.kill('SIGKILL'); await exited;
  await rm(path.join(home, 'Default'), { recursive: true, force: true, maxRetries: 3 });
}
