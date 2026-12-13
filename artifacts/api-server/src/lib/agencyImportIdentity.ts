import { confirmedRegistryKey, projectRegistryLinks, registryIdentityKey } from '../../../../shared/registryIdentity.mjs';

type Payload = Record<string, unknown>;
export class AgencyImportIdentityError extends Error {}
const nameKey = (p: Payload) => [p.stateCode, p.name, p.city].map(v =>
  typeof v === 'string' ? v.normalize('NFKC').toUpperCase().replace(/[^A-Z0-9]/g, '') : '').join('|');

/** Uses raw server-side identities, including hidden records. Never trusts a transport projection.
 * Same-ID retries are allowed only for the same native identity; they never update the existing row.
 * Similar names cause a review hold, never an automatic merge.
 */
export function assertAgencyImportIdentities(incoming: Payload[], existing: Payload[]): void {
  const guard = agencyImportIdentityGuard(existing);
  incoming.forEach(payload => guard.reserve(payload));
}

/** Reusable for a bounded administrative review. Reserve only after all checks pass. */
export function agencyImportIdentityGuard(existing: Payload[]) {
  const ids = new Map(existing.map(p => [p.id, p]));
  const owners = new Map<string, Set<unknown>>();
  const names = new Map<string, Set<unknown>>();
  const remember = (p: Payload) => {
    // Even an unresolved/conflicting record reserves all of its individually
    // valid native claims. Redaction/blocked projections cannot conceal a collision.
    const primary = registryIdentityKey(p.registryIdentity);
    const associations = Array.isArray(p.sourceRecordAssociations) ? p.sourceRecordAssociations : [];
    const keys = new Set([primary, ...associations.map(row =>
      confirmedRegistryKey(row, typeof p.stateCode === 'string' ? p.stateCode : ''))]);
    if (typeof p.fdid === 'string' && typeof p.stateCode === 'string')
      keys.add(registryIdentityKey({ sourceName: 'USFA NFDR', stateCode: p.stateCode, identifier: p.fdid }));
    if (typeof p.npiNumber === 'string' && /^\d{10}$/.test(p.npiNumber)) keys.add('NPI:' + p.npiNumber);
    for (const key of keys) {
      if (!key) continue;
      const set = owners.get(key) ?? new Set(); set.add(p.id); owners.set(key, set);
    }
    if (p.name && p.stateCode) {
      const key = nameKey(p), set = names.get(key) ?? new Set(); set.add(p.id); names.set(key, set);
    }
  };
  existing.forEach(remember);
  return { reserve(payload: Payload): void {
    const native = payload.registryIdentity as Payload | undefined;
    if (!native) return; // Existing non-registry workflows retain their current contract.
    const key = registryIdentityKey(native), claims = projectRegistryLinks(payload);
    if (!key || native.stateCode !== payload.stateCode || claims?.blocked ||
      native.sourceName === 'NERIS' && !/^FD\d{8}$/.test(String(native.identifier))) {
      throw new AgencyImportIdentityError('A selected source identity is invalid or conflicting. Refresh the review.');
    }
    const occupied = ids.get(payload.id);
    if (occupied && registryIdentityKey(occupied.registryIdentity) !== key) {
      throw new AgencyImportIdentityError('A selected account ID is already occupied by different work. Review is required.');
    }
    for (const claim of claims?.keys ?? [key]) {
      if ([...(owners.get(claim) ?? [])].some(id => id !== payload.id)) {
        throw new AgencyImportIdentityError('A selected identity already belongs to another saved record. Refresh the review.');
      }
    }
    if ([...(names.get(nameKey(payload)) ?? [])].some(id => id !== payload.id)) {
      throw new AgencyImportIdentityError('A possible existing organization needs review before import.');
    }
    ids.set(payload.id, payload); remember(payload);
  } };
}
