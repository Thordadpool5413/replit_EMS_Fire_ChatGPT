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
let blockedExternal = 0, blockedWrites = 0;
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
      if (await ev(`Boolean(${expression})`)) return;
      await ev(`(()=>{const panel=document.querySelector(${JSON.stringify(panelSelector)});const summary=panel?.querySelector('summary');if(summary&&!panel.open)summary.click();})()`);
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
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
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
      url.hash='sources';
      await send('Page.navigate',{url:url.href});
      await dismissOpeningSplash();
      await wait('document.querySelector(\'[aria-label="Provider source observations"]\')', 'public source observations');
      await ev('document.querySelector(\'[aria-label="Provider source observations"]\').open=true');
      await wait('document.querySelector(\'[aria-label="Provider source context"] [data-source-context-item]\')', 'public source context');
      await ev(`(() => {const select=document.querySelector('[aria-label="Provider source observations"] select');select.value='procurement';select.dispatchEvent(new Event('change',{bubbles:true}));})()`);
      await wait('document.querySelector(\'[data-field-group="procurement"]\')', 'original procurement values');
      await ev(`document.querySelectorAll('[data-field-group="procurement"]').forEach(row=>{row.open=true;})`);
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
      url.hash='discovery';
      await send('Page.navigate',{url:url.href});
      await dismissOpeningSplash();
      await verifyDiscovery(item,width,'public-discovery-source-context');
    }
  }
  const geographyDelivery=await ev(`fetch('/data/providers/reviewed-geography-delivery-national.json',{cache:'no-store'}).then(async response=>({status:response.status,contentType:response.headers.get('content-type'),payload:await response.json()}))`);
  assert.equal(geographyDelivery.status,200,'Reviewed geography delivery must be served successfully');
  assert.match(geographyDelivery.contentType,/application\/json/,'Reviewed geography delivery must be JSON');
  const geographyRows=geographyDelivery.payload.rows;
  assert.equal(geographyRows.length,14,'All reviewed geography records must be delivered');
  assert.equal(new Set(geographyRows.map(row=>row.route)).size,14,'Reviewed geography provider routes must be unique');
  const geographySourceIds=geographyRows.map(row=>row.fields.find(field=>field.field==='sourceId')?.value);
  assert.equal(new Set(geographySourceIds).size,14,'Reviewed geography source identities must be unique');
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
      await openUntil('[aria-label="Provider source observations"]','document.querySelector(\'[aria-label="Provider source observations"] select option[value="reviewed-provider-geography"]\')','reviewed geography group');
      await ev(`(()=>{const select=document.querySelector('[aria-label="Provider source observations"] select');select.value='reviewed-provider-geography';select.dispatchEvent(new Event('change',{bubbles:true}));})()`);
      await wait('document.querySelector(\'[data-field-group="reviewed-provider-geography"]\')','reviewed original fields');
      await ev(`document.querySelector('[data-field-group="reviewed-provider-geography"]').open=true`);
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
  await send('Page.addScriptToEvaluateOnNewDocument', { source:
    `if(location.origin===${JSON.stringify(new URL(base).origin)})localStorage.setItem("zoll_pulseiq_custom_agencies_v8",${JSON.stringify(JSON.stringify(entries))});` });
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
    await ev(`([...document.querySelectorAll('.acp-nav button')].find(e=>e.innerText.includes('Purchasing'))).click()`);
    await wait(`document.querySelector('[aria-label="Documented procurement"]')?.innerText.includes(${JSON.stringify(item.terms[0])})`, 'saved procurement');
    for (const dark of [false, true]) {
      await ev(`document.documentElement.classList.toggle('dark', ${dark})`);
      const data = await ev(`(() => {const panel=document.querySelector('[aria-label="Documented procurement"]');return {text:panel.innerText,overflow:panel.scrollWidth>panel.clientWidth+2};})()`);
      for (const term of item.terms) assert(data.text.includes(term), 'Saved profile missing ' + term);
      assert(!data.overflow, 'Saved procurement overflow');
      results.push({ kind: 'isolated-saved-fixture', profile: item.profile, width, dark, passed: true });
    }
    }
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
    await wait('document.querySelector(\'[data-testid="tps-source-context"] details\')','TPS working plan');
    await ev('document.querySelector(\'[data-testid="tps-source-context"] details\').open=true');
    await wait(`(()=>{const p=document.querySelector(${JSON.stringify(tpsPanel)});return p&&(p.querySelector('a[href$="#sources"]')||p.querySelector('[role="alert"]'));})()`,'TPS shared evidence settled');
    const tps=await sourceReceipt(tpsPanel);
    assert.deepEqual(tps.items,expected.items,'TPS must preserve exactly the original provider evidence and revision');
    assert.equal(tps.detailLink,expected.detailLink,'TPS must link to the same canonical provider');
    assert(!tps.overflow,'TPS source context overflow');
    results.push({kind:'saved-tps-source-context',profile:item.profile,width,observations:tps.items.length,parityVerified:true,passed:true});
    await ev(`([...document.querySelectorAll('.acp-nav button')].find(e=>e.innerText.includes('Discovery'))).click()`);
    await verifyDiscovery(item,width,'saved-discovery-source-context');
  }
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
