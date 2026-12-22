import type {LedgerRecord} from './reconciliationRecord';

type Evidence=Pick<LedgerRecord,'status'|'candidates'|'otherFundingObservation'|'routes'>;
export const resolutionLabels={
 geography:'Verify location',conflict:'Resolve conflicting identities',compare:'Compare candidate providers',
 eligibility:'Check eligibility',recipient:'Identify the purchaser and end user',operator:'Find the operating provider',
};
export type Resolution=keyof typeof resolutionLabels;

export const candidateLabels={none:'No candidate',one:'One candidate to check',many:'Several candidates to compare'};
export type CandidateGroup=keyof typeof candidateLabels;
export function candidateGroup(row:Pick<Evidence,'candidates'>):CandidateGroup{
 const n=row.candidates?.length??0;
 return n===0?'none':n===1?'one':'many';
}
export function resolutionFor(row:Evidence):Resolution|undefined{
 switch(row.status){
  case 'geography_unresolved':return 'geography';
  case 'identity_conflict':return 'conflict';
  case 'ambiguous':return 'compare';
  case 'review_required':return 'eligibility';
  case 'identity_unresolved':
   if(row.otherFundingObservation?.kind==='federal-contract')return 'recipient';
   return row.candidates?.length?'compare':'operator';
  default:return undefined;
 }
}
export function resolutionQuestion(dataset:string,row:Evidence){
 const step=resolutionFor(row);
 if(!step)return;
 const specific=step==='conflict'&&dataset==='historical-stations'?
  'Which department operated the station on the archive date? Compare the original fire department ID, station address and operating dates. A single candidate can still have a conflicting identity.':
  step==='geography'?'Which physical address and county are documented for this site? Keep existing account links and verify any mailing address separately.':
  step==='recipient'?'Who placed this order and where was it delivered? Match the purchase order and receiving record. A contract recipient may be the supplier.':
  step==='conflict'?'Which dated source identifier resolves the conflicting assignments? Preserve both records until the conflict is resolved.':
  step==='compare'?'Which candidate has the original identifier and matching operating site? Check the name, jurisdiction and date against each candidate.':
  step==='eligibility'?'Does the source cover this operator, period and activity? Document the applicable eligibility rule before linking.':
  dataset==='historical-stations'?'Which department operated this station on the archive date? Confirm the station identifier and current operator independently.':
  dataset==='archive-contacts'?'Which organization has the retained identifier? Confirm the current role before using any archived contact.':
  dataset.startsWith('funding-')?'Which recipient received this award and which department used it? Confirm the award identifier, purchasing authority and end user.':
  /billing|enrollment|practice|wa-|credential/.test(dataset)?'Which operating location and provider does this identifier represent? A billing entity alone cannot establish the operator.':
  'Which department and reporting period match the original identifier? Check a dated roster before linking.';
 return {step,title:resolutionLabels[step],question:specific};
}

export function equipmentFollowUp(kind:'excluded'|'contract-recipient'|'identity-review',families:readonly string[]){
 if(kind==='excluded')return [];
 const questions=[kind==='contract-recipient'?'Who purchased the product from the contract recipient? Obtain the order and ship-to record.':
  'Who received the award, controlled purchasing and took delivery? Verify the award number and receiving record.'];
 for(const family of new Set(families)){
  const question=family==='aed'?'Which AED units reached which sites? Separate cabinets, pads, batteries and program costs.':
   family==='monitor'?'Which monitors were received? Check model, fleet assignment, trade-ins and service dates.':
   family==='cpr'?'Which mechanical CPR devices were accepted? Separate devices from mounts, training and supplies.':
   family==='ventilator'?'Which transport ventilators were delivered? Confirm model, operating unit and maintenance terms.':undefined;
  if(question)questions.push(question);
 }
 return questions;
}

// Compare only the original, state-qualified FDID. Never infer a department
// from an address candidate or strip the leading zeroes from an identifier.
export const stationReviewLabels={
 sameId:'Same FDID, operator unresolved',
 differentId:'Different FDID or registry system',
 noId:'No historical FDID',
};
export type StationReview=keyof typeof stationReviewLabels;
export function stationReview(row:Pick<LedgerRecord,'stationObservation'|'status'|'candidates'>):StationReview|undefined{
 const site=row.stationObservation;
 if(!site||row.status!=='identity_conflict'||row.candidates?.length!==1)return;
 const fdid=site.reportedFdid?.trim();
 if(!fdid)return 'noId';
 const target=row.candidates[0];
 return target.state===site.state&&target.route==='registry/usfa:'+site.state+':'+fdid?'sameId':'differentId';
}

/** A candidate is a review lead only. Never feed this list into verified counts. */
export function singleProfileCandidates<T extends Pick<Evidence,'status'|'routes'|'candidates'>>(rows:readonly T[],state:string,route:string){
 return rows.filter(row=>{
  const candidate=row.candidates?.[0];
  return !row.routes?.length && row.candidates?.length===1 && candidate?.state===state &&
    candidate.route===route && (row.status==='identity_conflict'||row.status==='identity_unresolved'||
      row.status==='ambiguous'||row.status==='review_required'||row.status==='geography_unresolved');
 });
}

export function profileReviewRows<T extends Evidence>(rows:readonly T[],state:string,route:string){
 return rows.filter(row=>!row.routes?.length && !!resolutionFor(row) &&
   row.candidates?.some(c=>c.state===state && c.route===route));
}

export function unmatchedResearch<T extends Evidence & {id:string;label?:string;sourceState?:string;sourceCounty?:string;sourceCountyReported?:string}>(rows:readonly T[],state:string,search:string,extra:(r:T)=>string[] = ()=>[]){
 const terms=search.trim().toLowerCase().split(/\s+/);
 if(search.trim().length<3||!state||state==='all')return [];
 return rows.filter(row=>{
  if(row.sourceState!==state||row.routes?.length||row.candidates?.length||!resolutionFor(row))return false;
  const text=[row.id,row.label,row.sourceCounty,row.sourceCountyReported,...extra(row)].join(' ').toLowerCase();
  return terms.every(term=>text.includes(term));
 });
}
