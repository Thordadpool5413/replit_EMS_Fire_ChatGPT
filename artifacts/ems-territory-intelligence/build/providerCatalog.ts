import type { Plugin } from 'vite';
import { buildSavedDirectoryIndex, prepareDevelopmentDirectory, STATE_CODES } from './savedDirectoryIndex';
import { execFile, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

export function providerCatalog(root: string): Plugin {
  let directory: Promise<string> | undefined;
  let dev = false;
  const temporaryDirectories = new Set<string>();
  let catalogCommit: string | undefined;
  let prebuiltCheck: Promise<string | undefined> | undefined;
  let generationInProgress = false;
  let invalidationAfterGeneration = false;
  let revisionMonitor: ReturnType<typeof setInterval> | undefined;
  let restartPending = false;
  let stopping = false;
  let activeWorker: ReturnType<typeof spawn> | undefined;
  let activeOutputReads = 0;
  const directoryIndexTasks = new Set<Promise<void>>();
  const outputReadWaiters: Array<() => void> = [];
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
  const currentCommit = () => execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  let developmentIndex: ReturnType<typeof prepareDevelopmentDirectory> | undefined;
  const invalidate = () => {
    prebuiltCheck = undefined;
    developmentIndex = undefined;
    if (generationInProgress) {
      invalidationAfterGeneration = true;
      return;
    }
    directory = undefined;
  };
  const restartForRevisionChange = (server: Parameters<NonNullable<Plugin["configureServer"]>>[0]) => {
    if (restartPending || stopping) return;
    restartPending = true;
    console.warn("ATLAS source revision changed; restarting the development server to keep app and provider catalog on one revision.");
    void server.restart(true).catch((error: unknown) => {
      restartPending = false;
      console.error("ATLAS development revision restart failed.", error instanceof Error ? error.name : "Unknown error");
    });
  };
  const currentPrebuilt = () => (prebuiltCheck ??= (async () => {
    const publicDir = path.join(root, 'dist/public');
    const providersDir = path.join(publicDir, 'data/providers');
    const required = requiredProviderCatalogAssets();
    const revision = catalogCommit ?? currentCommit();
    try {
      const metadata=JSON.parse(await readFile(path.join(publicDir,'source-revision.json'),'utf8'));
      if(!providerCatalogRevisionMatches(metadata,revision))return undefined;
      await Promise.all(required.map(async file => {
        const entry=await stat(path.join(publicDir,file));
        if(!entry.isFile()||entry.size===0)throw Error('Invalid prebuilt provider asset '+file);
      }));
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
      '../../research/clinical-intelligence/mo-medical-direction-2026-12-02.json',
      '../../research/clinical-intelligence/physician-npi-candidates-2026-12-02.json',
      '../../docs/clinical-intelligence/2026-12-02-provider-enrichment-audit.json',
      '../../docs/clinical-intelligence/2026-12-02-second-pass-reconciliation-audit.json',
      '../../research/financial-intelligence/wa-ground-ambulance-locally-set-rates-2026-12-02.json',
      '../../shared',
      '../../DATA_DISPLAY_MAPPING.json',
    ].map((file) => newestMtime(path.join(root, file)))));
    if ((await stat(path.join(publicDir, 'index.html'))).mtimeMs < latestSource) return undefined;
    return providersDir;
  })());
  const generate = () => {
    if (directory) return directory;
    const pending = (async () => {
      if (dev) {
        const prebuilt = await currentPrebuilt();
        if (prebuilt) return prebuilt;
      }
      const output = await mkdtemp(path.join(tmpdir(), 'ems-provider-directory-'));
      temporaryDirectories.add(output);
      try {
        const workspaceScripts = path.resolve(root, '../../scripts');
        const require = createRequire(path.join(workspaceScripts, 'package.json'));
        const result = await promisify(execFile)(
          process.execPath,
          // Limit the allowance to this isolated build worker. National source
          // reconciliation retains the exact per-state evidence and publishes
          // national ledgers after the last state, exceeding the default 2 GiB
          // V8 heap. This is an allowance, not preallocated memory.
          ['--max-old-space-size=4096', '--import', require.resolve('tsx'),
            ...(process.env.ATLAS_BUILD_LOADER_RECEIPT ? ['--import', path.join(root, 'build/observeCatalogModules.mjs')] : []),
            path.join(root, 'build/assembleProviders.ts'), output],
          { cwd: root },
        );
        console.info(result.stdout.trim());
        return output;
      } catch (error) {
        await rm(output, { recursive: true, force: true });
        temporaryDirectories.delete(output);
        directory = undefined;
        throw error;
      }
    })();
    generationInProgress = true;
    directory = pending;
    const finishGeneration = () => {
      generationInProgress = false;
      if (!invalidationAfterGeneration) return;
      invalidationAfterGeneration = false;
      if (directory === pending) directory = undefined;
      prebuiltCheck = undefined;
      developmentIndex = undefined;
    };
    void pending.then(finishGeneration, finishGeneration);
    return pending;
  };
  const cleanup = async () => {
    if (directory) await directory.catch(()=>undefined);
    await Promise.all([...directoryIndexTasks]);
    if (activeOutputReads > 0) {
      await new Promise<void>((resolve) => outputReadWaiters.push(resolve));
    }
    await Promise.all([...temporaryDirectories].map(dir=>rm(dir,{recursive:true,force:true})));
    temporaryDirectories.clear();
  };
  return {
    name: 'department-profile-directory',
    configureServer(server) {
      dev = true;
      catalogCommit=currentCommit();
      stopping = false;
      restartPending = false;
      revisionMonitor = setInterval(() => {
        try {
          if (currentCommit() !== catalogCommit) restartForRevisionChange(server);
        } catch {
          // A transient Git read failure does not change the app/catalog revision.
        }
      }, 2_000);
      revisionMonitor.unref();
      // Replit may pull source changes while the Vite process remains alive. A generated
      // provider shard must never be served from a different repository revision.
      const dependencies=['src/data','src/services','build','public/registry','public/data',
        '../../research/clinical-intelligence/pecos-q4-2026',
        '../../research/clinical-intelligence/mo-operating-credentials-2026-12-02.json',
        '../../research/clinical-intelligence/mo-medical-direction-2026-12-02.json',
      '../../research/clinical-intelligence/physician-npi-candidates-2026-12-02.json',
        '../../docs/clinical-intelligence/2026-12-02-provider-enrichment-audit.json',
        '../../docs/clinical-intelligence/2026-12-02-second-pass-reconciliation-audit.json',
        '../../research/financial-intelligence/wa-ground-ambulance-locally-set-rates-2026-12-02.json',
        '../../shared','../../DATA_DISPLAY_MAPPING.json'].map(file=>path.resolve(root,file));
      server.watcher.add(dependencies.filter(file=>!file.startsWith(root+path.sep)));
      server.watcher.on('all',(event,file)=>{
        if(!['add','change','unlink','addDir','unlinkDir'].includes(event))return;
        const absolute=path.resolve(root,file);
        if(dependencies.some(dep=>absolute===dep||absolute.startsWith(dep+path.sep)))invalidate();
      });
      server.httpServer?.once('close', () => {
        stopping = true;
        if (revisionMonitor) clearInterval(revisionMonitor);
        activeWorker?.kill('SIGTERM');
        void cleanup();
      });
      server.middlewares.use(async (req, res, next) => {
        const match = /\/data\/providers\/([A-Za-z0-9-]+\.json(?:\.gz)?)(?:\?.*)?$/.exec(
          req.url ?? '',
        );
        if (!match) return next();
        try {
          const revision=currentCommit();
          if(revision!==catalogCommit){
            restartForRevisionChange(server);
            res.statusCode = 503;
            res.setHeader('Cache-Control', 'no-store');
            res.setHeader('Retry-After', '2');
            res.setHeader('X-Provider-Catalog-Commit', revision);
            res.end(JSON.stringify({ error: "app_revision_changed" }));
            return;
          }
          if (match[1] === 'directory-organization.json') {
            if (!developmentIndex) {
              developmentIndex = prepareDevelopmentDirectory(async () => buildSavedDirectoryIndex(await generate()));
              const task = developmentIndex.done;
              directoryIndexTasks.add(task);
              void task.then(() => directoryIndexTasks.delete(task));
            }
            const { status, body } = developmentIndex();
            if (status === 503) developmentIndex = undefined;
            res.statusCode = status;
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Cache-Control', 'no-store');
            res.setHeader('X-Provider-Catalog-Commit', revision);
            res.end(body);
            return;
          }
          activeOutputReads += 1;
          try {
            const bytes = await readFile(path.join(await generate(), match[1]));
            res.setHeader('Content-Type', match[1].endsWith('.gz') ? 'application/gzip' : 'application/json');
            res.setHeader('Cache-Control','no-store');
            res.setHeader('X-Provider-Catalog-Commit',revision);
            res.end(bytes);
          } finally {
            activeOutputReads -= 1;
            if (activeOutputReads === 0) outputReadWaiters.splice(0).forEach((resolve) => resolve());
          }
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code === 'ENOENT') return next();
          next(error);
        }
      });
    },
    // Production filters are synchronous on first render. Cold development
    // starts request the same index in the background via the dev route.
    async transform(code, id) {
      if (dev || !id.split('?')[0].endsWith('/src/services/directoryOrganization.ts')) return;
      const index = await buildSavedDirectoryIndex(await generate());
      return { code: 'const __ATLAS_SAVED_DIRECTORY__ = ' + JSON.stringify(index) + ';\n' + code, map: null };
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

export function summarizeCatalogWorkerError(stderr: string): string | undefined {
  const firstErrorLine = stderr.split(/\r?\n/).find((line) =>
    /\b(?:AssertionError|TypeError|RangeError|SyntaxError|Error|ENOSPC|ENOMEM|EMFILE|EACCES|EIO|ERR_[A-Z0-9_]+)\b/.test(line),
  );
  if (!firstErrorLine) return undefined;
  const errorClass = firstErrorLine.match(/\b(AssertionError|TypeError|RangeError|SyntaxError|Error)\b/)?.[1] ?? "WorkerError";
  const code = firstErrorLine.match(/\b(ENOSPC|ENOMEM|EMFILE|EACCES|EIO|ERR_[A-Z0-9_]+)\b/)?.[1];
  const operation = firstErrorLine.match(/\b(write|open|read|rename|mkdir|stat|unlink|spawn|parse|assert)\b/i)?.[1]?.toLowerCase();
  return [errorClass, code ? `[${code}]` : "", operation ? `during ${operation}` : ""].filter(Boolean).join(" ");
}


const RECONCILIATION_SOURCES = ['provider-geography','neris-incidents','neris-departments','nfirs-incidents','provider-identities','provider-facts','physician-cms','physician-annual','physician-procedures','physician-measures','physician-scores','organization-billing','nppes-practices','funding-afg','funding-pa','funding-other','funding-state-ems','historical-stations','archive-contacts','official-enrollment','official-credential','wa-rates','wa-contractors'];
export function requiredProviderCatalogAssets() {
  const stateAssets=STATE_CODES.flatMap(state=>[
    state,'billing-links-'+state,'coverage-'+state,'official-eligibility-'+state,'service-classification-'+state,'service-segmentation-'+state,
    'clinical-linkage-'+state,'evidence-presence-'+state,'eligibility-facts-'+state,
    'ambulance-operators-'+state,'stations-'+state,'contacts-'+state,
    'awards-'+state,'nfirs-'+state,'practices-'+state,'funding-reconciliation-'+state,'operations-reconciliation-'+state,'reconciliation-'+state,'field-lineage-'+state,'integration-verification-'+state,'source-delivery-public-'+state,'source-delivery-supplemental-'+state,
  ]);
  // The same assembler emits all of these shards. A partial prebuilt directory must
  // be regenerated rather than quietly hiding previously acquired evidence.
  const medicareAssets=Array.from({length:10},(_,digit)=>'medicare-2024-'+digit);
  return ['index.html','source-revision.json','data/providers/equipment-evidence-priority.json.gz',...[
    ...stateAssets,...medicareAssets,'physical-coverage','national-ambulance-reconciliation',
    'clinical-coverage-national','service-segmentation-national','billing-reconciliation-national','wa-ambulance-rates','wa-ambulance-rate-reconciliation',
    'official-eligibility-reconciliation','equipment-evidence-priority','funding-reconciliation-national','operations-reconciliation-national','practice-reconciliation-national','reconciliation-national','field-lineage-national','integration-verification-national','source-delivery-public-national','source-delivery-supplemental-national',
  ].map(file=>'data/providers/'+file+'.json'), ...RECONCILIATION_SOURCES.flatMap(id => {
    const ledger = 'data/providers/reconciliation-source-' + id + '.json';
    return [ledger, ledger + '.gz', ...STATE_CODES.map(state=>'data/providers/reconciliation-scope-'+state+'-'+id+'.json.gz')];
  })];
}
export function providerCatalogRevisionMatches(metadata: unknown, expected: string) {
  const value=metadata as {schemaVersion?:number;sourceCommitSha?:string}|null;
  return Boolean(value&&value.schemaVersion===1&&/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(expected)&&value.sourceCommitSha===expected.toLowerCase());
}
