import { validNpiChecksum } from './registryIdentity.mjs';
import manual from '../artifacts/ems-territory-intelligence/src/data/reviewedOperatingProviderIdentities.json' with { type: 'json' };
import national from '../artifacts/ems-territory-intelligence/src/data/nationalAmbulanceReconciliation.json' with { type: 'json' };

const nameKey = value => typeof value === 'string' ? value.trim().toUpperCase() : '';
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
const sha = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const publicHttps = value => {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password && !url.port; }
  catch { return false; }
};

/**
 * Exact reviewed standalone organization identity, not a name matcher,
 * licensing certificate or automatic saved-account import. The original
 * national operating cohort was already reconciled with retained NPPES DBA,
 * Medicare emergency ambulance activity and canonical collision checks.
 * Its billing-only cohort is deliberately excluded.
 */
export function createReviewedOperatingIdentityIndex(individual, edition) {
  if (individual?.schemaVersion !== 1 || !Array.isArray(individual.records) ||
      edition?.schemaVersion !== 1 || !validDate(edition.nppesEdition) ||
      !Number.isInteger(edition.medicareYear) ||
      !sha(edition.sourceReportSha256?.otherNames) ||
      !sha(edition.sourceReportSha256?.reciprocalPhone) ||
      Object.keys(edition.states ?? {}).length !== 51 || !edition.operating || !edition.billing) {
    throw new Error('Invalid reviewed operating identity source contract');
  }
  const states = new Set(Object.keys(edition.states));
  const billingOnly = new Set(Object.values(edition.billing).flat().map(row => row.npi));
  const byNpi = new Map();
  function add(row) {
    if (!states.has(row.state) || !validNpiChecksum(row.npi) || !nameKey(row.legalName) ||
        billingOnly.has(row.npi) || byNpi.has(row.npi)) {
      throw new Error('Conflicting or invalid reviewed standalone operating identity: ' + row.npi);
    }
    byNpi.set(row.npi, Object.freeze(row));
  }
  for (const row of individual.records) {
    if (!validDate(row.reviewedOn) || !/^3416[A-Z0-9]{6}$/.test(row.taxonomy) ||
        !Array.isArray(row.nativeEvidence) || row.nativeEvidence.length < 2 ||
        !row.nativeEvidence.includes('NPPES:' + row.npi) ||
        !Array.isArray(row.evidenceUrls) || new Set(row.evidenceUrls).size < 2 ||
        !row.evidenceUrls.every(publicHttps) ||
        !row.evidenceUrls.includes('https://npiregistry.cms.hhs.gov/provider-view/' + row.npi) ||
        !nameKey(row.basis)) throw new Error('Incomplete reviewed individual operating identity: ' + row.npi);
    add({state:row.state,npi:row.npi,legalName:row.legalName,sourceKind:'individual-native-review',
      reviewedOn:row.reviewedOn,basis:row.basis});
  }
  for (const [state, rows] of Object.entries(edition.operating)) {
    if (!Array.isArray(rows) || rows.length !== edition.states[state]?.confirmedOperating) {
      throw new Error('Reviewed national operating population mismatch: ' + state);
    }
    for (const row of rows) {
      if (!nameKey(row.serviceName) || !Number.isInteger(row.sourceRow) || row.sourceRow < 1 ||
          !/^\d{5}$/.test(row.countyFips)) {
        throw new Error('Missing original DBA source locator: ' + row.npi);
      }
      add({state,npi:row.npi,legalName:row.legalName,serviceName:row.serviceName,
        sourceKind:'national-dba-review',reviewedOn:edition.nppesEdition,
        sourceRow:row.sourceRow,sourceReportSha256:edition.sourceReportSha256.otherNames,
        basis:'Existing national operating review: exact retained NPPES DBA and corroborating ambulance evidence; no new geography or current licensure inferred.'});
    }
  }
  for (const state of states) {
    if ((edition.operating[state]?.length ?? 0) !== edition.states[state].confirmedOperating) {
      throw new Error('Incomplete reviewed national operating population: ' + state);
    }
  }
  return byNpi;
}
const reviewed = createReviewedOperatingIdentityIndex(manual,national);

export function reviewedOperatingProviderIdentity(state,npi,legalName) {
  const row = typeof npi === 'string' ? reviewed.get(npi) : undefined;
  return row && row.state === state && nameKey(row.legalName) === nameKey(legalName) ? row : undefined;
}
export function reviewedOperatingProviderDisplayName(review,name) {
  return !!review && !!nameKey(name) &&
    (nameKey(name) === nameKey(review.legalName) || (!!review.serviceName && nameKey(name) === nameKey(review.serviceName)));
}
export function reviewedOperatingProviderIdentities() { return [...reviewed.values()]; }
