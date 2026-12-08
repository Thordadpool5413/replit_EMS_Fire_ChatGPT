import type {Plugin} from 'vite';

const commitPattern = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i;

export function sourceRevisionMetadata(sourceCommitSha: string) {
  if (!commitPattern.test(sourceCommitSha)) {
    throw new Error('The source revision must be a full 40- or 64-character commit SHA.');
  }
  return {schemaVersion: 1, sourceCommitSha: sourceCommitSha.toLowerCase()};
}

export function sourceRevision(sourceCommitSha: string): Plugin {
  const metadata = JSON.stringify(sourceRevisionMetadata(sourceCommitSha));

  return {
    name: 'ems-source-revision',
    configureServer(server) {
      const base = server.config.base.endsWith('/') ? server.config.base : `${server.config.base}/`;
      const markerPath = `${base}source-revision.json`;
      server.middlewares.use((req, res, next) => {
        if ((req.url ?? '').split('?', 1)[0] !== markerPath) return next();
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-App-Source-Commit', sourceCommitSha.toLowerCase());
        res.end(metadata);
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'source-revision.json',
        source: metadata,
      });
    },
  };
}
