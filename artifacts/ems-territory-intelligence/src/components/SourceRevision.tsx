import React from 'react';

declare const __APP_SOURCE_COMMIT__: string;

const sourceCommit =
  typeof __APP_SOURCE_COMMIT__ === 'string'
    ? __APP_SOURCE_COMMIT__
    : 'Development build';

export function SourceRevision({ commit = sourceCommit }: { commit?: string }) {
  return (
    <section className="workspace-version" aria-label="Build version">
      <span>Running source commit</span>
      <code>{commit}</code>
    </section>
  );
}
