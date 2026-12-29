import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { profileSourceKey } from '../src/services/departmentIdentity';
import { attachDirectoryServiceEdition, matchesOrganization, type DirectoryProvider } from '../src/services/providerCatalog';
import type { SavedDirectoryIndex } from '../src/services/directoryOrganization';

export const STATE_CODES='AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');

export type DevelopmentDirectoryPoll = (() => { status: number; body: string }) & {
  done: Promise<void>;
};

/** Read the exact same shards and apply the same edition checks and scope rules
 * as the public directory. Only identifiers and category memberships reach JS. */
export async function buildSavedDirectoryIndex(directory: string, states: readonly string[] = STATE_CODES): Promise<SavedDirectoryIndex> {
  const index: SavedDirectoryIndex = { fire: {}, ems: {}, combined: {}, fireWithEmsEvidence: {} };
  const seen = new Set<string>();
  const read = async (file: string) => JSON.parse(await readFile(path.join(directory, file), 'utf8'));
  if (!states?.length) throw Error('Missing provider directory jurisdictions');
  for (const state of states) {
    const rows: DirectoryProvider[] = await read(state + '.json');
    const edition = await read('service-classification-' + state + '.json');
    for (const row of attachDirectoryServiceEdition(rows, state, edition)) {
      const key = state + '/' + profileSourceKey(row.ref);
      if (seen.has(key) || !['ems', 'fire', 'combined'].includes(row.kind)) {
        throw Error('Invalid provider organization entry ' + key);
      }
      seen.add(key);
      const group = row.kind === 'fire' && matchesOrganization(row, 'ems') ? 'fireWithEmsEvidence' : row.kind;
      // Store common source prefixes only once per state, preserving leading zeros.
      const split = key.lastIndexOf(':') + 1;
      (index[group][key.slice(0, split)] ??= []).push(key.slice(split));
    }
  }
  return index;
}

/** Dev catalog assembly can exceed a proxy request timeout. Poll one
 * in-flight job per edition instead of blocking the initial module graph. */
export function prepareDevelopmentDirectory(load: () => Promise<SavedDirectoryIndex>): DevelopmentDirectoryPoll {
  let response = { status: 202, body: '' };
  const done = load().then(index => {
    response = { status: 200, body: JSON.stringify(index) };
  }).catch(error => {
    console.error('Could not prepare development provider categories', error);
    response = { status: 503, body: '' };
  });
  const poll = (() => response) as DevelopmentDirectoryPoll;
  poll.done = done;
  return poll;
}
