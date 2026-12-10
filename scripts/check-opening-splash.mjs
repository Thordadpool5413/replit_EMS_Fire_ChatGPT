import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { videoRange } from '../artifacts/api-server/src/lib/video-range.ts';

process.env.PROFILE_HELPERS_ONLY = '1';
const { createCdpClient, evaluate, waitFor, reservePort, waitForJson } =
  await import('./check-profile-overflow.mjs');
const root = fileURLToPath(new URL('../', import.meta.url));
const app = path.join(root, 'artifacts/ems-territory-intelligence');
const require = createRequire(path.join(app, 'package.json'));
const { build } = await import(require.resolve('vite'));
const output = path.join(root, 'generated-artifacts/opening-splash-regressions');
const temp = await mkdtemp(path.join(os.tmpdir(), 'intro-regression-'));
const base = '/intro-regression/';
const mobileAsset = `${base}api/branding/opening-splash-mobile-v1.mp4`;
// Read the supplied portrait clip locally, never App Storage or a deployed URL.
const media = process.env.INTRO_TEST_MEDIA ?? path.join(root,
  'attached_assets/create_a_splash_screen_91f300d1_1080p_1795984707417.mp4');
const results = [];
const requests = [];
const sockets = new Set();
let chrome, cdp, server;
try {
  const mediaSize = (await stat(media)).size; // Missing fixture is a failure, not a skipped playback test.
  await mkdir(output, { recursive: true });
  await build({
    configFile: false, root: path.join(app, 'test-fixtures/opening-splash'), base,
    esbuild: { jsx: 'automatic' },
    build: { outDir: path.join(temp, 'dist'), emptyOutDir: true },
    logLevel: 'warn',
  });
  server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      requests.push(url.pathname);
      if (url.pathname === mobileAsset) {
        // Deliberately leave non-playback requests pending, including headers.
        if (!req.headers.referer?.includes('media=real')) return;
        const range = req.headers.range ? videoRange(req.headers.range, mediaSize) : undefined;
        if (range === null) { res.writeHead(416); res.end(); return; }
        res.writeHead(range ? 206 : 200, {
          'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes',
          'Content-Length': range ? range.end - range.start + 1 : mediaSize,
          ...(range ? { 'Content-Range': `bytes ${range.start}-${range.end}/${mediaSize}` } : {}),
        });
        const stream = createReadStream(media, range || {});
        res.on('close', () => stream.destroy());
        stream.on('error', () => res.destroy());
        stream.pipe(res);
        return;
      }
      if (!url.pathname.startsWith(base)) { res.writeHead(404).end(); return; }
      const relative = url.pathname.slice(base.length) || 'index.html';
      if (relative !== 'index.html' && !/^assets\/[\w.-]+\.(js|css)$/.test(relative)) {
        res.writeHead(404).end(); return;
      }
      const bytes = await readFile(path.join(temp, 'dist', relative));
      res.writeHead(200, {
        'Content-Type': relative.endsWith('.js') ? 'text/javascript' :
          relative.endsWith('.css') ? 'text/css' : 'text/html',
        'Content-Security-Policy': "default-src 'self'; connect-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; frame-src 'none'",
      });
      res.end(bytes);
    } catch { res.writeHead(500).end(); }
  });
  server.on('connection', socket => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const port = await reservePort();
  chrome = spawn(process.env.CHROMIUM_PATH ?? 'chromium', [
    '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--no-proxy-server',
    '--autoplay-policy=no-user-gesture-required', '--disable-background-networking',
    `--remote-debugging-port=${port}`, `--user-data-dir=${path.join(temp, 'profile')}`, 'about:blank',
  ], { stdio: 'ignore', env: { ...process.env, HOME: temp, XDG_CONFIG_HOME: temp, XDG_CACHE_HOME: temp } });
  await waitForJson(`http://127.0.0.1:${port}/json/version`);
  const pages = await fetch(`http://127.0.0.1:${port}/json/list`).then(r => r.json());
  cdp = createCdpClient(pages.find(p => p.type === 'page' && p.url === 'about:blank').webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await cdp.send('Emulation.setUserAgentOverride', {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    platform: 'iPhone',
  });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const ev = expression => evaluate(cdp, expression);
  const present = `Boolean(document.querySelector('.opening-splash'))`;
  const ready = `window.introTest?.ready === true`;
  const elapsed = () => ev('performance.now()');
  const viewport = async (landscape = false) => {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: landscape ? 844 : 390, height: landscape ? 390 : 844,
      screenWidth: landscape ? 844 : 390, screenHeight: landscape ? 390 : 844,
      deviceScaleFactor: 3, mobile: true,
      screenOrientation: { type: landscape ? 'landscapePrimary' : 'portraitPrimary', angle: landscape ? 90 : 0 },
    });
  };
  const navigate = async (media = 'pending', fresh = true) => {
    await cdp.send('Page.navigate', { url: `${origin}${base}?media=${media}${fresh ? '&fresh=1' : ''}` });
    await waitFor(cdp, ready, 'isolated component mount', 5000);
  };
  const dismissed = async (seen = true) => {
    await waitFor(cdp, `!${present}`, 'intro dismissal', 17000);
    assert.deepEqual(await ev(`({
      visible: document.querySelector('main').checkVisibility(),
      body: document.body.style.overflow, root: document.documentElement.style.overflow,
      seen: sessionStorage.getItem(introTest.splashSessionKey) === 'seen'
    })`), { visible: true, body: 'auto', root: 'clip', seen });
  };
  const geometry = async name => {
    const state = await ev(`(() => {
      const splash = document.querySelector('.opening-splash');
      const video = splash.querySelector('video'), button = splash.querySelector('button');
      const r = button.getBoundingClientRect(), s = splash.getBoundingClientRect();
      return {variant:splash.dataset.variant, src:new URL(video.src).pathname,
        muted:video.muted, autoplay:video.autoplay, inline:video.playsInline,
        fit:getComputedStyle(video).objectFit, hidden:!document.querySelector('main').checkVisibility(),
        fits:s.width===innerWidth && Math.abs(s.height-innerHeight)<=1,
        skip:r.left>=0 && r.top>=0 && r.right<=innerWidth && r.bottom<=innerHeight && r.height>=44,
        focused:document.activeElement===button, caption:getComputedStyle(splash.querySelector('p')).display};
    })()`);
    assert.deepEqual(state, { variant: 'mobile', src: mobileAsset, muted: true, autoplay: true,
      inline: true, fit: 'contain', hidden: true, fits: true, skip: true, focused: true, caption: 'none' });
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(path.join(output, `${name}.png`), Buffer.from(shot.result.data, 'base64'));
  };
  const pass = (mode, test) => { results.push({ mode, test, passed: true }); console.log(`PASS ${mode}: ${test}`); };
  let scriptId;
  for (const mode of ['browser', 'standalone']) {
    // Chromium cannot become iOS Safari or an installed iOS PWA. Model the exposed
    // mode signals explicitly while leaving all other media queries native.
    if (scriptId) await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: scriptId });
    const script = await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
      const standalone = ${mode === 'standalone'};
      Object.defineProperty(navigator, 'standalone', {value:standalone});
      const original = window.matchMedia.bind(window);
      window.matchMedia = query => {
        if (query !== '(display-mode: standalone)' && query !== '(display-mode: browser)') return original(query);
        return {media:query, matches:query.includes('standalone') ? standalone : !standalone,
          onchange:null, addEventListener(){}, removeEventListener(){}, addListener(){}, removeListener(){}};
      };
    })();` });
    scriptId = script.result.identifier;
    await viewport();
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await navigate();
    assert.deepEqual(await ev(`({pwa:navigator.standalone, query:matchMedia('(display-mode: standalone)').matches, coarse:matchMedia('(pointer: coarse)').matches, short:Math.min(screen.width,screen.height)})`),
      { pwa: mode === 'standalone', query: mode === 'standalone', coarse: true, short: 390 });
    await geometry(`${mode}-portrait`);
    await ev(`void(window.initialVideo=document.querySelector('video'))`);
    await viewport(true);
    await geometry(`${mode}-landscape`);
    assert.equal(await ev(`initialVideo===document.querySelector('video') && introTest.events.filter(e=>e==='play').length===1`), true);
    await viewport();
    await geometry(`${mode}-rotated-back`);
    const skip = await ev(`(() => {const r=document.querySelector('.opening-splash__skip').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [skip] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await dismissed();
    pass(mode, 'portrait → landscape → portrait preserves mobile video; touch Skip restores workspace');
    await navigate('pending', false);
    await dismissed();
    assert.deepEqual(await ev('introTest.events'), []);
    await ev('void(introTest.ready=false)');
    await cdp.send('Page.reload');
    await waitFor(cdp, ready, 'same-tab reload');
    await dismissed();
    assert.deepEqual(await ev('introTest.events'), []);
    pass(mode, 'same-tab return and reload do not replay');

    await navigate('blocked');
    await dismissed();
    assert.equal(await ev('introTest.events.includes("play")'), true);
    assert.ok(await elapsed() < 4000, 'Autoplay rejection should dismiss before startup timeout');
    pass(mode, 'blocked autoplay fails open immediately');

    const before = requests.length;
    await navigate();
    assert.equal(await ev(present), true);
    await waitFor(cdp, `!${present}`, 'five-second stalled request escape', 7000);
    assert.ok(await elapsed() >= 4900 && await elapsed() < 7000, 'Startup deadline changed');
    assert.ok(requests.slice(before).includes(mobileAsset), 'Must actually request the stalled mobile asset');
    await dismissed();
    pass(mode, 'stalled HTTP video request releases intro at five seconds');

    await navigate();
    await ev(`document.querySelector('video').dispatchEvent(new Event('playing'))`);
    await new Promise(resolve => setTimeout(resolve, 5200));
    assert.equal(await ev(present), true, 'Playing must cancel startup deadline');
    await dismissed();
    assert.ok(await elapsed() >= 14900 && await elapsed() < 17000, 'Hard deadline changed');
    pass(mode, 'stall after playing escapes at fifteen seconds, not five');

    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const reducedBefore = requests.length;
    await navigate();
    await dismissed(false);
    assert.deepEqual(await ev('introTest.events'), []);
    assert.ok(!requests.slice(reducedBefore).includes(mobileAsset), 'Reduced motion must not request video');
    pass(mode, 'initial reduced motion bypasses video entirely');
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await navigate();
    assert.equal(await ev(present), true);
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await dismissed();
    pass(mode, 'enabling reduced motion during intro dismisses it');
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });

    await navigate('real');
    await waitFor(cdp, `introTest.events.includes('playing') && document.querySelector('video')?.videoHeight > 0`,
      'supplied portrait clip decoded and playing', 5000);
    assert.equal(await ev(`document.querySelector('video').videoHeight > document.querySelector('video').videoWidth`), true);
    await geometry(`${mode}-supplied-clip`);
    await dismissed();
    assert.equal(await ev(`introTest.events.includes('ended') && !introTest.events.includes('error')`), true,
      'Real clip must finish naturally, not leave through fallback');
    pass(mode, 'supplied portrait MP4 decodes, plays inline, and naturally ends');
  }
  assert.ok(requests.every(p => p.startsWith(base) || p === '/favicon.ico'),
    `Unexpected request outside isolated fixture: ${requests.join(', ')}`);
  await writeFile(path.join(output, 'results.json'), JSON.stringify({
    browser: 'Chromium with iPhone UA, touch and viewport emulation; standalone signals simulated',
    realSafari: false, installedPwa: false, customerDataAccess: false, results,
  }, null, 2));
  console.log(`PASS ${results.length} isolated checks. NOT real Safari or installed-PWA certification.`);
} finally {
  cdp?.close();
  if (chrome && chrome.exitCode === null) {
    const exited = once(chrome, 'exit');
    chrome.kill('SIGTERM');
    await exited;
  }
  for (const socket of sockets) socket.destroy();
  if (server?.listening) await new Promise(resolve => server.close(resolve));
  await rm(temp, { recursive: true, force: true });
}
