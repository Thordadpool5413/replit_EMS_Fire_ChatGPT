import test from 'node:test';
import assert from 'node:assert/strict';
import {bindReviewedFemaRecipients,type ReviewedFemaRecipient} from './reviewedFemaRecipientContract';
import type {DirectoryProvider} from '../src/services/providerCatalog';
import type {FederalGrantArchiveGroup} from '../src/services/retainedFederalGrantArchive';
import type {OpenFemaAfgRow} from '../src/services/openFemaAfgAwards';
const review:ReviewedFemaRecipient={recordId:'test-award-1',awardNumber:'EMW-2025-FG-00001',recipient:'EXAMPLE FIRE DISTRICT',uei:'ABCDEFGHIJK1',state:'MN',county:'27137',city:'EXAMPLE',providerKey:'FDID:MN:69128',providerName:'Example Volunteer Fire Department',nativeNerisKey:'NERIS:FD27137255',reviewedOn:'2026-12-13',method:'Synthetic regression fixture, not evidence for a live award',evidenceUrls:['https://example.org/first','https://example.org/second']};
const original:OpenFemaAfgRow={id:review.recordId,awardNumber:review.awardNumber,vendorState:'MN',vendorName:review.recipient,awardAmount:100,fiscalYear:2025,programName:'Assistance to Firefighters Grants'};
const url='https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/'+review.recordId;
const provider:DirectoryProvider={ref:{state:'MN',source:'registry',id:'usfa:MN:69128'},name:review.providerName,city:'Example',county:review.county,zip:'55801',kind:'fire'};
const identity={canonicalKey:(p:DirectoryProvider)=>p.ref.source==='registry'?p.ref.id.replace(/^usfa:/,'FDID:'):'NERIS:'+p.ref.id,nativeKey:(p:DirectoryProvider)=>p.ref.source==='registry'?p.ref.id.replace(/^usfa:/,'FDID:'):'NERIS:'+p.ref.id,aliases:(_s:string,key:string)=>key===review.providerKey?[review.nativeNerisKey]:[]};
const group:FederalGrantArchiveGroup={femaSourceUrl:url,awardNumber:review.awardNumber,recipient:review.recipient,state:'MN',recipientCountyFips:[review.county],archive:{url:'https://example.org/archive.zip',sha256:'a'.repeat(64),member:'source.csv',fiscalYear:2025,publishedOn:'2026-01-01',workflowRun:1,artifactId:1,sourceRows:1},rows:[{sourceId:review.recordId,femaSourceUrl:url,awardId:'ASST_NON_TEST',nativeObservationKey:'TX-1',sourceRow:2,recipientState:'MN',recipientCountyFips:review.county,performanceState:'MN',performanceCountyFips:review.county,values:{award_id_fain:review.awardNumber,recipient_name:review.recipient,recipient_uei:review.uei,recipient_city_name:review.city}}]};
const bind=(r=review,p=[provider],g=group,o=[original])=>bindReviewedFemaRecipients('MN',p,o,new Map([[url,g]]),[r],identity);
test('reviewed recipient contract accepts non-BJW independently reviewed native identity',()=>{
 const result=bind();
 assert.deepEqual(result.get(review.recordId),{recordId:review.recordId,providerKey:review.providerKey,providerName:review.providerName,reviewedOn:review.reviewedOn,method:review.method,evidenceUrls:review.evidenceUrls});
});
test('unreviewed awards are never promoted by this contract even with same recipient',()=>{
 const o={...original,id:'unreviewed-same-recipient'};
 assert.equal(bind(review,[provider],group,[original,o]).has(o.id),false);
 assert.equal(bindReviewedFemaRecipients('MN',[provider],[original],new Map([[url,group]]),[],identity).size,0);
});
test('rejects wrong organization, locality, state, native award and transaction identity',()=>{
 assert.throws(()=>bind({...review,providerName:'Different department'}),/locality or organization/);
 assert.throws(()=>bind(review,[{...provider,county:'27001'}]),/locality or organization/);
 assert.throws(()=>bind(review,[{...provider,ref:{...provider.ref,state:'WI'}}]),/exact directory/);
 assert.throws(()=>bind(review,[provider],group,[{...original,awardNumber:'DIFFERENT'}]),/award changed/);
 assert.throws(()=>bind(review,[provider],{...group,rows:[{...group.rows[0],values:{...group.rows[0].values,recipient_uei:'DIFFERENT'}}]}),/recipient identity/);
 assert.throws(()=>bind(review,[provider],{...group,rows:[]}),/recipient identity/);
});
test('rejects competing native routes, missing corroboration and duplicate reviews',()=>{
 const conflict:DirectoryProvider={...provider,ref:{state:'MN',source:'neris',id:'FD27137255'}};
 assert.throws(()=>bind(review,[provider,conflict]),/competing canonical route/);
 assert.throws(()=>bindReviewedFemaRecipients('MN',[provider],[original],new Map([[url,group]]),[review],{...identity,aliases:()=>[]}),/corroboration missing/);
 assert.throws(()=>bindReviewedFemaRecipients('MN',[provider],[original],new Map([[url,group]]),[review,review],identity),/Duplicate reviewed/);
 assert.throws(()=>bind({...review,evidenceUrls:['https://example.org/one','https://example.org/one']}),/evidence locators/);
});
