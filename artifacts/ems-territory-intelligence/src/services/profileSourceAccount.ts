import {
  findRegistryAccountCandidates,
  findRegistryIdentityAccounts,
  registryClaims,
  registryIdentityKey,
  type RegistryIdentity,
} from './registryAccountLink';
import { departmentKey } from './departmentIdentity';
import type { Agency } from '../types';

export type ProfileSourceAccountMatch =
  | { status: 'linked'; agency: Agency }
  | { status: 'ambiguous'; agencies: Agency[] }
  | { status: 'review'; agencies: Agency[] }
  | { status: 'missing'; agencies: [] };

/** Private profile evidence is exposed only after a unique, exact registry-identity match. */
export function resolveProfileSourceAccount(
  identity: RegistryIdentity,
  agencies: Agency[],
): ProfileSourceAccountMatch {
  const key = registryIdentityKey(identity);
  if (!key) return { status: 'missing', agencies: [] };
  const canonical = departmentKey(identity.stateCode, key) ?? key;
  const exact = findRegistryIdentityAccounts(identity, agencies);
  const ambiguous = exact.filter(agency => {
    const claims = registryClaims(agency);
    const hasIdentity = claims.keys.some(
      claim => (departmentKey(agency.stateCode, claim) ?? claim) === canonical,
    );
    return hasIdentity && (claims.invalid.length > 0 || claims.conflicts.length > 0);
  });
  if (exact.length > 1) return { status: 'ambiguous', agencies: exact };
  if (ambiguous.length) return { status: 'review', agencies: ambiguous };
  if (exact.length === 1) return { status: 'linked', agency: exact[0] };
  const candidates = findRegistryAccountCandidates(identity, agencies);
  return candidates.length ? { status: 'review', agencies: candidates } : { status: 'missing', agencies: [] };
}
