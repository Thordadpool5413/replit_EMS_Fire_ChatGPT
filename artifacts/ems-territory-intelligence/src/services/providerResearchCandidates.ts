import {heldSourceReview} from './heldSourceReview';
import type {LedgerRecord} from './reconciliationRecord';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import {fetchCompressedCatalogJson} from './providerCatalogAssets';

export type ResearchCandidate={reviewQuestion?:string;dataset:string;label:string;section:string;row:LedgerRecord};
export type ResearchCandidateEdition={schemaVersion:1;state:string;records:ResearchCandidate[];byRoute:Record<string,number[]>};
const held=new Set(['identity_unresolved','identity_conflict','ambiguous','review_required']);
export function isResearchCandidate(row:LedgerRecord){return held.has(row.status)&&!row.routes?.length&&!!row.candidates?.length;}
export function researchCandidatesFor(edition:ResearchCandidateEdition,ref:ProviderProfileRef):ResearchCandidate[]{
 if(edition.schemaVersion!==1||edition.state!==ref.state||!Array.isArray(edition.records)||!edition.byRoute)throw Error('Unexpected account research source edition');
 const route=ref.source+'/'+ref.id,indices=edition.byRoute[route]??[];
 if(!Array.isArray(indices))throw Error('Unexpected account research routes');
 const result:ResearchCandidate[]=[];
 for(const i of new Set(indices)){
  const record=edition.records[i];
  if(!Number.isSafeInteger(i)||!record||!isResearchCandidate(record.row)||!record.row.candidates?.some(c=>c.state===ref.state&&c.route===route))throw Error('Unexpected account research source binding');
  result.push(record);
 }
 return result;
}
const editions=new Map<string,Promise<ResearchCandidateEdition>>();
export async function loadProviderResearchCandidates(ref:ProviderProfileRef){
 if(!/^[A-Z]{2}$/.test(ref.state))throw Error('Invalid account research state');
 let pending=editions.get(ref.state);
 if(!pending){
  pending=fetchCompressedCatalogJson((import.meta.env?.BASE_URL??'/')+'data/providers/reconciliation-research-'+ref.state+'.json.gz',{signal:AbortSignal.timeout(20000)}).then(value=>value as ResearchCandidateEdition).catch(e=>{editions.delete(ref.state);throw e;});
  editions.set(ref.state,pending);
 }
 return researchCandidatesFor(await pending,ref);
}
export const researchLimitation='Unconfirmed candidate relationship, including possible conflicting identities. Source facts describe the original record, not this account. Do not count as current provider inventory, operations, claims, funding, purchasing authority or a qualified opportunity.';
export function researchTopic(candidate:ResearchCandidate):string{
 const d=candidate.dataset;
 return d==='historical-stations'?'Stations':d.startsWith('funding-')?'Funding':d==='organization-billing'||d==='wa-rates'?'Billing':d==='official-enrollment'||d==='official-credential'?'Registry':'Operations';
}
export function researchSection(candidate:ResearchCandidate,mode:'public'|'saved'){
 const topic=researchTopic(candidate);
 if(topic==='Stations')return mode==='saved'?'operations':'stations';
 if(topic==='Billing'||candidate.dataset==='official-enrollment')return mode==='saved'?'medicare':'claims';
 if(topic==='Funding')return 'equipment';
 if(topic==='Operations')return 'operations';
 return mode==='saved'?'evidence':'sources';
}
export function researchCandidateSummary(candidate:ResearchCandidate){
 const {row:r}=candidate,topic=researchTopic(candidate),o=r.otherFundingObservation,e=r.eligibilityObservation;
 const subject=r.label??r.stationObservation?.name??r.stateEmsObservation?.recipient??r.paObservation?.applicantName??o?.record.recipient??r.contactObservation?.contact.agency??r.billingReference?.npi??r.id;
 const date=r.stationObservation?.archiveCollectionDate??r.fundingObservation?.observedOn??r.stateEmsObservation?.observedOn??r.paObservation?.retrievedAt??(e?.kind==='enrollment'?e.extractDate:e?.observedOn)??r.waRateObservation?.observedOn??r.contactObservation?.contact.date??r.billingReference?.medicare?.checked??(o?.kind==='federal-contract'?o.snapshotThroughDate:o?.editionDate)??'Source date not reported';
 const operational=r.operationalObservation;
 // NFIRS retains its source URL directly; both NERIS editions retain it in provenance.
 const operationalUrl=operational?.kind==='nfirs-incidents'?operational.sourceUrl:operational?.provenance.sourceUrl;
 const url=r.stationObservation?.sourceUrl??r.fundingObservation?.sourceUrl??r.stateEmsObservation?.sourceUrl??e?.sourceUrl??r.waRateObservation?.sourceUrl??r.contactObservation?.sourceUrl??operationalUrl??(r.billingReference?'https://npiregistry.cms.hhs.gov/provider-view/'+r.billingReference.npi:o?.kind==='federal-contract'?'https://www.usaspending.gov/award/'+encodeURIComponent(o.record.id):o?.editionUrl)??(r.paObservation?'https://www.fema.gov/openfema-data-page/public-assistance-grant-award-activities-v2':'');
 const question=topic==='Stations'?'Is this historical station associated with your organization, and what is its current operating and apparatus assignment?':topic==='Funding'?'Does this reported award or project relate to your organization, and who owns the current funding, procurement and deployment decisions?':topic==='Billing'?'Is this billing or rate-setting organization associated with your operation, and what is its actual role?':topic==='Registry'?'Does this reported enrollment or credential belong to your organization, and is its scope current?':'Does this source record relate to your organization, and what is its current scope?';
 const review=heldSourceReview(r);
 const sourceDetails=[review?.detail?.summary,candidate.reviewQuestion&&review?.detail?.check!==candidate.reviewQuestion&&review?.detail?.check,review?.uei&&'Recipient UEI '+review.uei+' · operating beneficiary unconfirmed',r.stationObservation&&[r.stationObservation.name,r.stationObservation.street,r.stationObservation.city,r.stationObservation.reportedFdid].filter(Boolean).join(' · '),r.fundingObservation&&'Award '+r.fundingObservation.awardNumber,r.stateEmsObservation?.purpose,r.paObservation?.projectTitle,o?.kind==='federal-contract'?o.record.description:o?.record.purpose,r.billingReference&&'NPI '+r.billingReference.npi,e?.kind==='enrollment'&&'Reported NPI '+e.values.NPI].filter(Boolean);
 return {subject,topic,question:candidate.reviewQuestion??review?.question??question,source:{label:candidate.label,date,url},detail:['Research candidate only',subject,...sourceDetails,'Original record '+r.id,'Reported source geography: '+(r.sourceState??'Not reported')+(r.sourceCounty?' / '+r.sourceCounty:''),'Relationship status: '+r.status,'Reason: '+r.reason,'Candidate destinations: '+(r.candidates??[]).map(c=>c.state+'/'+c.route).join('; '),researchLimitation].join(' · ')};
}
