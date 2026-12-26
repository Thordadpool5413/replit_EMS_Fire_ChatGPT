import type { DirectoryProvider } from './providerCatalog';

export type DirectoryKind = DirectoryProvider['kind'];
type Membership = DirectoryKind | 'fireWithEmsEvidence';
export type SavedDirectoryIndex = Record<Membership, Record<string, string[]>>;

declare const __ATLAS_SAVED_DIRECTORY__: SavedDirectoryIndex | undefined;
const index = typeof __ATLAS_SAVED_DIRECTORY__ === 'undefined' ? undefined : __ATLAS_SAVED_DIRECTORY__;
function loadMembership(index: SavedDirectoryIndex) {
  const rows = new Map<string, Membership>();
  const groups: Membership[] = ['fire', 'ems', 'combined', 'fireWithEmsEvidence'];
  for (const group of groups) {
    for (const [prefix, ids] of Object.entries(index[group])) {
      if (!/^[A-Z]{2}\//.test(prefix) || !Array.isArray(ids)) throw Error('Invalid directory category data');
      for (const id of ids) {
        if (typeof id !== 'string' || !id || rows.has(prefix + id)) throw Error('Invalid directory identifier');
        rows.set(prefix + id, group);
      }
    }
  }
  if (!rows.size) throw Error('Empty directory categories');
  return rows;
}
let membership = index && loadMembership(index);

declare const __APP_SOURCE_COMMIT__: string;
export async function requestDevelopmentDirectory(signal: AbortSignal, expectedCommit = __APP_SOURCE_COMMIT__) {
  const response = await fetch((import.meta.env?.BASE_URL ?? '/') + 'data/providers/directory-organization.json', {
    cache: 'no-store', signal,
  });
  if (response.headers.get('X-Provider-Catalog-Commit') !== expectedCommit) throw Error('Different directory revision');
  if (response.status === 202) return 'pending';
  if (response.status !== 200) throw Error('Directory categories unavailable');
  const next = loadMembership(await response.json());
  signal.throwIfAborted();
  membership = next;
  return 'ready';
}

/** Organization type and inclusive EMS discovery are independent. Neither
 * establishes operational status, patient transport or staffing. */
export function directoryMembership(state: string, canonicalKey: string): Membership | undefined {
  return membership?.get(state + '/' + canonicalKey);
}
export function directoryKind(group: Membership): DirectoryKind {
  return group === 'fireWithEmsEvidence' ? 'fire' : group;
}
