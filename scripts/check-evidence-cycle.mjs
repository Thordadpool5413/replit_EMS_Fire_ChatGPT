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
  await send('Page.enable'); await send('Runtime.enable');
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  const cases = [
    { profile: 'FL/registry/usfa:FL:19182', name: 'Brevard County Fire Rescue',
      terms: ['$397,667.78', 'Authorization', 'brevard-legistar-7981', '2025-05-20'], id: '19182', state: 'FL' },
    { profile: 'IL/registry/usfa:IL:CS931', name: 'Chicago Fire Department',
      terms: ['$10,000,000', 'Contract ceiling', 'ZOLL MEDICAL CORP', '2023-12-20', '2028-12-19'], id: 'CS931', state: 'IL' },
  ];
  // The isolated saved-account fixtures exist only in this temporary browser; no server writes.
  const fixture = JSON.parse(await readFile(new URL('./fixtures/profile-test-accounts.json', import.meta.url)))[0];
  const entries = cases.map(item => {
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
    }
  }
  await send('Page.addScriptToEvaluateOnNewDocument', { source:
    `if(location.origin===${JSON.stringify(new URL(base).origin)})localStorage.setItem("zoll_pulseiq_custom_agencies_v8",${JSON.stringify(JSON.stringify(entries))});` });
  for (const width of [390, 1440]) for (const item of cases) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 950, deviceScaleFactor: 1, mobile: width < 700 });
    await send('Page.navigate', { url: base });
    await wait('Boolean(document.querySelector("main"))', 'workspace');
    await ev(`([...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||b.innerText).trim()==='Agencies' && b.getBoundingClientRect().height>0)).click()`);
    await wait(`([...document.querySelectorAll('.agency-lead-cards-grid > div')].some(e=>e.innerText.includes(${JSON.stringify(item.name)})))`, 'saved fixture');
    await ev(`([...document.querySelectorAll('.agency-lead-cards-grid > div')].find(e=>e.innerText.includes(${JSON.stringify(item.name)}))).click()`);
    await wait('Boolean(document.querySelector(".profile-redesign .acp-header"))', 'saved profile');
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
