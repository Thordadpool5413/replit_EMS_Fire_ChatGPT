import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {assertMunicipalBeneficiaryCoverage,municipalBeneficiaryReviews} from './municipalBeneficiaryEvidence';
import {parseFederalGrantArchiveSource,groupFederalGrantArchive,selectFederalGrantArchive} from './retainedFederalGrantArchive';
const original=parseFederalGrantArchiveSource(JSON.parse(readFileSync(new URL('../../build/data/federal-afg-archive-source.json',import.meta.url),'utf8')));
test('all retained municipal reviews bind exactly to original national archive rows without opportunity or provider promotion',()=>{
 assert.deepEqual(assertMunicipalBeneficiaryCoverage(original.records),{reviews:5,reportedParties:7,providerAssignments:0,activeOpportunities:0});
 const matched=municipalBeneficiaryReviews(original.records);
 assert.equal(matched.find(r=>r.state==='MA')?.reportedBeneficiaries.length,3);
 assert.ok(matched.every(r=>r.providerAssignmentAuthorized===false&&r.activeOpportunityAuthorized===false));
 assert.throws(()=>assertMunicipalBeneficiaryCoverage(original.records.filter(r=>r.nativeObservationKey!==matched[0].nativeTransactionKey)));
 const row=original.records.find(r=>r.nativeObservationKey===matched[0].nativeTransactionKey)!;
 assert.throws(()=>municipalBeneficiaryReviews([{...row,values:{...row.values,recipient_uei:'AAAAAAAAAAAA'}}]));
 assert.deepEqual(municipalBeneficiaryReviews([{...row,nativeObservationKey:'unrelated'}]),[]);
});
test('beneficiary review follows independently scoped native recipient or performance geography, never a candidate provider',()=>{
 const originals=new Map(original.records.map(r=>[r.femaSourceUrl,{awardNumber:r.values.award_id_fain,vendorName:r.values.recipient_name,vendorState:r.recipientState}]));
 const edition=groupFederalGrantArchive(original,originals);
 const national=municipalBeneficiaryReviews(selectFederalGrantArchive(edition,'all').flatMap(g=>g.rows));
 assert.equal(national.length,5);
 for(const review of national){
  const row=original.records.find(r=>r.nativeObservationKey===review.nativeTransactionKey)!;
  assert.ok(municipalBeneficiaryReviews(selectFederalGrantArchive(edition,row.recipientState,row.recipientCountyFips??undefined).flatMap(g=>g.rows)).some(r=>r.nativeTransactionKey===review.nativeTransactionKey));
 }
});
