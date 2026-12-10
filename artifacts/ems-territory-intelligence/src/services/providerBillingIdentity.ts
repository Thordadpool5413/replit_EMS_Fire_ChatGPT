import type { SourceDirectoryRecord } from './nationalSourceDirectory';

export type BillingIdentityCandidate = {
  profileKey: string;
  stateCode: string;
  identities: Array<{ name: string; city: string; postalCode: string }>;
};

export type BillingIdentityLink = {
  npi: string;
  sourceUrl: string;
  matchBasis: 'Exact organization name, city, and ZIP'
    | 'Reciprocal CMS and USFA source identity'
    | 'Exact fire organization name and practice address'
    | 'CMS registered DBA and public agency ambulance record';
  corroborationUrl?: string;
};

const keyPart = (value: string) =>
  value.normalize('NFKD').toUpperCase().replace(/[^A-Z0-9]/g, '');

function identityKey(stateCode: string, name: string, city: string, postalCode: string) {
  const zip = postalCode.match(/\d{5}/)?.[0];
  const state = stateCode.trim().toUpperCase();
  const normalizedName = keyPart(name);
  const normalizedCity = keyPart(city);
  return /^[A-Z]{2}$/.test(state) && zip && normalizedName && normalizedCity
    ? [state, normalizedName, normalizedCity, zip].join('|')
    : undefined;
}

/**
 * Cross-reference source identities for billing data only. A match requires an
 * exact organization name, city, and five-digit ZIP, and must be unique in both
 * directions. It does not merge the NPPES identity into operational facts.
 */
export function buildExactBillingIdentityLinks(
  candidates: BillingIdentityCandidate[],
  records: SourceDirectoryRecord[],
): Record<string, BillingIdentityLink> {
  const nppesByAddress = new Map<string, Set<string>>();
  for (const row of records) {
    if (row[1] !== 'NPPES' || row[9] || !/^nppes:\d{10}$/.test(row[0])) continue;
    const key = identityKey(row[3], row[2], row[4], row[5]);
    if (!key) continue;
    const npis = nppesByAddress.get(key) ?? new Set<string>();
    npis.add(row[0].slice(6));
    nppesByAddress.set(key, npis);
  }

  const candidateMatches = new Map<string, Set<string>>();
  const ownersByNpi = new Map<string, Set<string>>();
  for (const candidate of candidates) {
    const matches = new Set<string>();
    for (const identity of candidate.identities) {
      const key = identityKey(candidate.stateCode, identity.name, identity.city, identity.postalCode);
      if (!key) continue;
      for (const npi of nppesByAddress.get(key) ?? []) matches.add(npi);
    }
    for (const npi of matches) {
      const profileKeys = ownersByNpi.get(npi) ?? new Set<string>();
      profileKeys.add(candidate.profileKey);
      ownersByNpi.set(npi, profileKeys);
    }
    candidateMatches.set(candidate.profileKey, matches);
  }

  const links: Record<string, BillingIdentityLink> = {};
  for (const [profileKey, matches] of candidateMatches) {
    if (matches.size !== 1) continue;
    const [npi] = matches;
    if (ownersByNpi.get(npi)?.size !== 1) continue;
    links[profileKey] = {
      npi,
      sourceUrl: 'https://npiregistry.cms.hhs.gov/provider-view/' + npi,
      matchBasis: 'Exact organization name, city, and ZIP',
    };
  }
  return links;
}
