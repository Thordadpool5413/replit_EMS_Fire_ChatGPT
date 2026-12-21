import assert from 'node:assert/strict';
import type {DirectoryProvider} from '../src/services/providerCatalog';
import type {ReviewedStateAwardLink} from '../src/data/stateEmsAwardTypes';
import type {FederalGrantArchiveGroup} from '../src/services/retainedFederalGrantArchive';
import type {OpenFemaAfgRow} from '../src/services/openFemaAfgAwards';

export type ReviewedFemaRecipient=ReviewedStateAwardLink&{awardNumber:string;recipient:string;uei:string;state:string;county:string;city:string;nativeNerisKey:string};
type IdentityIndex={
 canonicalKey:(p:DirectoryProvider)=>string;
 nativeKey:(p:DirectoryProvider)=>string;
 aliases:(state:string,key:string)=>readonly string[];
};
const exactName=(s:string)=>s.trim().replace(/\s+/g,' ').toUpperCase();
const sourcePrefix='https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/';

/** Bind independently reviewed native award records. Never create reviews from
 * names, geography, a unique candidate or a shared UEI. The reviewed provider
 * name is data, not a department-specific matching rule in executable code. */
export function bindReviewedFemaRecipients(state:string,rows:readonly DirectoryProvider[],originals:readonly OpenFemaAfgRow[],archive:ReadonlyMap<string,FederalGrantArchiveGroup>,reviews:readonly ReviewedFemaRecipient[],identity:IdentityIndex){
 const result=new Map<string,ReviewedStateAwardLink>();
 const byAward=new Map<string,OpenFemaAfgRow>();
 for(const o of originals){
  assert.ok(!byAward.has(o.id),'Duplicate original FEMA award');
  byAward.set(o.id,o);
 }
 assert.equal(new Set(reviews.map(r=>r.recordId)).size,reviews.length,'Duplicate reviewed FEMA award');
 for(const r of reviews.filter(x=>x.state===state)){
  assert.ok(/^[A-Z]{2}$/.test(r.state)&&/^\d{5}$/.test(r.county)&&/^[A-Z0-9]{12}$/.test(r.uei)&&/^NERIS:FD\d{8}$/.test(r.nativeNerisKey)&&r.city.trim()&&r.providerName.trim()&&r.method.trim()&&/^\d{4}-\d{2}-\d{2}$/.test(r.reviewedOn),'Invalid reviewed identity evidence');
  assert.ok(r.evidenceUrls.length>=2&&new Set(r.evidenceUrls).size>=2&&r.evidenceUrls.every(u=>{try{const v=new URL(u);return v.protocol==='https:'&&!v.username&&!v.password;}catch{return false;}}),'Missing independent evidence locators');
  const o=byAward.get(r.recordId);
  assert.ok(o&&o.awardNumber===r.awardNumber&&o.vendorName===r.recipient&&o.vendorState===r.state&&o.programName==='Assistance to Firefighters Grants','Reviewed award changed');
  const url=sourcePrefix+r.recordId,g=archive.get(url);
  assert.ok(g&&g.femaSourceUrl===url&&g.awardNumber===r.awardNumber&&g.recipient===r.recipient&&g.state===state&&g.rows.length&&g.rows.every(x=>x.femaSourceUrl===url&&x.recipientState===state&&x.values.award_id_fain===r.awardNumber&&exactName(x.values.recipient_name)===exactName(r.recipient)&&x.values.recipient_uei===r.uei&&x.recipientCountyFips===r.county&&exactName(x.values.recipient_city_name)===exactName(r.city)),'Reviewed recipient identity changed');
  const candidates=rows.filter(p=>identity.canonicalKey(p)===r.providerKey);
  assert.ok(candidates.length&&candidates.every(p=>p.ref.state===state),'Reviewed provider not in exact directory');
  assert.ok(candidates.some(p=>p.county===r.county&&exactName(p.city)===exactName(r.city)&&[p.name,...(p.aliases??[])].some(n=>exactName(n)===exactName(r.providerName))),'Reviewed locality or organization differs');
  // A competing current native route invalidates the review even if the old
  // alias still exists. Do not overwrite a disagreement with a name match.
  assert.ok(rows.filter(p=>p.ref.state===state&&identity.nativeKey(p)===r.nativeNerisKey).every(p=>identity.canonicalKey(p)===r.providerKey),'Reviewed NERIS identity has competing canonical route');
  assert.ok(identity.aliases(state,r.providerKey).includes(r.nativeNerisKey)||candidates.some(p=>identity.nativeKey(p)===r.nativeNerisKey),'Reviewed NERIS corroboration missing');
  const {recordId,providerKey,providerName,reviewedOn,method,evidenceUrls}=r;
  result.set(recordId,{recordId,providerKey,providerName,reviewedOn,method,evidenceUrls});
 }
 return result;
}
