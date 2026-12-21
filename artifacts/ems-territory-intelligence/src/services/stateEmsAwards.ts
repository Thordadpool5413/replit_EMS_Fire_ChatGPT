import { retainedAwardReview, retainedAwardMatches } from './retainedStateAwardReview';
import importedRows from '../data/stateEmsAwardRecords.json';
import idahoRows from '../data/idahoEmsAwardRecords.json';
import idahoVehicleRows from '../data/idahoEmsaveVehicleAwardRecords.json';
import idahoFy2027Rows from '../data/idahoEmsaveFy2027AwardRecords.json';
import { reviewedStateAwardLinks } from '../data/stateEmsAwardLinks';
import { reviewedIdahoAwardLinks } from '../data/idahoEmsAwardLinks';
import type { ReviewedStateAwardLink, StateEmsAward } from '../data/stateEmsAwardTypes';
import type { ProviderEvidence, ProviderFundingEvidence } from '../data/providerProfileEvidence';
import { observationKey } from './reconcileProviderEvidence';
import { reviewedOperatingProviderIdentities, reviewedOperatingProviderDisplayName } from '../../../../shared/reviewedOperatingProvider.mjs';

export const stateEmsAwardRecords: readonly StateEmsAward[] = [
  ...importedRows, ...idahoRows, ...idahoVehicleRows, ...idahoFy2027Rows,
] as StateEmsAward[];
export const allReviewedStateAwardLinks = [...reviewedStateAwardLinks, ...reviewedIdahoAwardLinks, ...stateEmsAwardRecords.flatMap(r=>retainedAwardReview(r)??[])];
const packet = {
  label: 'Previously imported Florida award schedule in Baker County packet', date: '2026-02-17',
  url: 'https://www.bakercountyfl.org/board/agenda/CountyCommission_2172026_1.pdf',
};
const priorFlorida: Record<string, { amount: number; localMatch?: number; projectTotal?: number; note: string }> = {
  'row-1': { amount: 117000, localMatch: 13000, projectTotal: 130000, note: 'Previously imported monitor award; same award, not additional funding.' },
  'row-2': { amount: 28509.52, localMatch: 3167.72, projectTotal: 31677.24, note: 'Previously imported AED award; same award, not additional funding.' },
  'row-19': { amount: 25872.19, localMatch: 8620.06, projectTotal: 34492.25, note: 'Discrepancy: prior import recorded match $8,620.06 / total $34,492.25. Live schedule reports $8,624.06 / $34,496.25. No formal amendment established; retain both observations, do not sum.' },
  'row-21': { amount: 3250, note: 'Previously imported AED award; match and project total were not separately captured.' },
  'row-25': { amount: 117000, localMatch: 13000, projectTotal: 130000, note: 'Previously imported monitor award; same award, not additional funding.' },
};

export function stateAwardFunding(row: StateEmsAward, link: ReviewedStateAwardLink, supersededBy: string[] = []): ProviderFundingEvidence {
  const prior = row.documentId === 'FL:sha256:d81ae05dac8db6f1e8384955daaf5e6f7537ce832061751873bd6c23fd42353d' &&
    priorFlorida[row.rowId];
  return {
    evidenceId: row.recordId, documentId: row.documentId, rowId: row.rowId,
    equipmentSource:{recordId:row.recordId,field:'stateEmsObservation.purpose',text:row.purpose,role:'grant-recipient'},
    awardCycle: row.cycle, recipient: row.recipient, awardCode: row.awardCode ?? undefined,
    ...(row.reportedCounty ? { reportedCounty: row.reportedCounty } : {}),
    title: row.program + ' · ' + row.purpose, status: row.status, amount: row.reportedAward,
    amountBasis: row.amountBasis, stateAward: row.stateAward, projectTotal: row.projectTotal,
    ...(row.localMatch !== null ? { localMatch: row.localMatch } : {}),
    matchText: row.matchText, fundingStatus: row.fundingStatus,
    publishedOn: row.publishedOn, awardedOn: row.awardedOn, observedOn: row.observedOn,
    identityReview: link,
    ...(row.supersedes ? { supersedes: row.supersedes } : {}),
    ...(supersededBy.length ? { supersededBy } : {}),
    ...(prior ? { previousReports: [{ ...prior, source: packet }] } : {}),
    basis: `${row.recipient} · ${row.cycle} · ${row.fundingStatus}. ${row.amountBasis}. ` +
      'Award authorization only; expenditure, payment, delivered assets, installed inventory and supplier are not established. ' +
      'Award date and publication date are not reported; the cycle is not a spend-by deadline.' +
      (row.supersedes ? ' Amendment replaces ' + row.supersedes + '; not additive.' : '') +
      (supersededBy.length ? ' Superseded by ' + supersededBy.join(', ') + '; do not count as additional funding.' : '') +
      (row.reportedCounty ? ' Source-listed grant county: ' + row.reportedCounty +
        '; this is not a verified provider headquarters or service territory.' : '') +
      (prior ? ' ' + prior.note : ''),
    source: {
      label: row.program + ' · ' + (row.awardCode ?? row.rowId) + ' · page ' + row.page,
      date: row.publishedOn ?? 'Publication date not reported',
      url: row.sourceUrl + '#page=' + row.page, excerpt: row.excerpt,
    },
  };
}

type ProviderIdentity = { key: string; name: string; aliases?: string[] };
const normalized = (value: string) => value.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
const duplicateContent = (row: StateEmsAward) => observationKey([
  row.state, row.program, row.cycle, row.recipient, row.awardCode, row.purpose, row.status,
  row.fundingStatus, row.reportedAward, row.stateAward, row.localMatch, row.projectTotal,
  row.matchText, row.amountBasis, row.awardedOn,
]);
export type StateAwardCandidate = {
  recordId: string; providerKeys: string[];
  reason: 'review-required' | 'ambiguous-recipient' | 'unmatched-recipient' | 'invalid-review' | 'conflicting-row' | 'invalid-revision';
};

/** Name matches only populate a public review queue. Only a reviewed exact record link can attach. */
export function resolveStateEmsAwards(
  state: string, providers: readonly ProviderIdentity[],
  records: readonly StateEmsAward[] = stateEmsAwardRecords,
  links: readonly ReviewedStateAwardLink[] = allReviewedStateAwardLinks,
) {
  const sourceRecords = records.filter(row => row.state === state);
  const groups = new Map<string, StateEmsAward[]>();
  for (const row of sourceRecords) groups.set(row.recordId, [...(groups.get(row.recordId) ?? []), row]);
  const byProvider: Record<string, ProviderFundingEvidence[]> = {};
  const candidates: StateAwardCandidate[] = [];
  const duplicateRecords: { recordId: string; duplicateOf: string }[] = [];
  const valid = new Map<string, StateEmsAward>();
  for (const [id, rows] of groups) {
    if (new Set(rows.map(observationKey)).size > 1) {
      candidates.push({ recordId: id, providerKeys: [], reason: 'conflicting-row' });
    } else valid.set(id, rows[0]);
  }
  for (const row of valid.values()) {
    const relatedId = row.duplicateOf ?? row.supersedes;
    const related = relatedId && valid.get(relatedId);
    if (relatedId && (!related || relatedId === row.recordId || related.state !== row.state ||
      related.program !== row.program || related.cycle !== row.cycle || related.recipient !== row.recipient ||
      // Require a direct, acyclic relationship; chains need an explicit normalized review.
      related.duplicateOf || related.supersedes || (row.duplicateOf && row.supersedes) ||
      (row.duplicateOf && duplicateContent(row) !== duplicateContent(related)))) {
      candidates.push({ recordId: row.recordId, providerKeys: [], reason: 'invalid-revision' });
      continue;
    }
    if (row.duplicateOf) {
      duplicateRecords.push({ recordId: row.recordId, duplicateOf: row.duplicateOf });
      continue;
    }
    const rowLinks = links.filter(link => link.recordId === row.recordId);
    const reviewed = rowLinks.length === 1 ? rowLinks[0] : undefined;
    const targets = reviewed && providers.filter(provider => provider.key === reviewed.providerKey);
    const stateQualified = !reviewed || !/^(FDID|STATE-EMS):/.test(reviewed.providerKey) ||
      reviewed.providerKey.split(':')[1] === state;
    if (reviewed && retainedAwardMatches(row,reviewed) && stateQualified && targets?.length === 1 && reviewed.providerName === targets[0].name &&
      reviewed.reviewedOn && reviewed.method.trim() && reviewed.evidenceUrls.length &&
      reviewed.evidenceUrls.every(url => /^https:\/\//.test(url))) {
      const replacements = [...valid.values()].filter(next => next.supersedes === row.recordId &&
        next.recipient === row.recipient && next.cycle === row.cycle && next.program === row.program &&
        !next.duplicateOf && !row.supersedes);
      (byProvider[reviewed.providerKey] ??= []).push(stateAwardFunding(row, reviewed, replacements.map(next => next.recordId)));
      continue;
    }
    const name = normalized(row.recipient);
    const keys = [...new Set(providers.filter(provider =>
      [provider.name, ...(provider.aliases ?? [])].some(value => normalized(value) === name)).map(provider => provider.key))];
    candidates.push({
      recordId: row.recordId, providerKeys: keys,
      reason: rowLinks.length ? 'invalid-review' : keys.length > 1 ? 'ambiguous-recipient' : keys.length ? 'review-required' : 'unmatched-recipient',
    });
  }
  return {
    records: sourceRecords, byProvider, candidates, duplicateRecords,
    counters: {
      rows: sourceRecords.length, attached: Object.values(byProvider).flat().length,
      reviewCandidates: candidates.length, duplicates: sourceRecords.length - groups.size + duplicateRecords.length,
    },
  };
}

// Static profile surfaces consume exactly the same reviewed records as the generated directory.
const reviewedIdentities = [...new Map(allReviewedStateAwardLinks.map(link =>
  [link.providerKey, { key: link.providerKey, name: link.providerName }])).values()];
export const reviewedStateAwardEvidence: ProviderEvidence[] = [...new Set(stateEmsAwardRecords.map(row => row.state))].flatMap(state => {
  const resolved = resolveStateEmsAwards(state, reviewedIdentities);
  return Object.entries(resolved.byProvider).map(([registryKey, funding]) => {
    const displayName = reviewedIdentities.find(provider => provider.key === registryKey)!.name;
    // An exact reviewed DBA is a valid directory label, not a replacement
    // for the legal organization name in source-native profile evidence.
    const operating = registryKey.startsWith('NPI:') ? reviewedOperatingProviderIdentities()
      .find(row => row.state === state && row.npi === registryKey.slice(4)) : undefined;
    if (operating && !reviewedOperatingProviderDisplayName(operating, displayName))
      throw Error('Reviewed award display name conflicts with operating identity: ' + registryKey);
    return {registryKey, registryName: operating?.legalName ?? displayName,
      ...(operating?.serviceName ? {reportedNames: [...new Set([operating.legalName,operating.serviceName])]} : {}),
      funding};
  });
});
