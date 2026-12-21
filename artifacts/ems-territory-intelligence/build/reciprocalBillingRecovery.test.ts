import test from 'node:test';
import assert from 'node:assert/strict';
import {loadNativeBillingPairs,reviewReciprocalBilling,reciprocalBillingPairCount,type NativeBillingPair} from './reciprocalBillingRecovery';
import type {SourceDirectoryRecord} from '../src/services/nationalSourceDirectory';
const npi='1003006180',target='FDID:FL:1';
const pair:NativeBillingPair={
 key:'NPI:'+npi,donorPrimaryKey:target,state:'FL',primaryName:'Example Fire Department',donorOriginalName:'Example Fire Department',
 nativeCountyBinding:{countyFips:'12009'},nameBasis:{rule:'normalized-complete-native-name',cmsNameField:'legal-name',cmsNativeName:'Example Fire Department',usfaNativeName:'Example Fire Department'},
 reciprocalPhoneOwners:{cmsType2AmbulanceOrganizations:1,usfaNativeDepartments:1},
 cmsNativeRecord:{npi,name:'Example Fire Department',native:{NPI:npi,'Entity Type Code':'2','Healthcare Provider Taxonomy Code_1':'3416L0300X'},primaryAddress:{state:'FL',city:'Example',postalCode:'32937',country:'US'}},
 usfaNativeRecord:{sourceRowNumber:1,native:{'HQ state':'FL',FDID:'1','Fire dept name':'Example Fire Department','HQ city':'Example','HQ zip':'32937'}},
};
const nppes:SourceDirectoryRecord=['nppes:'+npi,'NPPES','Example Fire Department','FL','Example','32937','12009','','','','',''];
const usfa:SourceDirectoryRecord=['usfa:FL:1','USFA','Example Fire Department','FL','Example','32937','12009','','','','',''];
const input={pair,nppes,usfa,target:{name:'Example Fire Department',county:'12009',route:'registry/usfa:FL:1'},activeNppesName:'Example Fire Department',hasRetainedPayer:true,positiveMedicaid:false,medicare:{state:'FL',groundEmergency2024:true},targetPairCount:1,existingSame:false,reserved:false};
test('exact native identity and ground payer proof can recover an empty billing-only relationship',()=>{
 assert.deepEqual(reviewReciprocalBilling(input),{npi,state:'FL',target,nameRule:'normalized-complete-native-name',payerBasis:'ground-emergency-medicare',status:'linked',route:{state:'FL',route:'registry/usfa:FL:1'}});
 assert.equal(reviewReciprocalBilling({...input,medicare:undefined,positiveMedicaid:true}).payerBasis,'positive-medicaid-land-taxonomy');
 assert.equal(reviewReciprocalBilling({...input,medicare:undefined,positiveMedicaid:true}).status,'linked');
});
test('unsupported and conflicting relationships never become verified billing links',()=>{
 assert.equal(reviewReciprocalBilling({...input,hasRetainedPayer:false}).status,'no-retained-payer');
 assert.equal(reviewReciprocalBilling({...input,existingSame:true,reserved:true}).status,'existing-relationship');
 assert.equal(reviewReciprocalBilling({...input,reserved:true}).status,'conflicting-relationship');
 assert.equal(reviewReciprocalBilling({...input,targetPairCount:2}).status,'conflicting-relationship');
 assert.equal(reviewReciprocalBilling({...input,target:{...input.target,county:'12011'}}).status,'county-unconfirmed');
 assert.equal(reviewReciprocalBilling({...input,medicare:{state:'GA',groundEmergency2024:true},positiveMedicaid:true}).status,'payer-scope-review');
 assert.equal(reviewReciprocalBilling({...input,activeNppesName:'Other legal organization'}).status,'source-identity-mismatch');
 assert.equal(reviewReciprocalBilling({...input,target:{...input.target,route:'registry/usfa:FL:2'}}).status,'target-unavailable');
 assert.equal(reviewReciprocalBilling({...input,pair:{...pair,nameBasis:{...pair.nameBasis,rule:'explicit-government-owner-and-fire-agency'}}}).status,'name-scope-review');
});
test('native identity archive preserves every pinned source pair',async()=>{
 const pairs=await loadNativeBillingPairs();
 assert.equal(pairs.length,reciprocalBillingPairCount);
 assert.equal(new Set(pairs.map(p=>p.key)).size,reciprocalBillingPairCount);
});
