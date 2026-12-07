/** Read-only responsive regression for the new Idaho multi-year grant evidence. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

process.env.PROFILE_HELPERS_ONLY = '1';
const { createCdpClient, evaluate, reservePort, waitForJson } =
  await import('./check-profile-overflow.mjs');

const output = 'generated-artifacts/idaho-ems-awards';
await mkdir(output, { recursive: true });
const viewports = [[1366, 900], [390, 844]];
const providers = [
  {
    key: 'ID/registry/usfa:ID:15311',
    name: 'Garden Valley Fire Protection District',
    amount: '$76,915.00',
    rowId: 'vehicles-FY2026-2',
    county: 'Boise',
  },
  {
    key: 'ID/registry/nppes:1962485946',
    name: 'BANNOCK COUNTY AMBULANCE DISTRICT',
    amount: '$208,333.00',
    rowId: 'vehicles-FY2022-1',
    county: 'Bannock',
  },
];

const results = [];
for (const [width, height] of viewports) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'idaho-multiyear-display-'));
  const port = await reservePort();
  const browser = spawn('chromium', [
    '--headless=new', '--no-sandbox', '--disable-dev-shm-usage',
    '--remote-debugging-port=' + port, '--user-data-dir=' + directory, 'about:blank',
  ], { stdio: 'ignore' });
  let cdp;
  try {
    await waitForJson('http://127.0.0.1:' + port + '/json/version');
    const pages = await fetch('http://127.0.0.1:' + port + '/json/list').then(response => response.json());
    cdp = createCdpClient(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Network.setBlockedURLs', { urls: ['*replit.app*', '*firestore.googleapis.com*'] });
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: "try { sessionStorage.setItem('territory-opening-splash-v1','seen'); } catch {}",
    });
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: 1, mobile: width < 500,
    });

    for (const provider of providers) {
      await cdp.send('Page.navigate', {
        url: `http://127.0.0.1:80/?profile=${provider.key}#equipment`,
      });
      // Avoid repeatedly reading the very large app DOM during its initial render.
      await new Promise(resolve => setTimeout(resolve, 10_000));
      const visible = JSON.parse(await evaluate(cdp, `(() => {
        const text = document.body.innerText;
        return JSON.stringify({
          name: text.includes(${JSON.stringify(provider.name)}),
          amount: text.includes(${JSON.stringify(provider.amount)}),
          rowId: text.includes(${JSON.stringify(provider.rowId)}),
          reportCountyLabel: text.includes('Award report county'),
          sourceCounty: text.includes(${JSON.stringify('Source-listed grant county: ' + provider.county)}),
          noHorizontalOverflow: document.documentElement.scrollWidth <= innerWidth + 2,
        });
      })()`));
      assert.deepEqual(visible, {
        name: true, amount: true, rowId: true, reportCountyLabel: true,
        sourceCounty: true, noHorizontalOverflow: true,
      }, `${provider.name} at ${width}px`);
      await evaluate(cdp, "Array.from(document.querySelectorAll('h3')).find(e=>e.textContent.includes('Idaho EMSAVE')).scrollIntoView({block:'center'})");
      const screenshot = await cdp.send('Page.captureScreenshot', { format: 'png' });
      const suffix = provider.key.includes('nppes:') ? 'ems' : 'fire';
      await writeFile(`${output}/multiyear-${suffix}-${width}.png`, Buffer.from(screenshot.result.data, 'base64'));
      results.push({ width, height, provider: provider.name, ...visible });
    }
  } finally {
    cdp?.close();
    const exited = once(browser, 'exit');
    browser.kill('SIGTERM');
    await exited;
    await rm(directory, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 });
  }
}

const report = { environment: 'development', productionBlocked: true, writes: 0, results };
await writeFile(`${output}/multiyear-display-verification.json`, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report));
