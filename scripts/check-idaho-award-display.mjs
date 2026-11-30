/** Read-only public/saved profile regression. Anonymous, loopback preview only. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

process.env.PROFILE_HELPERS_ONLY = '1';
const { createCdpClient, evaluate, waitFor, reservePort, waitForJson } = await import('./check-profile-overflow.mjs');
const output = 'generated-artifacts/idaho-ems-awards';
await mkdir(output, { recursive: true });
const directory = await mkdtemp(path.join(os.tmpdir(), 'idaho-award-display-'));
const port = await reservePort();
const browser = spawn('chromium', ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage',
  '--remote-debugging-port=' + port, '--user-data-dir=' + directory, 'about:blank'], { stdio: 'ignore' });
let cdp;
const results = [];
const awardVisible = "document.body.innerText.includes('Idaho EMSAVE · AED (4)') && document.body.innerText.includes('equipment-2')";
try {
  await waitForJson('http://127.0.0.1:' + port + '/json/version');
  const pages = await fetch('http://127.0.0.1:' + port + '/json/list').then(r => r.json());
  cdp = createCdpClient(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Network.enable');
  await cdp.send('Network.setBlockedURLs', { urls: ['*replit.app*', '*firestore.googleapis.com*'] });
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: "try { sessionStorage.setItem('territory-opening-splash-v1','seen'); } catch {}",
  });
  for (const [width, height] of [[1366, 900], [390, 844]]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });
    await cdp.send('Page.navigate', { url: 'http://127.0.0.1:80/?profile=ID/registry/usfa:ID:31201#equipment' });
    await waitFor(cdp, awardVisible, 'public award detail', 90_000);
    assert.ok(await evaluate(cdp, 'document.documentElement.scrollWidth <= innerWidth + 2'));
    assert.ok(await evaluate(cdp, "document.body.innerText.includes('Award authorization only')"));
    await evaluate(cdp, "Array.from(document.querySelectorAll('h3')).find(e=>e.textContent.includes('Idaho EMSAVE')).scrollIntoView({block:'center'})");
    let shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(`${output}/public-award-${width}.png`, Buffer.from(shot.result.data, 'base64'));
    await cdp.send('Page.navigate', { url: 'http://127.0.0.1:80/?state=ID&county=Cassia%20County' });
    const savedButton = `Array.from(document.querySelectorAll('.dd-cards li')).find(e=>e.innerText.includes('City of Burley Fire Department')) && Array.from(Array.from(document.querySelectorAll('.dd-cards li')).find(e=>e.innerText.includes('City of Burley Fire Department')).querySelectorAll('button')).find(b=>b.textContent.trim()==='Open saved profile')`;
    await waitFor(cdp, `Boolean(${savedButton})`, 'Burley saved profile link', 120_000);
    await evaluate(cdp, `(${savedButton}).click()`);
    await waitFor(cdp, "Boolean(document.querySelector('.provider-profile-overlay [data-testid=\"profile-sticky-header\"]'))", 'saved profile', 60_000);
    await evaluate(cdp, `document.querySelector('[data-testid="tab-profile-equipment"]').click()`);
    await waitFor(cdp, awardVisible, 'saved award detail', 60_000);
    assert.ok(await evaluate(cdp, 'document.documentElement.scrollWidth <= innerWidth + 2'));
    assert.ok(await evaluate(cdp, "!document.body.innerText.includes('Device storage is full')"));
    await evaluate(cdp, "Array.from(document.querySelectorAll('.provider-profile-overlay h3')).find(e=>e.textContent.includes('Idaho EMSAVE')).scrollIntoView({block:'center'})");
    shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(`${output}/saved-award-${width}.png`, Buffer.from(shot.result.data, 'base64'));
    results.push({ width, height, publicAward: true, savedAward: true, countySavedNavigation: true, horizontalOverflow: false });
  }
  const report = { environment: 'development', productionBlocked: true, writes: 0, results };
  await writeFile(`${output}/display-verification.json`, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
} catch (error) {
  console.error(error);
  if (cdp) console.error(await evaluate(cdp,
    'JSON.stringify({url:location.href, headings:Array.from(document.querySelectorAll("h1,h2,h3")).map(e=>e.textContent)})').catch(() => 'Page unavailable'));
  process.exitCode = 1;
} finally {
  cdp?.close();
  const exited = once(browser, 'exit'); browser.kill('SIGTERM'); await exited;
  await rm(directory, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 });
}
