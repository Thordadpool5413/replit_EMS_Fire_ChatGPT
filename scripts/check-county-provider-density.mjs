// Local, read-only layout check. No saved records or source decisions are changed.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const home = await mkdtemp(path.join(os.tmpdir(), 'provider-density-'));
const chrome = spawn('chromium', ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage',
  '--remote-debugging-port=0', `--user-data-dir=${home}`, 'about:blank'],
{ env: { ...process.env, HOME: home, XDG_CONFIG_HOME: home, XDG_CACHE_HOME: home }, stdio: 'ignore' });
const pause = ms => new Promise(r => setTimeout(r, ms));
let socket;
try {
  const { readFile } = await import('node:fs/promises');
  let port;
  for (let i = 0; i < 80; i++) {
    try { port = (await readFile(path.join(home, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break; }
    catch { await pause(150); }
  }
  assert(port, 'Chromium did not start');
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const tab = tabs.find(tab => tab.type === 'page' && tab.url === 'about:blank');
  assert(tab, 'No browser page target');
  socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise(r => socket.addEventListener('open', r, { once: true }));
  const pending = new Map(); let id = 0;
  socket.addEventListener('message', e => {
    const msg = JSON.parse(e.data);
    if (pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const n = ++id;
    const timeout = setTimeout(() => { pending.delete(n); reject(Error(`${method} timed out`)); }, 30000);
    pending.set(n, m => { clearTimeout(timeout); m.error ? reject(Error(JSON.stringify(m.error))) : resolve(m.result); });
    socket.send(JSON.stringify({ id: n, method, params }));
  });
  const evaluate = async expression => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    assert(!r.exceptionDetails, JSON.stringify(r.exceptionDetails)); return r.result.value;
  };
  const results = [];
  await send('Page.enable');
  await send('Runtime.enable');
  for (const width of [1440, 390]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 950, deviceScaleFactor: 1, mobile: width < 700 });
    await send('Page.navigate', { url: `${process.env.COUNTY_TEST_URL || 'http://127.0.0.1:80/'}?state=FL&county=Brevard%20County` });
    let ready = false;
    for (let i = 0; i < 180; i++) {
      ready = await evaluate(`document.querySelectorAll('.county-provider-cards .db-lead').length > 0 &&
        !document.querySelector('.county-provider-cards')?.innerText.includes('Loading department records')`);
      if (ready) break;
      await pause(500);
    }
    assert(ready, 'County provider cards did not load: ' + await evaluate('location.href + " " + document.body.innerText.slice(-600)'));
    await evaluate('document.fonts.ready');
    for (const dark of [false, true]) {
      const measure = await evaluate(`(() => {
        document.documentElement.classList.toggle('dark', ${dark});
        const list = document.querySelector('.county-provider-cards');
        const cards = [...list.children];
        const heights = () => cards.map(c => c.getBoundingClientRect().height);
        list.classList.remove('county-provider-cards');
        const before = heights();
        list.classList.add('county-provider-cards');
        const after = heights();
        const overflow = [...list.querySelectorAll('h3, .db-fact, .db-lead, .db-nameplate, .db-open')]
          .filter(e => e.scrollWidth > e.clientWidth + 2).map(e => e.className);
        return {before, after, overflow, reduction: 1-after.reduce((a,b)=>a+b,0)/before.reduce((a,b)=>a+b,0)};
      })()`);
      assert.equal(measure.overflow.length, 0, `Overflow at ${width}: ${measure.overflow}`);
      assert(measure.reduction >= .28, `Expected about 30% reduction at ${width}; got ${(100*measure.reduction).toFixed(1)}%`);
      results.push({ width, dark, ...measure });
    }
    assert(await evaluate(`(() => {
      const details = document.querySelector('.county-provider-cards .db-card-sources');
      details.open = true;
      const fits = details.scrollWidth <= details.clientWidth + 2 && details.innerText.includes('Sources');
      details.open = false;
      return fits;
    })()`), 'Expanded sources must fit the card');
    await evaluate(`document.documentElement.classList.remove('dark');
      document.querySelector('.county-provider-cards').scrollIntoView({block:'start',behavior:'instant'});
      new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(path.join(home, `cards-${width}.png`), Buffer.from(shot.data, 'base64'));
  }
  console.log(JSON.stringify({ results, screenshots: home }, null, 2));
} finally {
  socket?.close();
  const exited = new Promise(resolve => chrome.once('exit', resolve));
  chrome.kill();
  await exited;
  // Keep screenshots for this local inspection; discard browser profile files.
  await rm(path.join(home, 'Default'), { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
}
