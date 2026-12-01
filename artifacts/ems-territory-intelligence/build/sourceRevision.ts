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
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'source-revision.json',
        source: metadata,
      });
    },
  };
}
