import {projectFederalTransactionHistory} from '../src/services/federalTransactionLifecycle';
import {readFileSync} from './directBuildReads';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {federalRetainedFields,nativeContractId,parseFederalAwardDetailEdition,type RetainedFederalAwardDetail,type FederalAwardDetailEdition,type FederalCountyConflict,type AnnualContractObservation} from '../src/services/retainedFederalAwardDetail';

const read=(path:string)=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const snapshot=read('../public/data/national-aed-procurement.json') as {schemaVersion:number;source:string;byState:Record<string,{awards:{id:string;recipient:string;county:string}[]}>};
const source=read('./data/federal-award-detail-source.json') as {schemaVersion:number;source:string;records:{id:string;sourceUrl:string;observedOn:string;payload:Record<string,unknown>}[]};
const conflicts=read('./data/federal-award-geography-conflicts.json') as {schemaVersion:number;source:string;records:{id:string;originalSnapshotThrough:string;originalState:string;originalRow:{id:string;recipient:string;county:string};observedOn:string;sourceUrl:string;status:string;payload:Record<string,unknown>;providerAssignmentAuthorized:boolean;countyOverwriteAuthorized:boolean}[]};
const heldIds=new Set(conflicts.records.map(r=>r.id));
assert.equal(heldIds.size,conflicts.records.length);
assert.ok(source.records.every(r=>!heldIds.has(r.id)),'Admitted and held award identities overlap');
const annualBytes=readFileSync(new URL('./data/federal-contract-annual-source.json',import.meta.url));
assert.equal(createHash('sha256').update(annualBytes).digest('hex'),'07af26a1f621a708397c72bd8c6ff6254f3b8a2d660a8021fa1de574d22d3ae6');
const annual=JSON.parse(annualBytes.toString('utf8')) as {schemaVersion:number;source:string;records:AnnualContractObservation[]};
assert.equal(annual.schemaVersion,1);assert.equal(annual.source,'USAspending official CSV');
const annualByAward=new Map<string,AnnualContractObservation[]>();
for(const row of annual.records){
 const original=source.records.find(s=>s.id===row.awardId);
 assert.ok((original||heldIds.has(row.awardId))&&row.values.contract_award_unique_key===row.awardId&&row.values.contract_transaction_unique_key===row.nativeTransactionKey,'Unbound annual archive row');
 const group=annualByAward.get(row.awardId)??[];group.push(row);annualByAward.set(row.awardId,group);
}
const transactionSource=read('./data/federal-award-transaction-source.json') as {schemaVersion:number;source:string;histories:{awardId:string}[]};
assert.equal(transactionSource.schemaVersion,1);assert.equal(transactionSource.source,'USAspending');
const transactionByAward=new Map(transactionSource.histories.map(h=>[h.awardId,h]));
assert.equal(transactionByAward.size,transactionSource.histories.length);
const counties=read('../../../scripts/fixtures/census-2026-county-identities.json').counties as {GEOID:string;USPS:string}[];
const stateCodes=new Map(counties.map(c=>[c.USPS,c.GEOID.slice(0,2)])),countyStates=new Map(counties.map(c=>[c.GEOID,c.USPS]));
const retained=new Map<string,{state:string;recipient:string;county:string}>();
assert.equal(snapshot.schemaVersion,1);assert.equal(snapshot.source,'USAspending');
for(const [state,edition] of Object.entries(snapshot.byState))for(const row of edition.awards){
 assert.ok(nativeContractId(row.id)&&!retained.has(row.id),'Duplicate or invalid retained federal contract');
 retained.set(row.id,{state,recipient:row.recipient,county:row.county});
}
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
const string=(v:unknown)=>typeof v==='string'&&v.trim()?v:null;
const number=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v:null;
function geography(v:unknown){
 const loc=obj(v);
 const state=loc.location_country_code==='USA'&&typeof loc.state_code==='string'&&stateCodes.has(loc.state_code)?loc.state_code:null;
 const code=state&&typeof loc.county_code==='string'&&/^\d{3}$/.test(loc.county_code)?(stateCodes.get(state)??'')+loc.county_code:null;
 return {state,city:string(loc.city_name),county:string(loc.county_name),countyFips:code&&countyStates.get(code)===state?code:null};
}
function agency(v:unknown){
 const a=obj(v);return {name:string(obj(a.toptier_agency).name),sub:string(obj(a.subtier_agency).name),office:string(a.office_agency_name)};
}
assert.equal(source.schemaVersion,1);assert.equal(source.source,'USAspending');
assert.ok(transactionSource.histories.every(h=>source.records.some(s=>s.id===h.awardId)),'Unbound transaction history');
assert.equal(conflicts.schemaVersion,1);assert.equal(conflicts.source,'USAspending');
const heldCountyConflicts:FederalCountyConflict[]=conflicts.records.map(c=>{
 const p=c.payload,r=obj(p.recipient),g=geography(r.location),perf=geography(p.place_of_performance),period=obj(p.period_of_performance),prior=retained.get(c.id);
 assert.ok(prior&&nativeContractId(c.id)&&p.generated_unique_award_id===c.id&&p.category==='contract'&&!source.records.some(x=>x.id===c.id),'Conflict must remain outside admitted award pack');
 assert.deepEqual(c.originalRow,snapshot.byState[c.originalState]?.awards.find(x=>x.id===c.id));
 assert.equal(c.originalSnapshotThrough,(snapshot as unknown as {throughDate:string}).throughDate);
 assert.equal(c.originalState,prior.state);assert.equal(r.recipient_name,prior.recipient);
 assert.ok(g.state===prior.state&&g.countyFips&&prior.county&&g.countyFips!==prior.county&&countyStates.get(prior.county)===prior.state);
 assert.equal(c.status,'recipient-county-conflict');assert.equal(c.providerAssignmentAuthorized,false);assert.equal(c.countyOverwriteAuthorized,false);
 return {id:c.id,sourceUrl:c.sourceUrl,observedOn:c.observedOn,originalSnapshotThrough:c.originalSnapshotThrough,originalState:prior.state,originalCountyFips:prior.county,reportedState:g.state,reportedCountyFips:g.countyFips,performanceState:perf.state,performanceCountyFips:perf.countyFips,recipientName:prior.recipient,recipientUei:string(r.recipient_uei),description:string(p.description),obligation:number(p.total_obligation),currentEndDate:string(period.end_date),potentialEndDate:string(period.potential_end_date),payloadSha256:createHash('sha256').update(JSON.stringify(p)).digest('hex'),status:'recipient-county-conflict',...(annualByAward.has(c.id)?{annualObservations:annualByAward.get(c.id)}:{})};
});
const records:RetainedFederalAwardDetail[]=source.records.map(s=>{
 const p=s.payload,prior=retained.get(s.id),r=obj(p.recipient),g=geography(r.location),performance=geography(p.place_of_performance),period=obj(p.period_of_performance),contract=obj(p.latest_transaction_contract_data),award=agency(p.awarding_agency),fund=agency(p.funding_agency);
 assert.ok(prior&&nativeContractId(s.id)&&p.generated_unique_award_id===s.id&&p.category==='contract','Exact retained award identity required');
 assert.equal(r.recipient_name,prior.recipient,'Retained legal recipient differs');
 assert.equal(g.state,prior.state,'Retained recipient state differs');
 // Keep the original snapshot and current detail geography separately; a conflicting
 // source county is not a license to overwrite the original geographic relationship.
 if(prior.county&&g.countyFips)assert.equal(g.countyFips,prior.county,'Retained recipient county differs');
 const fields:RetainedFederalAwardDetail['fields']={
 recipientName:string(r.recipient_name),recipientUei:string(r.recipient_uei),recipientDuns:string(r.recipient_unique_id),recipientId:string(r.recipient_hash),parentRecipientName:string(r.parent_recipient_name),parentRecipientUei:string(r.parent_recipient_uei),
 recipientState:g.state,recipientCity:g.city,recipientCounty:g.county,recipientCountyFips:g.countyFips,performanceState:performance.state,performanceCity:performance.city,performanceCounty:performance.county,performanceCountyFips:performance.countyFips,
 description:string(p.description),contractType:string(p.type_description),dateSigned:string(p.date_signed),performanceStart:string(period.start_date),performanceEnd:string(period.end_date),lastModified:string(period.last_modified_date),
 totalObligation:number(p.total_obligation),totalOutlay:number(p.total_outlay),accountObligation:number(p.total_account_obligation),accountOutlay:number(p.total_account_outlay),baseExercisedOptions:number(p.base_exercised_options),baseAllOptions:number(p.base_and_all_options),subawardCount:number(p.subaward_count),totalSubawardAmount:number(p.total_subaward_amount),
 awardingAgency:award.name,awardingSubAgency:award.sub,awardingOffice:award.office,fundingAgency:fund.name,fundingSubAgency:fund.sub,fundingOffice:fund.office,
 naics:string(contract.naics),naicsDescription:string(contract.naics_description),psc:string(contract.product_or_service_code),pscDescription:string(contract.product_or_service_description),solicitationId:string(contract.solicitation_identifier),competition:string(contract.extent_competed_description),setAside:string(contract.type_set_aside_description),numberOfOffers:string(contract.number_of_offers_received),pricingType:string(contract.type_of_contract_pricing_description)};
 assert.equal(Object.keys(fields).length,federalRetainedFields.length);
 return {id:s.id,sourceUrl:s.sourceUrl,observedOn:s.observedOn,retainedSourceId:'usaspending:'+s.id,relationship:'contract-recipient',payloadSha256:createHash('sha256').update(JSON.stringify(p)).digest('hex'),fields,...(annualByAward.has(s.id)?{annualObservations:annualByAward.get(s.id)}:{}),...(transactionByAward.has(s.id)?{transactionHistory:projectFederalTransactionHistory(transactionByAward.get(s.id),s.id,fields.totalObligation)}:{})};
});
export const federalAwardDetailEdition:FederalAwardDetailEdition=parseFederalAwardDetailEdition({schemaVersion:1,source:'USAspending',retainedContractRows:retained.size,records,heldCountyConflicts});
export const retainedFederalAwardDetailById=new Map(federalAwardDetailEdition.records.map(r=>[r.id,r]));
