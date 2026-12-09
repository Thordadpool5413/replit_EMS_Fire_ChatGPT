import retained from '../../../../scripts/data/evidence/municipal-beneficiary-review-20261208.json';
import type {FederalGrantArchiveRow} from './retainedFederalGrantArchive';

export type MunicipalBeneficiaryReview=typeof retained.records[number];
const reviews=new Map(retained.records.map(r=>[r.nativeTransactionKey,r]));
if(retained.schemaVersion!==1||reviews.size!==retained.records.length)throw Error('Invalid retained municipal beneficiary review edition');
function secureUrl(value:string){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
function bind(row:FederalGrantArchiveRow,r:MunicipalBeneficiaryReview){
 const v=row.values;
 if(row.sourceId!==r.sourceId||row.nativeObservationKey!==r.nativeTransactionKey||v.award_id_fain!==r.awardNumber||v.recipient_uei!==r.recipientUei||v.recipient_name!==r.recipientName||row.recipientState!==r.state||v.federal_action_obligation!==r.signedFederalObligation)throw Error('Municipal beneficiary review source changed: '+r.nativeTransactionKey);
 if(r.providerAssignmentAuthorized!==false||r.activeOpportunityAuthorized!==false||r.decisionSources.length<2||!r.decisionSources.every(secureUrl)||!r.reportedBeneficiaries.length)throw Error('Invalid municipal review authorization');
 const names=new Set<string>();
 for(const b of r.reportedBeneficiaries){
  if(!b.name.trim()||!b.role.trim()||names.has(b.name))throw Error('Invalid named beneficiary');
  names.add(b.name);
  if(b.allocation&&(b.allocation.verifiedPayment!==false||!Number.isFinite(b.allocation.amount)||b.allocation.amount<0||!b.allocation.basis))throw Error('Invalid allocation basis');
 }
 return r;
}
/** The selected original transaction determines scope; never use a name-only join. */
export function municipalBeneficiaryReviews(rows:readonly FederalGrantArchiveRow[]){
 return rows.flatMap(row=>{const review=reviews.get(row.nativeObservationKey);return review?[bind(row,review)]:[];});
}
/** Build invariant: every retained review binds to exactly one native transaction. */
export function assertMunicipalBeneficiaryCoverage(rows:readonly FederalGrantArchiveRow[]){
 const matched=municipalBeneficiaryReviews(rows);
 if(matched.length!==reviews.size||new Set(matched.map(x=>x.nativeTransactionKey)).size!==reviews.size)throw Error('Missing or duplicate retained municipal beneficiary source');
 return {reviews:matched.length,reportedParties:matched.reduce((n,r)=>n+r.reportedBeneficiaries.length,0),providerAssignments:0,activeOpportunities:0};
}
