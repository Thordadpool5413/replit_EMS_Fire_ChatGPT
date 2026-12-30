import test from 'node:test';
import assert from 'node:assert/strict';
import {retainedDepth} from './retainedDepth';
import {heldSourceReview,reviewCsv} from './heldSourceReview';
import type {LedgerRecord} from './reconciliationRecord';
import type {ProviderEvidence} from '../data/providerProfileEvidence';
import type {SupplementalEvidence} from './supplementalPublicEvidence';
import type {PublicProviderProfile} from './publicProviderProfile';
import {stationHistorySource} from './stationHistory';
const ref={state:'FL',source:'registry' as const,id:'usfa:FL:07252'};
const source={url:'https://example.test/source',label:'Orange County Fire Rescue department summary',date:'FY2023'};
const evidence=(fields:object)=>({registryKey:'FDID:FL:07252',...fields} as ProviderEvidence);
const extra=(fields:object)=>({credentials:[],...fields} as unknown as SupplementalEvidence);
test('fiscal years require attributable integer volumes and an explicit period',()=>{
 const m={label:'EMS calls',value:0,source};
 const get=(p:object)=>retainedDepth(ref,[],evidence({operations:[{...m,...p}]}));
 assert.deepEqual(get({}).map(f=>f.value),['0','FY2023']);
 for(const change of [{value:-1},{value:1.5},{reportedComparison:'last year'},{label:'Calls received'},
   {source:{...source,date:'2025-09-01'}},{source:{...source,label:'Unrelated report'}}])assert.deepEqual(get(change),[]);
 assert.deepEqual(retainedDepth(ref,[],evidence({registryKey:'FDID:FL:99999',operations:[m]})),[]);
});
test('legal identity stays with the exact NPI and does not imply a current owner',()=>{
 const n={...ref,id:'nppes:1234567890'};
 const p={stateCode:'FL',registryKey:'NPI:1234567890',registryFields:[{label:'Registered name',value:'Test Entity'}],source:{...source,name:'CMS NPPES'}} as PublicProviderProfile;
 assert.deepEqual(retainedDepth(n,[p]).map(f=>f.key),['organization.parent']);
 assert.deepEqual(retainedDepth(ref,[p]),[]);
 assert.deepEqual(retainedDepth(n,[{...p,stateCode:'NY'}]),[]);
 const practice={relationship:'linked_operating_identity',parentNpi:'1234567890',parentState:'FL',sourceKey:'NPI:1234567890:secondary:1',address:{state:'FL',street:'1 Main',city:'Test',zip:'12345'},sourceUrl:source.url,sourceRow:1,parentName:'Test Entity'};
 for(const change of [{relationship:'billing_only'},{crossState:true},{sharedAddressAcrossNpis:true},{parentState:'MI'}])
  assert.deepEqual(retainedDepth(n,[],undefined,extra({practices:[{...practice,...change}]})),[]);
});
test('historical site observations supply neither a staffing agency nor an apparatus count',()=>{
 const s={sourceId:'FL/20',state:'FL',name:'Station',date:'2026-11-26',sourceUrl:stationHistorySource+'/20',providerKey:'FDID:FL:07252',identityBasis:'native_fdid_and_name',measurements:{NUMTRKS:5}};
 const check=(p:object)=>retainedDepth(ref,[],undefined,extra({stationIdentities:[{...s,...p}]}));
 assert.deepEqual(check({}).map(f=>f.key),['operations.station']);
 assert.deepEqual(check({sourceUrl:stationHistorySource+'/21'}),[]);
 assert.deepEqual(check({providerKey:'FDID:FL:00000'}),[]);
});
test('exclude proposals and invalid dates from grant and equipment history',()=>{
 const a={status:'Awarded',amount:400,fiscalYear:2020,title:'Award',source};
 const b={status:'Service agreement',approvedOn:'2021-01-01',serviceEnds:'2021-02-29',warrantyEnds:'2020-12-31',source};
 const facts=retainedDepth(ref,[],evidence({funding:[a,{...a,status:'Applied',fiscalYear:2021},{...a,fiscalYear:2022,supersededBy:['revision']}],
  equipment:[b,{...b,status:'Proposed purchase',serviceEnds:'2023-01-01'},{...b,serviceEnds:'2024-02-29'}]}));
 assert.deepEqual(facts.map(f=>f.value),['FY 2020','2024-02-29']);
});
test('roster matching requires one license and matching care scope',()=>{
 const d={role:'Medical Director',person:{name:'Test'},scope:'Missouri Ground Ambulance credential 314'};
 const r={reportedState:'MO',credential:'314',scope:'ground',street:'11 Main St',observedOn:'2026-10-01',sourceUrl:source.url};
 const check=(credentials:object[])=>retainedDepth({state:'MO',source:'registry',id:'usfa:MO:12345'},[],evidence({registryKey:'FDID:MO:12345',medicalOversight:[d]}),extra({credentials}));
 assert.equal(check([r])[0].key,'medical.base');
 for(const rows of [[r,r],[{...r,scope:'air'}],[{...r,credential:'3141'}]])assert.deepEqual(check(rows),[]);
});
test('the Miami-Dade review requires its license and excludes modeled finances and deployment',()=>{
 const profile={registryKey:'STATE-EMS:FL:license:1312',stateCode:'FL',name:'Miami-Dade County Fire Rescue Department'} as PublicProviderProfile;
 const fl={state:'FL',source:'state-ems' as const,id:'1312'};
 assert.deepEqual(retainedDepth(fl,[profile]).map(f=>f.key),['vehicles.frontline','vehicles.assignment','operations.area','fleet.competitor']);
 assert.deepEqual(retainedDepth({...fl,id:'1313'},[profile]),[]);
});
const femaSourceUrl='https://www.fema.gov/example/one',recipient='Sample',awardNumber='A-1';
const row={sourceId:'FL/8/one',femaSourceUrl,recipientState:'FL',values:{recipient_name:recipient,award_id_fain:awardNumber,recipient_uei:'ABCDEFGHIJKL'}};
const grant=(rows:object[])=>({id:row.sourceId,status:'ambiguous',sourceState:'FL',label:recipient,fundingObservation:{sourceUrl:femaSourceUrl,awardNumber,federalGrantArchive:{awardNumber,state:'FL',recipient,femaSourceUrl,rows}}} as unknown as LedgerRecord);
test('the recipient identifier requires all native records to agree',()=>{
 const r=grant([row]);
 assert.equal(heldSourceReview(r)?.uei,'ABCDEFGHIJKL');
 assert.equal(heldSourceReview({...r,status:'linked'}),undefined);
 assert.equal(heldSourceReview({...r,routes:[{state:'FL',route:'registry/test'}]}),undefined);
 for(const change of [{sourceId:'wrong'},{recipientState:'NY'},{values:{...row.values,recipient_uei:'BBBBBBBBBBBB'}},{values:{...row.values,recipient_name:'Another'}},{values:{...row.values,award_id_fain:'other'}}]){
  assert.equal(heldSourceReview(grant([row,{...row,...change}]))?.task,'conflict');
 }
});
test('CSV exports only open sources, escapes quotes and neutralizes formulas',()=>{
 const r={id:'FL/3',status:'identity_conflict',label:' =HYPERLINK("unsafe")',stationReviewGap:'operator',stationObservation:{},candidates:[{state:'FL',route:'registry/test'}]} as LedgerRecord;
 assert.equal(heldSourceReview(r)?.task,'operator');
 const csv=reviewCsv([r,{...r,id:'excluded',status:'excluded'}]);
 assert.ok(csv.includes("' =HYPERLINK(")&&csv.includes('""unsafe""')&&!csv.includes('excluded'));
 assert.ok(csv.includes('FL/registry/test'));
});
test('Texas DSHS mail cannot establish a medical base or a station',()=>{
 const tx={state:'TX',source:'regional-ems' as const,id:'TX-DSHS:license:123'};
 const record={registryKey:tx.id,stateCode:'TX',name:'Agency',recordedAddress:'123 Mailroom',registryFields:[{label:'Legal name',value:'Legal Agency'},{label:'Operating name',value:'Agency'}],source:{...source,name:'Texas DSHS source roster'}} as PublicProviderProfile;
 assert.deepEqual(retainedDepth(tx,[record]).map(f=>f.key),['organization.parent','organization.relationship']);
 assert.deepEqual(retainedDepth({...tx,id:tx.id+'4'},[record]),[]);
});

test('only the expressly delegated agreement ceiling can supply an approval limit',async()=>{
 const {municipalProcurementDecisions}=await import('../data/municipalProcurementDecisions');
 const agency=municipalProcurementDecisions.find(p=>p.registryKey==='FDID:CA:07090')!;
 const item=agency.procurement![0];
 const get=(procurement:typeof agency.procurement)=>retainedDepth({...ref,state:'CA',id:'usfa:CA:07090'},[],{...agency,procurement})
  .filter(f=>['purchasing.limitAmount','purchasing.currency'].includes(f.key));
 assert.deepEqual(get([item]).map(f=>f.value),['Up to $100,900','USD']);
 assert.ok(get([item]).every(f=>f.scope.includes('one LIFEPAK maintenance agreement')));
 for(const change of [{status:'Proposed' as const},{amount:100901},{details:'Package approval'},{supplier:'Another'},{eventDate:'2025-02-24'}])
  assert.deepEqual(get([{...item,...change} as typeof item]),[]);
 assert.deepEqual(get([item,item]),[]);
});
