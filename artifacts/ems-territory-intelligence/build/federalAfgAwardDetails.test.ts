import test from 'node:test';
import assert from 'node:assert/strict';
import {federalGrantDetailEdition} from './departmentAwards';
import {selectFederalGrantGeography,parseFederalGrantEdition} from '../src/services/retainedFederalGrantDetail';
test('retained FEMA supplements preserve exact original award, independent geography and distinct financial values',()=>{
 const a=federalGrantDetailEdition.records.find(x=>x.awardNumber==='EMW-2019-FG-01165')!;
 const b=federalGrantDetailEdition.records.find(x=>x.awardNumber==='EMW-2022-FG-00033')!;
 assert.equal(a.recipientUei,'ED75DF3NWSA6');assert.equal(a.recipientDuns,'830218504');
 assert.equal(a.obligation,561332);assert.equal(a.outlay,null);assert.equal(a.accountOutlay,0);
 assert.equal(b.obligation,80818.18);assert.equal(b.outlay,80818.18);
 assert.equal(a.recipientCountyFips,'12111');assert.equal(b.performanceCountyFips,'12111');
 assert.equal(selectFederalGrantGeography(federalGrantDetailEdition,'FL','12111').filter(x=>x.recipient&&x.performance).length,2);
 assert.equal(selectFederalGrantGeography(federalGrantDetailEdition,'FL','12009').length,0);
 assert.throws(()=>parseFederalGrantEdition({...federalGrantDetailEdition,records:[a,a]}));
});

test('exact grant purchase review excludes documented nonmedical expenditure without inventing equipment delivery',()=>{
 const r=federalGrantDetailEdition.records.find(x=>x.awardNumber==='EMW-2022-FG-03891')!;
 assert.equal(r.reviewedPurchase?.opportunityDisposition,'exclude-grant-from-medical-pipeline');
 assert.equal(r.reviewedPurchase?.status,'payment-reported');
 assert.equal(r.reviewedPurchase?.requestedQuantity,45);
 assert.equal(r.reviewedPurchase?.reportedPaymentApproximate,518000);
 assert.equal(r.reviewedPurchase?.evidence.length,4);
 assert.throws(()=>parseFederalGrantEdition({...federalGrantDetailEdition,records:[{...r,reviewedPurchase:{...r.reviewedPurchase,awardNumber:'UNRELATED'}}]}));
});
