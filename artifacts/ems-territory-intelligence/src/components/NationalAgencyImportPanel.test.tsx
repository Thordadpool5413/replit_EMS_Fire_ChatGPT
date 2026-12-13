import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { NationalAgencyImportPanel } from './NationalAgencyImportPanel';

test('national import waits for the full saved directory and does not write during review setup', () => {
  let createCalls = 0;
  const html = renderToStaticMarkup(
    <NationalAgencyImportPanel
      agencies={[]}
      identityClaims={[]}
      directoryIdentityClaimCount={0}
      directoryIdentityClaimsComplete={false}
      directoryStatus={{ status: 'loading', loaded: 0 }}
      online
      onImportProfiles={async () => {
        createCalls += 1;
        return { createdIds: [], alreadyPresent: 0 };
      }}
    />,
  );

  assert.match(html, /National registry import/);
  assert.match(html, /Loading all saved records/);
  assert.match(html, /<button[^>]*disabled=""[^>]*data-testid="button-scan-registry-snapshots"/);
  assert.match(html, /data-testid="status-scan-blocked"/);
  assert.doesNotMatch(html, /dialog-import-confirmation/);
  assert.equal(createCalls, 0);
});

test('national import stays blocked until identity claims cover every loaded row', () => {
  const html = renderToStaticMarkup(
    <NationalAgencyImportPanel
      agencies={[]}
      identityClaims={[]}
      directoryIdentityClaimCount={0}
      directoryIdentityClaimsComplete={false}
      directoryStatus={{ status: 'ready', loaded: 3 }}
      online
    />,
  );
  assert.match(html, /0 of 3 identity checks covered/);
  assert.match(html, /identity claims cover every paginated saved-directory row/);
  assert.match(html, /<button[^>]*disabled=""[^>]*data-testid="button-scan-registry-snapshots"/);
});

test('local-only identity claims cannot substitute for exact paginated directory coverage', () => {
  const html = renderToStaticMarkup(
    <NationalAgencyImportPanel
      agencies={[]}
      identityClaims={[
        { id: 'local-a', stateCode: 'FL', name: '', city: '', identityKeys: [], hasUnresolvedIdentity: true },
        { id: 'local-b', stateCode: 'FL', name: '', city: '', identityKeys: [], hasUnresolvedIdentity: true },
        { id: 'local-c', stateCode: 'FL', name: '', city: '', identityKeys: [], hasUnresolvedIdentity: true },
      ]}
      directoryIdentityClaimCount={2}
      directoryIdentityClaimsComplete={false}
      directoryStatus={{ status: 'ready', loaded: 3 }}
      online
    />,
  );
  assert.match(html, /2 of 3 identity checks covered/);
  assert.match(html, /<button[^>]*disabled=""[^>]*data-testid="button-scan-registry-snapshots"/);
});
