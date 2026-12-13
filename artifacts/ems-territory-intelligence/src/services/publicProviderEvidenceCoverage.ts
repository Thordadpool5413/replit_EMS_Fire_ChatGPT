import {stateFips,fipsState,type RetainedGeographicScope} from './retainedGeographicScope';
import type { ProviderEvidence } from '../data/providerProfileEvidence';

export function publicProviderEvidenceCoverage(evidence?: ProviderEvidence) {
  const equipment = evidence?.equipment ?? [];
  return {
    owned: equipment.filter(row => ['In service reported', 'Service agreement'].includes(row.status) &&
      row.owner && row.quantity !== undefined),
    acquisitions: [...new Set(equipment.flatMap(row => [
      row.lastPurchasedOn ? 'Purchase dated ' + row.lastPurchasedOn : '',
      row.paidOn ? 'Paid ' + row.paidOn : '',
      row.acquiredOn ? 'Acquired ' + row.acquiredOn : '',
    ].filter(Boolean)))],
    datedApprovals: [...new Set(equipment.flatMap(row => row.approvedOn ? [row.approvedOn] : []))],
    payerMix: Boolean(evidence?.payerMix?.length),
    denials: Boolean(evidence?.billingDenials?.length),
    namedPayers: [...new Set(evidence?.billingDenials?.flatMap(row => row.denialPayer ? [row.denialPayer] : []) ?? [])],
  };
}

export type EvidenceCoverageCounts = {
  listings: number;
  owned: number;
  acquisitions: number;
  payerMix: number;
  namedDenials: number;
  withEquipment: number;
  withFunding: number;
  withOperations: number;
  withQuality: number;
  withBilling: number;
  withContacts: number;
  withStations: number;
  withServiceAreas: number;
  withProcurement: number;
};

export type ProviderEvidenceFeed = {
  name: string;
  status: string;
  observedDate: string;
  connection: string;
  attribution: string;
};

export type EvidenceCoverageSnapshot = {
  schemaVersion: 2;
  source: 'Bundled source audit';
  snapshotDate: string;
  coverageScope: string;
  geography: {
    statesAndDistricts: number;
    countyEquivalents: number;
    countyEquivalentsWithListings: number;
    listingRowsWithCountyAssignment: number;
    listingRowsWithoutCountyAssignment: number;
  };
  directory: {
    listingRows: number;
    distinctNativeRecordIds: number;
    listingsBySource: Record<string, number>;
    evidenceMatchStatusCounts: Record<string, number>;
    listingsBySourceByState: Record<string, Record<string, number>>;
    listingsBySourceByCounty: Record<string, Record<string, number>>;
    evidenceMatchStatusByState: Record<string, Record<string, number>>;
    evidenceMatchStatusByCounty: Record<string, Record<string, number>>;
    operatingOrganizationDenominator: null;
    operatingOrganizationLimit: string;
  };
  stations: {
    departmentIdentities: number;
    stationIdentities: number;
    sourceCoordinates: number;
    independentlyVerifiedOperatingStations: number;
    verificationNote: string;
  };
  serviceAreas: {
    documentedRelationships: number;
    completeUniverseMeasured: false;
    note: string;
  };
  sourceInventory: {
    researchDate: string;
    entries: number;
    profileEvidenceIdentityKeys: number;
    attachedFactObservations: number;
    separationNote: string;
  };
  feeds: ProviderEvidenceFeed[];
  national: EvidenceCoverageCounts;
  byState: Record<string, EvidenceCoverageCounts>;
  byCounty: Record<string, EvidenceCoverageCounts>;
};


const coverageFields=['listings','owned','acquisitions','payerMix','namedDenials','withEquipment','withFunding','withOperations','withQuality','withBilling','withContacts','withStations','withServiceAreas','withProcurement'] as const;
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const integer=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const text=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const day=(x:unknown):x is string=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const sum=(xs:number[])=>xs.reduce((a,b)=>a+b,0);
function requireCoverageCounts(x:unknown):asserts x is EvidenceCoverageCounts{
 if(!object(x)||!integer(x.listings)||coverageFields.some(k=>!integer(x[k])||(x[k] as number)>(x.listings as number)))throw Error('Invalid historical listing evidence counts');
}
function checkBreakdown(raw:unknown,listings:number){
 if(!object(raw)||Object.values(raw).some(n=>!integer(n))||sum(Object.values(raw) as number[])!==listings)throw Error('Historical listing breakdown does not reconcile');
}
function sameKeys(a:Record<string,unknown>,b:Record<string,unknown>){
 return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k));
}
/** Certifies internal conservation of a dated retained audit, not the original
 * registries, active providers, or present-day equipment coverage. */
export function parseEvidenceCoverageSnapshot(raw:unknown):EvidenceCoverageSnapshot{
 if(!object(raw)||raw.schemaVersion!==2||raw.source!=='Bundled source audit'||!day(raw.snapshotDate)||!text(raw.coverageScope)||!object(raw.byState)||!object(raw.byCounty)||!object(raw.geography)||!object(raw.directory)||!object(raw.stations)||!object(raw.serviceAreas)||!object(raw.sourceInventory)||!Array.isArray(raw.feeds))throw Error('Invalid historical listing audit');
 const v=raw as unknown as EvidenceCoverageSnapshot,d=v.directory,g=v.geography;
 requireCoverageCounts(v.national);
 if(!sameKeys(v.byState,stateFips)||Object.keys(v.byCounty).length!==g.countyEquivalents||g.statesAndDistricts!==Object.keys(stateFips).length||!integer(g.countyEquivalents)||!integer(g.countyEquivalentsWithListings)||!integer(g.listingRowsWithCountyAssignment)||!integer(g.listingRowsWithoutCountyAssignment))throw Error('Historical listing geography mismatch');
 for(const table of [d.listingsBySourceByState,d.evidenceMatchStatusByState])if(!object(table)||!sameKeys(table,v.byState))throw Error('Historical state breakdown scope mismatch');
 for(const table of [d.listingsBySourceByCounty,d.evidenceMatchStatusByCounty])if(!object(table)||!sameKeys(table,v.byCounty))throw Error('Historical county breakdown scope mismatch');
 checkBreakdown(d.listingsBySource,v.national.listings);checkBreakdown(d.evidenceMatchStatusCounts,v.national.listings);
 const states=new Map<string,EvidenceCoverageCounts[]>();
 for(const [county,counts] of Object.entries(v.byCounty)){
  const state=fipsState.get(county.slice(0,2));
  if(!/^\d{5}$/.test(county)||!state)throw Error('Invalid historical county identifier');
  requireCoverageCounts(counts);
  checkBreakdown(d.listingsBySourceByCounty[county],counts.listings);checkBreakdown(d.evidenceMatchStatusByCounty[county],counts.listings);
  const rows=states.get(state)??[];rows.push(counts);states.set(state,rows);
 }
 for(const [state,counts] of Object.entries(v.byState)){
  requireCoverageCounts(counts);
  checkBreakdown(d.listingsBySourceByState[state],counts.listings);checkBreakdown(d.evidenceMatchStatusByState[state],counts.listings);
  if(coverageFields.some(k=>sum((states.get(state)??[]).map(r=>r[k]))>counts[k]))throw Error('Historical county observations exceed state totals');
 }
 if(coverageFields.some(k=>sum(Object.values(v.byState).map(r=>r[k]))!==v.national[k]))throw Error('Historical state observations do not reconcile nationally');
 if(g.countyEquivalentsWithListings!==Object.values(v.byCounty).filter(r=>r.listings>0).length||sum(Object.values(v.byCounty).map(r=>r.listings))!==g.listingRowsWithCountyAssignment||g.listingRowsWithCountyAssignment+g.listingRowsWithoutCountyAssignment!==v.national.listings||d.listingRows!==v.national.listings||!integer(d.distinctNativeRecordIds)||d.distinctNativeRecordIds>d.listingRows||d.operatingOrganizationDenominator!==null||!text(d.operatingOrganizationLimit))throw Error('Historical listing national conservation failed');
 const s=v.stations,a=v.serviceAreas,i=v.sourceInventory;
 if(![s.departmentIdentities,s.stationIdentities,s.sourceCoordinates,s.independentlyVerifiedOperatingStations,a.documentedRelationships,i.entries,i.profileEvidenceIdentityKeys,i.attachedFactObservations].every(integer)||s.sourceCoordinates>s.stationIdentities||s.independentlyVerifiedOperatingStations>s.stationIdentities||a.completeUniverseMeasured!==false||![s.verificationNote,a.note,i.researchDate,i.separationNote].every(text)||v.feeds.some(f=>!object(f)||![f.name,f.status,f.observedDate,f.connection,f.attribution].every(text)))throw Error('Invalid historical listing context');
 return v;
}
export function selectEvidenceCoverage(snapshot:EvidenceCoverageSnapshot,scope:RetainedGeographicScope):EvidenceCoverageCounts|undefined{
 if(scope.kind==='national')return snapshot.national;
 const key=scope.kind==='state'?scope.state:scope.county;
 const rows=scope.kind==='state'?snapshot.byState:snapshot.byCounty;
 return Object.hasOwn(rows,key)?rows[key]:undefined;
}
export async function loadPublicEvidenceCoverage(signal:AbortSignal,fetcher:typeof fetch=fetch){
 const response=await fetcher((import.meta.env?.BASE_URL??'/')+'data/public-provider-evidence-coverage.json',{signal});
 if(!response.ok)throw Error('Public evidence coverage unavailable');
 return parseEvidenceCoverageSnapshot(await response.json());
}
