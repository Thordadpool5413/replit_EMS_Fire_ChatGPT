import type { Agency } from '../types';
import type { DirectoryProvider } from './providerCatalog';
import type { PublicProviderProfile } from './publicProviderProfile';
import { departmentKey, departmentProfile, profileSourceKey } from './departmentIdentity';
import { canCreateRegistryAccount, registryAccountId, registryClaims, registryIdentityKey, type RegistryIdentity, type SavedRegistryIdentityClaim } from './registryAccountLink';
import { isAgencyOperator } from './providerServiceName';

export type ImportDisposition = 'propose' | 'duplicate' | 'hold';
export interface ProviderImportObservation {
  row: DirectoryProvider;
  profile?: PublicProviderProfile;
}
export interface ProviderImportProposal {
  ref: DirectoryProvider['ref'];
  state: string;
  countyFips: string | null;
  reportedCountyFips: string | null;
  canonicalKey: string;
  disposition: ImportDisposition;
  reason: string;
  plannedAccountId?: string;
  identity?: RegistryIdentity;
}
export type CountyIdentityMap = Readonly<Record<string, { state: string; name: string }>>;
const normalized = (s?: string) => (s ?? '').normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g, '');
const canonical = (state: string, key: string) => departmentKey(state, key) ?? key;

/** No database, filesystem or network access. A review proposal, never an apply payload. */
export function prepareProviderImport(
  observations: ProviderImportObservation[],
  existing: Agency[],
  counties: CountyIdentityMap,
  additionalIdentityClaims: SavedRegistryIdentityClaim[] = [],
): ProviderImportProposal[] {
  const existingIds = new Set<string>();
  const claims = new Map<string, Set<string>>();
  const possible = new Set<string>();
  const unresolvedIds = new Set<string>();
  let unresolvedExisting = false;
  for (const agency of existing) {
    existingIds.add(agency.id);
    const found = registryClaims(agency);
    if (!found.keys.length || found.invalid.length || found.conflicts.length) {
      unresolvedExisting = true;
      unresolvedIds.add(agency.id);
    }
    for (const key of found.keys) {
      const k = canonical(agency.stateCode, key), ids = claims.get(k) ?? new Set();
      ids.add(agency.id); claims.set(k, ids);
    }
    possible.add(agency.stateCode + '|' + normalized(agency.name) + '|' + normalized(agency.city));
  }
  for (const claim of additionalIdentityClaims) {
    if (existingIds.has(claim.id)) continue;
    existingIds.add(claim.id);
    if (!claim.identityKeys.length || claim.hasUnresolvedIdentity) {
      unresolvedExisting = true;
      unresolvedIds.add(claim.id);
    }
    for (const key of claim.identityKeys) {
      const k = canonical(claim.stateCode, key), ids = claims.get(k) ?? new Set<string>();
      ids.add(claim.id); claims.set(k, ids);
    }
    possible.add(claim.stateCode + '|' + normalized(claim.name) + '|' + normalized(claim.city));
    if (claim.npiNumber) possible.add('NPPES|' + claim.npiNumber.toUpperCase());
    if (claim.fdid) possible.add('USFA NFDR|' + claim.stateCode + ':' + claim.fdid.toUpperCase());
    if (claim.stateLicenseNumber) possible.add('State EMS|' + claim.stateCode + ':' + claim.stateLicenseNumber.toUpperCase());
  }
  const results = observations.map(({ row, profile }): ProviderImportProposal => {
    const state = row.ref.state;
    const key = profileSourceKey(departmentProfile(row.ref));
    const result: ProviderImportProposal = {
      ref: row.ref, state, canonicalKey: key, countyFips: null, reportedCountyFips: row.county || null,
      disposition: 'hold', reason: 'Source identity requires review.',
    };
    const hold = (reason: string) => ({ ...result, reason });
    const native = profile?.identity;
    if (!profile || !native || profile.stateCode !== state || native.stateCode !== state) {
      return hold('Missing or different-state source-native organization identity.');
    }
    if (native.sourceName === 'NERIS' && !/^FD\d{8}$/.test(native.identifier)) {
      return hold('Station or unsupported NERIS identity; do not import as a department.');
    }
    if (!canCreateRegistryAccount(native)) return hold('Source does not support creating an organization account.');
    const nativeKey = registryIdentityKey(native);
    if (!nativeKey || canonical(state, nativeKey) !== key) return hold('Profile and source identifiers do not resolve to the same organization.');
    const accountId = registryAccountId(native);
    result.plannedAccountId = accountId;
    const existingMatches = claims.get(key);
    if ((existingMatches?.size ?? 0) > 1) return hold('Multiple saved accounts claim this source identity.');
    if (existingMatches?.size === 1) {
      const existingId = [...existingMatches][0];
      if (unresolvedIds.has(existingId)) return hold('The matching saved account has conflicting identity claims; review it before resolving this listing.');
      // Ownership prevents a new insert but cannot clear a source or county conflict.
      // Recheck the same eligibility rules as an empty destination below.
    } else {
      if (existingIds.has(accountId)) return hold('Planned account ID is occupied; preserve the existing record.');
      if (native.sourceName === 'NPPES' && possible.has('NPPES|' + native.identifier.toUpperCase())) {
        return hold('Possible existing NPI match; no name-based merge is permitted.');
      }
      if (native.sourceName === 'USFA NFDR' && possible.has('USFA NFDR|' + state + ':' + native.identifier.toUpperCase())) {
        return hold('Possible existing FDID match; no name-based merge is permitted.');
      }
      if (native.sourceName === 'State EMS' && native.identifierKind === 'license' &&
          possible.has('State EMS|' + state + ':' + native.identifier.toUpperCase())) {
        return hold('Possible existing state-license match; no name-based merge is permitted.');
      }
      if (unresolvedExisting) return hold('Existing accounts have unresolved identity claims; duplicate clearance requires review.');
      if (possible.has(state + '|' + normalized(native.name) + '|' + normalized(native.city))) {
        return hold('Possible existing name/city match; no name-based merge is permitted.');
      }
    }
    if (native.sourceName === 'NPPES') return hold('Billing identity candidate only; operating-provider confirmation is required.');
    if (profile.withholdGeography || row.countyConflict) return hold('Conflicting county or address evidence; no county assignment proposed.');
    if (!row.county || !counties[row.county] || counties[row.county].state !== state ||
        profile.countyFips !== row.county) return hold('Missing, different-state or inconsistent primary county assignment.');
    if (/ZIP/i.test(row.countyBasis ?? native.countyAssignmentBasis ?? '')) {
      return hold('ZIP-area placement is not sufficient for an exact physical-county import.');
    }
    if (native.countyFips && native.countyFips !== row.county) return hold('Native identity and directory county disagree.');
    const identity: RegistryIdentity = {
      ...native, countyFips: row.county, countyName: counties[row.county].name,
      countyAssignmentBasis: row.countyBasis ?? native.countyAssignmentBasis ??
        (native.sourceName === 'NERIS' ? 'NERIS reported headquarters location' : 'Source-native county assignment'),
    };
    if (!isAgencyOperator({ name: identity.name, registryIdentity: identity })) {
      return hold('Listing does not pass the saved-directory operating-organization rules.');
    }
    if (existingMatches?.size === 1) {
      return { ...result, disposition: 'duplicate', reason: 'An existing account already claims this canonical identity.' };
    }
    return { ...result, countyFips: row.county, disposition: 'propose', reason: 'Source-native organization identity and matching primary county; requires end-user approval.', identity };
  });
  const occurrences = new Map<string, number>();
  for (const row of results) occurrences.set(row.canonicalKey, (occurrences.get(row.canonicalKey) ?? 0) + 1);
  return results.map(row => (occurrences.get(row.canonicalKey) ?? 0) > 1
    ? { ...row, disposition: 'hold', reason: 'Repeated canonical source identity in the proposed input.', identity: undefined }
    : row);
}
