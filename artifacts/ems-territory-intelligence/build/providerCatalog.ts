import type { Plugin } from 'vite';
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

export function providerCatalog(root: string): Plugin {
  let directory: Promise<string> | undefined;
  let dev = false;
  let temporaryDirectory = false;
  let prebuiltCheck: Promise<string | undefined> | undefined;
  const newestMtime = async (target: string): Promise<number> => {
    let entries;
    try {
      entries = await readdir(target, { withFileTypes: true });
    } catch {
      try {
        return (await stat(target)).mtimeMs;
      } catch {
        return 0;
      }
    }
    const values = await Promise.all(entries.map((entry) =>
      newestMtime(path.join(target, entry.name)),
    ));
    return Math.max(0, ...values);
  };
  const currentPrebuilt = () => (prebuiltCheck ??= (async () => {
    const publicDir = path.join(root, 'dist/public');
    const providersDir = path.join(publicDir, 'data/providers');
    const required = ['index.html', 'data/providers/FL.json', 'data/providers/billing-links-FL.json', 'data/providers/official-eligibility-FL.json'];
    try {
      await Promise.all(required.map((file) => stat(path.join(publicDir, file))));
    } catch {
      return undefined;
    }
    const latestSource = Math.max(...await Promise.all([
      'src',
      'build',
      'public/registry',
      'public/data',
      'vite.config.ts',
      'package.json',
      '../../research/clinical-intelligence/pecos-q4-2026',
      '../../research/clinical-intelligence/mo-operating-credentials-2026-12-02.json',
    ].map((file) => newestMtime(path.join(root, file)))));
    if ((await stat(path.join(publicDir, 'index.html'))).mtimeMs < latestSource) return undefined;
    return providersDir;
  })());
  const generate = () =>
    (directory ??= (async () => {
      if (dev) {
        const prebuilt = await currentPrebuilt();
        if (prebuilt) return prebuilt;
      }
      const output = await mkdtemp(path.join(tmpdir(), 'ems-provider-directory-'));
      temporaryDirectory = true;
      try {
        const workspaceScripts = path.resolve(root, '../../scripts');
        const require = createRequire(path.join(workspaceScripts, 'package.json'));
        const result = await promisify(execFile)(
          process.execPath,
          ['--import', require.resolve('tsx'), path.join(root, 'build/assembleProviders.ts'), output],
          { cwd: root },
        );
        console.info(result.stdout.trim());
        return output;
      } catch (error) {
        await rm(output, { recursive: true, force: true });
        directory = undefined;
        throw error;
      }
    })());
  const cleanup = async () => {
    if (directory && temporaryDirectory) await rm(await directory, { recursive: true, force: true });
  };
  return {
    name: 'department-profile-directory',
    configureServer(server) {
      dev = true;
      server.httpServer?.once('close', () => {
        void cleanup();
      });
      server.middlewares.use(async (req, res, next) => {
        const match = /\/data\/providers\/([A-Za-z0-9-]+\.json)(?:\?.*)?$/.exec(
          req.url ?? '',
        );
        if (!match) return next();
        try {
          const bytes = await readFile(path.join(await generate(), match[1]));
          res.setHeader('Content-Type', 'application/json');
          res.end(bytes);
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code === 'ENOENT') return next();
          next(error);
        }
      });
    },
    async generateBundle() {
      const output = await generate();
      for (const file of await readdir(output)) {
        this.emitFile({
          type: 'asset',
          fileName: 'data/providers/' + file,
          source: await readFile(path.join(output, file)),
        });
      }
    },
    async closeBundle() {
      if (!dev) await cleanup();
    },
  };
}
