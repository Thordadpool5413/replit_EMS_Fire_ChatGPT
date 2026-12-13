/** Read-only UI verification of real, development-saved source identities. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile, realpath } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';

process.env.PROFILE_HELPERS_ONLY = '1';
const { createCdpClient, evaluate, waitFor, reservePort, waitForJson } = await import('../check-profile-overflow.mjs');
const base = 'http://127.0.0.1:80/';
assert.ok(process.argv[2], 'Pass an output directory under generated-artifacts/.');
const output = path.resolve(process.argv[2]);
await mkdir(output, { recursive: true });
assert.ok((await realpath(output)).startsWith((await realpath('generated-artifacts')) + path.sep));
const directory = await mkdtemp(path.join(os.tmpdir(), 'atlas-saved-browsing-'));
const port = await reservePort();
const chrome = spawn('chromium', ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage',
  '--remote-debugging-port=' + port, '--user-data-dir=' + directory, 'about:blank'], { stdio: 'ignore' });
let cdp;
const results = [];
try {
  await waitForJson('http://127.0.0.1:' + port + '/json/version');
  const pages = await fetch('http://127.0.0.1:' + port + '/json/list').then(r => r.json());
  cdp = createCdpClient(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');
  await cdp.send('Network.setBlockedURLs', { urls: ['*replit.app*', '*firestore.googleapis.com*'] });
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: "try { sessionStorage.setItem('territory-opening-splash-v1','seen'); } catch {}",
  });
  for (const [width, height] of [[1366, 900], [390, 844]]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });
    await cdp.send('Page.navigate', { url: base + '?state=FL&county=Brevard%20County' });
    await waitFor(cdp, "document.body?.innerText?.includes('Brevard')", 'county view', 90_000);
    await waitFor(cdp, "Array.from(document.querySelectorAll('button')).some(b=>b.innerText.trim()==='Open saved profile')", 'saved profile link in county results', 180_000);
    const count = await evaluate(cdp, "document.querySelectorAll('button').length");
    const bodyFits = await evaluate(cdp, 'document.documentElement.scrollWidth <= innerWidth + 2');
    assert.ok(bodyFits, 'County document overflows the viewport.');
    assert.ok(await evaluate(cdp, "!document.body.innerText.includes('Device storage is full')"), 'Public directory refresh exhausted recovery storage.');
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(path.join(output, `county-${width}.png`), Buffer.from(shot.result.data, 'base64'));
    // Open an actual saved account. This button is navigation only, not a form.
    await evaluate(cdp, "Array.from(document.querySelectorAll('button')).find(b=>b.innerText.trim()==='Open saved profile').click()");
    await waitFor(cdp, "Boolean(document.querySelector('.provider-profile-overlay [data-testid=\"profile-sticky-header\"]'))", 'saved profile opening', 60_000);
    assert.ok(await evaluate(cdp, 'document.documentElement.scrollWidth <= innerWidth + 2'), 'Saved profile overflows the viewport.');
    const profileShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(path.join(output, `saved-profile-${width}.png`), Buffer.from(profileShot.result.data, 'base64'));
    results.push({ width, height, countySavedLink: true, savedNavigation: true, documentFits: bodyFits, recoveryStorageWarning: false, controls: count });
  }
  const report = { environment: 'development', writes: 0, authenticated: false, results, verifiedAt: new Date().toISOString() };
  await writeFile(path.join(output, 'browser-verification.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
} catch (error) {
  console.error(error);
  if (cdp) {
    console.error(await evaluate(cdp, 'JSON.stringify({url:location.href,headings:Array.from(document.querySelectorAll("h1,h2")).map(e=>e.textContent)})').catch(() => 'Browser unavailable'));
  }
  process.exitCode = 1;
} finally {
  if (cdp) cdp.close();
  const exited = once(chrome, 'exit');
  chrome.kill('SIGTERM');
  await exited;
  await rm(directory, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 });
}
