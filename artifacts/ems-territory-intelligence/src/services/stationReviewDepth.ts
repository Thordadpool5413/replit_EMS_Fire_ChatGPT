import review from '../data/stationReviewDepth.json';
import type {LedgerRecord} from './reconciliationRecord';
import {stationHistorySource} from './stationHistory';
import {stationReviewKey} from './stationReviewKey';

const index: Readonly<Record<string,string>> = review;

export const stationReviewCategories = {
  lead: 'Missing FDID · headquarters lead',
  conflict: 'Verify the operator at a matching headquarters',
} as const;

type StationReviewDepth = {category:string; summary:string; check:string; lead?:string};

// Only a review prompt. Never attach this lead to the candidate or route arrays,
// station identity, provider facts, score, ownership or current operations.
export function stationReviewDepth(r: LedgerRecord): StationReviewDepth | undefined {
  const o = r.stationObservation;
  const state = r.sourceState;
  if (!o || !state || o.state !== state || r.stationIdentity || r.routes?.length ||
      r.fundingObservation || !Object.hasOwn(index, r.id)) return;
  const [key, fdid] = index[r.id].split('|');
  if (o.sourceUrl !== stationHistorySource + '/' + r.id.split('/')[1] ||
      stationReviewKey(r) !== key) return;
  if (fdid) {
    if (r.status !== 'identity_unresolved' || r.candidates?.length || r.stationReviewGap ||
        o.reportedFdid.trim() || !/^[-A-Z0-9.]+$/.test(fdid)) return;
    return {
      category: stationReviewCategories.lead,
      summary: 'The station lists no FDID. Its normalized operator name, address, county and site phone agree with one USFA headquarters. This is a research lead only.',
      check: 'Find a dated station roster that names the operator and its FDID. Check for a transfer or a shared site before linking.',
      lead: state + '/registry/usfa:' + state + ':' + fdid,
    };
  }
  const candidate = r.candidates?.[0];
  if (r.status !== 'identity_conflict' || r.stationReviewGap !== 'operator' ||
      r.candidates?.length !== 1 || candidate?.state !== state || !o.reportedFdid.trim() ||
      candidate.route !== 'registry/usfa:' + state + ':' + o.reportedFdid.trim()) return;
  return {
    category: stationReviewCategories.conflict,
    summary: 'The FDID, address, county and site phone agree with one USFA headquarters. The operating name remains unresolved.',
    check: 'Compare the dated crew roster and any name change or service agreement. Was the listed operator a separate company, district or predecessor?',
  };
}
