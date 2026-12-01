import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const workspaceRoot = fileURLToPath(new URL('../', import.meta.url));
const appRoot = path.join(workspaceRoot, 'artifacts/ems-territory-intelligence');
const distRoot = path.join(appRoot, 'dist/public');
const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
  cwd: workspaceRoot,
  encoding: 'utf8',
}).trim();

assert.match(sourceCommit, /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i, 'Git must provide a full source commit SHA');

const build = spawnSync(
  'pnpm',
  ['--filter', '@workspace/ems-territory-intelligence', 'run', 'build'],
  {
    cwd: workspaceRoot,
    env: {
      ...process.env,
      PORT: process.env.PORT || '5000',
      BASE_PATH: process.env.BASE_PATH || '/',
    },
    stdio: 'inherit',
  },
);

if (build.error) throw build.error;
assert.equal(build.status, 0, 'Production build must succeed before checking its source revision');

async function listJavaScriptAssets(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) return listJavaScriptAssets(entryPath);
      return /\.(?:m?js)$/.test(entry.name) ? [entryPath] : [];
    }),
  );
  return nested.flat();
}

const assetsDirectory = path.join(distRoot, 'assets');
const assets = await listJavaScriptAssets(assetsDirectory);
assert.ok(assets.length > 0, 'Production build must emit JavaScript application assets');

const versionAsset = await Promise.all(
  assets.map(async (assetPath) => ({
    assetPath,
    content: await readFile(assetPath, 'utf8'),
  })),
).then((bundles) => bundles.find(
  ({ content }) => content.includes(sourceCommit) && content.includes('Running source commit'),
));

assert.ok(
  versionAsset,
  `Built application assets must include the Settings source-commit label and current Git SHA (${sourceCommit})`,
);

console.log(`PASS: Settings version label and current Git SHA are present in ${path.relative(distRoot, versionAsset.assetPath)}.`);
