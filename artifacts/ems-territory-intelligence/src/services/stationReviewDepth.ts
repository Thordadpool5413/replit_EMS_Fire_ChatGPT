import review from '../data/stationReviewDepth.json';
import snapshot from '../data/stationWitnesses.json';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import type {LedgerRecord} from './reconciliationRecord';
import {nerisObjectUrl} from './nerisStationCatalog';
import {stationHistorySource} from './stationHistory';
import {stationReviewKey} from './stationReviewKey';

const index: Readonly<Record<string,string>> = review;

export const stationReviewCategories = {
  lead: 'Missing FDID · headquarters lead',
  conflict: 'Verify the operator at a matching headquarters',
} as const;

type StationReviewDepth = {category:string; summary:string; check:string; lead?:string; links?:string[]};
type Witness = {
  stamp:string; fdid:string; name:string; contact:string; form?:string;
  neris?:{id:string;oid:number;text:boolean;same:boolean};
  usfa?:{row:number;same:boolean};
};
const records:Readonly<Record<string,Witness>> = snapshot.records;
const variants:Readonly<Record<string,string>> = {
  punctuation:'The names differ in punctuation or corporate suffix.',
  spacing:'The operator names differ in word spacing.',
  order:'The names reverse the words “fire” and “volunteer”.',
  number:'The names use “1” and “one”.',
};

// Both surfaces use the same dated prompt. A catalog row can help locate a
// roster, but a recent export cannot identify a historical station operator.
function describe(id:string, w:Witness):StationReviewDepth {
  const state = id.slice(0,2);
  const missing = w.stamp.includes('|');
  const summary = [
    'HIFLD contact ' + w.contact + '.',
    missing
      ? 'The station lists no FDID. The normalized name, address, county and phone agree with one USFA headquarters. This is a research lead only.'
      : 'The FDID, address, county and phone agree with one USFA headquarters. The operating name remains unresolved.',
  ];
  if (w.form) summary.push(variants[w.form]);
  const links:string[] = [];
  if (w.neris) {
    summary.push('NERIS ' + w.neris.id + (w.neris.text
      ? ' has matching address text and nine postal digits. Its physical address is unverified.'
      : ' lists the same normalized street, city and ZIP.'));
    links.push(nerisObjectUrl(1,w.neris.oid));
  }
  if (w.usfa) {
    summary.push('USFA station row ' + w.usfa.row + ' lists the same normalized street, city and ZIP.');
    links.push('https://apps.usfa.fema.gov/registry/api/download/station');
  }
  if (w.neris?.same || w.usfa?.same) summary.push('A station label also matches after normalization.');
  if (links.length) summary.push('Catalogs retrieved ' + snapshot.collected + '.');
  const check = missing
    ? 'Find a dated station roster for ' + w.contact + ' naming the operator and FDID. Check for a transfer or shared site.'
    : w.form
      ? 'Compare both spellings with the roster in effect on ' + w.contact + '. Confirm the legal operator and FDID.'
      : 'Who staffed this site on ' + w.contact + '? Check the dated roster and any name change or service agreement.';
  return {
    category:missing ? stationReviewCategories.lead : stationReviewCategories.conflict,
    summary:summary.join(' '),check,
    ...(missing ? {lead:state + '/registry/usfa:' + state + ':' + w.fdid} : {}),
    ...(links.length ? {links} : {}),
  };
}

// Only a review prompt. Never attach this lead to the candidate or route arrays,
// station identity, provider facts, score, ownership or current operations.
export function stationReviewDepth(r: LedgerRecord): StationReviewDepth | undefined {
  const o = r.stationObservation;
  const state = r.sourceState;
  if (!o || !state || o.state !== state || r.stationIdentity || r.routes?.length ||
      r.fundingObservation || !Object.hasOwn(index, r.id)) return;
  const [key, fdid] = index[r.id].split('|');
  const w = records[r.id];
  if (!w || w.stamp !== index[r.id] || w.fdid !== (fdid || o.reportedFdid.trim()) ||
      w.name !== o.name || o.archiveCollectionDate !== snapshot.collected ||
      o.sourceUrl !== stationHistorySource + '/' + r.id.split('/')[1] ||
      stationReviewKey(r) !== key) return;
  if (fdid) {
    if (r.status !== 'identity_unresolved' || r.candidates?.length || r.stationReviewGap ||
        o.reportedFdid.trim() || !/^[-A-Z0-9.]+$/.test(fdid)) return;
  } else {
    const candidate = r.candidates?.[0];
    if (r.status !== 'identity_conflict' || r.stationReviewGap !== 'operator' ||
        r.candidates?.length !== 1 || candidate?.state !== state || !o.reportedFdid.trim() ||
        candidate.route !== 'registry/usfa:' + state + ':' + o.reportedFdid.trim()) return;
  }
  return describe(r.id,w);
}

type StationCheck = {topic:'Station review';value:string;question:string;source:{label:string;date:string;url:string}};

// Strict native USFA lookup only. Do not traverse site aliases, infer identity
// from a name, or send review rows through evidence, scoring or mutation APIs.
const byUsfa = new Map<string,string[]>();
for (const [id,w] of Object.entries(records)) {
  const [,lead] = w.stamp.split('|');
  if (w.stamp !== index[id] || (lead && lead !== w.fdid) ||
      !/^[A-Z]{2}\/\d+$/.test(id) || !/^[-A-Z0-9.]+$/.test(w.fdid)) continue;
  const key = 'usfa:' + id.slice(0,2) + ':' + w.fdid;
  byUsfa.set(key,[...(byUsfa.get(key) ?? []),id]);
}

export function stationChecks(ref:ProviderProfileRef):StationCheck[] {
  if (ref.source !== 'registry' || !/^[A-Z]{2}$/.test(ref.state) || !ref.id.startsWith('usfa:' + ref.state + ':')) return [];
  return (byUsfa.get(ref.id) ?? []).map(id => {
    const w = records[id];
    const review = describe(id,w);
    return {
      topic:'Station review',
      value:'Unresolved research · ' + id + ' · ' + w.name + ' · ' + review.summary,
      question:review.check,
      source:{label:'HIFLD historical station archive',date:snapshot.collected,url:stationHistorySource + '/' + id.split('/')[1]},
    };
  });
}
