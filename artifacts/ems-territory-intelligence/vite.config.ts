import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'path';
import { execFileSync } from 'node:child_process';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import {providerCatalog} from './build/providerCatalog';
import {pwaRevision} from './build/pwaRevision';
import {sourceRevision} from './build/sourceRevision';

import runtimeErrorOverlay from '@replit/vite-plugin-runtime-error-modal';

const rawPort = process.env.PORT;

if (!rawPort) {
  throw new Error(
    'PORT environment variable is required but was not provided.',
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH;

if (!basePath) {
  throw new Error(
    'BASE_PATH environment variable is required but was not provided.',
  );
}

const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
  cwd: import.meta.dirname,
  encoding: 'utf8',
}).trim();
if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(sourceCommit)) {
  throw new Error(`Could not determine a valid source commit SHA: "${sourceCommit}"`);
}

// Keep deployment logs short enough to retain errors after Vite finishes.
// The size report compresses thousands of assets solely for console output.
const deploymentBuild = process.env.NODE_ENV === 'production' &&
  Boolean(process.env.REPL_ID || process.env.REPLIT_DEPLOYMENT);

export default defineConfig({
  logLevel: deploymentBuild ? 'warn' : 'info',
  base: basePath,
  define: {
    __APP_SOURCE_COMMIT__: JSON.stringify(sourceCommit),
    __ATLAS_RETAINED_STREETS__: execFileSync('python3', [
      path.resolve(import.meta.dirname, 'build/retained_department_streets.py'),
    ], {encoding:'utf8'}).trim(),
    __ATLAS_FLORIDA_RELATED__: execFileSync('python3', [
      path.resolve(import.meta.dirname, '../../scripts/data/florida_related_review.py'),
    ], {encoding:'utf8'}).trim(),
  },
  plugins: [
    process.env.ATLAS_BUILD_LOADER_RECEIPT && {
      name: 'atlas-private-browser-inventory',
      apply: 'build',
      generateBundle(_, bundle) {
        const root = path.resolve(import.meta.dirname, '../..');
        const modules = [];
        for (const chunk of Object.values(bundle)) {
          if (chunk.type !== 'chunk') continue;
          for (const [id, info] of Object.entries(chunk.modules)) {
            const file = path.relative(root, id.split('?')[0]).split(path.sep).join('/');
            if (file.startsWith('artifacts/ems-territory-intelligence/src/data/') ||
                file.startsWith('scripts/data/evidence/')) {
              modules.push({file, chunk: chunk.fileName, rendered: info.renderedLength});
            }
          }
        }
        const directory = path.dirname(process.env.ATLAS_BUILD_LOADER_RECEIPT!);
        mkdirSync(directory,{recursive:true});
        writeFileSync(path.join(directory, 'browser-modules.json'), JSON.stringify({sourceCommit, modules}));
      },
    },
    process.env.ATLAS_BUILD_LOADER_RECEIPT && process.env.GITHUB_ACTIONS === 'true' &&
      (await import('./build/observeFrontendReads')).observeFrontendReads(),
    deploymentBuild && {
      name: 'atlas-deployment-progress',
      apply: 'build',
      buildStart() { console.info('ATLAS web build started', sourceCommit); },
      writeBundle() { console.info('ATLAS web assets written', sourceCommit); },
    },
    react(),
    tailwindcss(),
    runtimeErrorOverlay(),
    pwaRevision(),
    sourceRevision(sourceCommit),
    providerCatalog(path.resolve(import.meta.dirname)),
    ...(process.env.NODE_ENV !== 'production' &&
    process.env.REPL_ID !== undefined
      ? [
          await import('@replit/vite-plugin-cartographer').then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, '..'),
            }),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@assets': path.resolve(
        import.meta.dirname,
        '..',
        '..',
        'attached_assets',
      ),
    },
    dedupe: ['react', 'react-dom'],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    reportCompressedSize: !deploymentBuild,
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/build/three.core.js')) {
            return 'three-core';
          }
          if (id.includes('/node_modules/three/build/three.module.js')) {
            return 'three-module';
          }
          if (id.endsWith('/src/data/allCitiesDatabase.ts')) {
            return 'city-directory-data';
          }
        },
      },
    },
  },
  server: {
    port,
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: true,
    fs: {
      strict: true,
    },
  },
  preview: {
    port,
    host: '0.0.0.0',
    allowedHosts: true,
  },
});
