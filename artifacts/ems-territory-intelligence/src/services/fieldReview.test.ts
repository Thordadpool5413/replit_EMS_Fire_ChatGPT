import test from 'node:test';
import assert from 'node:assert/strict';
import {checkedReviewRows,fieldReviewRows,reviewKey} from './fieldReview';
import type {DirectoryProvider} from './providerCatalog';
import {classifyProviderServices} from './providerServiceClassification';

const p:DirectoryProvider={name:'Example',city:'Example',county:'12009',zip:'32937',kind:'fire',
 ref:{state:'FL',source:'registry',id:'usfa:FL:1'},address:'1 Example Rd',serviceClassification:classifyProviderServices([]),
 otherPlaces:[{county:'12095',city:'Other',basis:'Station'}],countyConflict:{registry:'12001',streetMatch:'12003'}};
const key=reviewKey(p);
const record={billingNpis:['1023182417'],medicareTransportNpis:['1023182417'],namedLeadership:true,sourcedCurrentDeviceRows:0,datedInventoryObservationRows:0};
const facts={[key]:record};
const presence={[key]:['brief.identity','brief.equipment','brief.funding','brief.stations']};

test('review uses one provider per scope and excludes disputed-only counties',()=>{
 const rows=(county?:string)=>fieldReviewRows('FL',county,[p],facts,presence);
 assert.equal(rows('12009').length,1);
 assert.equal(rows('12095').length,1);
 assert.equal(rows('12001').length,0);
 assert.equal(rows('01001').length,0);
 const flags=rows()[0].flags;
 assert.ok(flags.billing&&flags.transport&&flags.stations&&flags.lifecycle&&flags.funding&&flags.leaders&&flags.location);
 assert.deepEqual(p.serviceClassification?.transport,[]);
 assert.equal(fieldReviewRows('FL',undefined,[{...p,county:'',otherPlaces:[]}])[0].flags.unassigned,true);
});
test('absent inputs stay unavailable and independent categories continue',()=>{
 const unavailable=fieldReviewRows('FL',undefined,[{...p,serviceClassification:undefined}],facts,presence)[0].flags;
 assert.equal(unavailable.billing,undefined);
 assert.equal(unavailable.transport,undefined);
 assert.equal(unavailable.equipment,true);
 const partial=fieldReviewRows('FL',undefined,[p],facts)[0].flags;
 assert.equal(partial.lifecycle,undefined);
 assert.ok(partial.billing);
 const dated=fieldReviewRows('FL',undefined,[p],undefined,{[key]:[...presence[key],'lifecycleDate']})[0].flags;
 assert.equal(dated.lifecycle,false);
 assert.equal(dated.billing,undefined);
});
test('retained evidence must cover the exact state directory and billing identities',()=>{
 assert.equal(checkedReviewRows('FL',[p],'eligibility',facts),facts);
 assert.equal(checkedReviewRows('FL',[p],'presence',presence),presence);
 for(const raw of [{},{other:record},{[key]:{...record,billingNpis:[]}},{[key]:{...record,datedInventoryObservationRows:1}}]){
  assert.throws(()=>checkedReviewRows('FL',[p],'eligibility',raw));
 }
 assert.throws(()=>checkedReviewRows('GA',[p],'presence',presence));
 assert.throws(()=>checkedReviewRows('FL',[p,p],'presence',presence));
 assert.throws(()=>checkedReviewRows('FL',[p],'presence',{[key]:['brief.equipment']}));
});
