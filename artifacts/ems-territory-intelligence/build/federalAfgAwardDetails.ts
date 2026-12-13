import {readFileSync} from './directBuildReads';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import type {OpenFemaAfgEdition} from '../src/services/openFemaAfgAwards';
import {parseFederalGrantEdition,type FederalGrantDetail,type ReviewedFederalGrantPurchase} from '../src/services/retainedFederalGrantDetail';
const read=(file:string)=>JSON.parse(readFileSync(new URL(file,import.meta.url),'utf8'));
const pack=read('./data/federal-afg-award-detail-source.json');
const reviewed=read('./data/federal-afg-purchase-reviews.json') as {schemaVersion:number;records:ReviewedFederalGrantPurchase[]};
assert.equal(reviewed.schemaVersion,1);
const reviewByAward=new Map(reviewed.records.map(x=>[x.awardNumber,x]));
assert.equal(reviewByAward.size,reviewed.records.length);
const counties=read('../../../scripts/fixtures/census-2026-county-identities.json').counties as {GEOID:string;USPS:string}[];
const stateCodes=new Map(counties.map(c=>[c.USPS,c.GEOID.slice(0,2)])),countyStates=new Map(counties.map(c=>[c.GEOID,c.USPS]));
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
const str=(v:unknown)=>typeof v==='string'&&v.trim()?v:null;
const num=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v:null;
const legalName=(v:unknown)=>typeof v==='string'?v.trim().replace(/\s+/g,' ').toUpperCase():'';
function geography(v:unknown){
 const x=obj(v),state=x.location_country_code==='USA'&&typeof x.state_code==='string'&&stateCodes.has(x.state_code)?x.state_code:null;
 const fips=state&&typeof x.county_code==='string'&&/^\d{3}$/.test(x.county_code)?(stateCodes.get(state)??'')+x.county_code:null;
 return {state,county:fips&&countyStates.get(fips)===state?fips:null};
}
export function buildFederalGrantDetails(edition:OpenFemaAfgEdition){
 assert.equal(pack.schemaVersion,1);assert.equal(pack.source,'USAspending');
 const bySource=new Map(edition.records.map(r=>['https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/'+encodeURIComponent(r.id),r]));
 const records:FederalGrantDetail[]=pack.records.map((item:Record<string,unknown>)=>{
  const p=obj(item.payload),r=obj(p.recipient),g=geography(r.location),performance=geography(p.place_of_performance),period=obj(p.period_of_performance),agency=obj(obj(p.awarding_agency).subtier_agency),prior=bySource.get(String(item.femaSourceUrl));
  assert.ok(prior&&prior.programName==='Assistance to Firefighters Grants'&&prior.awardNumber===p.fain&&legalName(prior.vendorName)===legalName(r.recipient_name)&&prior.vendorState===g.state,'Unbound or conflicting original FEMA record');
  assert.ok(p.category==='grant'&&typeof p.generated_unique_award_id==='string'&&agency.name==='Federal Emergency Management Agency'&&Array.isArray(p.cfda_info)&&p.cfda_info.some(x=>obj(x).cfda_number==='97.044'),'Unexpected federal grant program');
  assert.equal(item.operatingProviderVerified,false);assert.equal(item.exceptionClosed,false);
  const review=reviewByAward.get(prior.awardNumber);
  if(review)assert.ok(review.recipient===prior.vendorName&&review.recipientUei===r.recipient_uei,'Reviewed purchase must identify the exact retained award and legal recipient');
  return {id:p.generated_unique_award_id,femaSourceUrl:String(item.femaSourceUrl),sourceUrl:String(item.sourceUrl),observedOn:String(item.observedOn),payloadSha256:createHash('sha256').update(JSON.stringify(p)).digest('hex'),awardNumber:prior.awardNumber,recipient:prior.vendorName,recipientUei:str(r.recipient_uei),recipientDuns:str(r.recipient_unique_id),parentRecipient:str(r.parent_recipient_name),parentUei:str(r.parent_recipient_uei),state:prior.vendorState,recipientCountyFips:g.county,performanceState:performance.state,performanceCountyFips:performance.county,description:str(p.description),startDate:str(period.start_date),endDate:str(period.end_date),lastModifiedDate:str(period.last_modified_date),obligation:num(p.total_obligation),outlay:num(p.total_outlay),accountObligation:num(p.total_account_obligation),accountOutlay:num(p.total_account_outlay),nonFederalFunding:num(p.non_federal_funding),totalFunding:num(p.total_funding),assistanceListing:'97.044',...(review?{reviewedPurchase:review}:{})};
 });
 assert.ok(reviewed.records.every(r=>records.some(x=>x.awardNumber===r.awardNumber&&x.reviewedPurchase)),'Unbound reviewed grant purchase');
 return parseFederalGrantEdition({schemaVersion:1,source:'USAspending',records});
}
