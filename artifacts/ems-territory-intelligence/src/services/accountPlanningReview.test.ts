import test from 'node:test';
import assert from 'node:assert/strict';
import {accountEvidenceReview} from './accountEvidenceReview';
import type {SourceObservation,SourceContext,ProviderRef} from './providerSourceContextCore';

test('planning retains agency and payer scope, source limits and reported zeros',()=>{
 const ref:ProviderRef={source:'registry',state:'FL',id:'usfa:FL:12345'};
 const row=(groupId:string,scope:SourceObservation['scope'],id:string)=>({
  groupId,scope,kind:'observation',observationId:id,sourceRecordId:id,
  fields:[{field:'clinicalObservation.kind',value:'process',path:'clinicalObservation.kind'}],
  detail:'Reported 0%',question:'Which cohort?',limitation:'Only 2024',
  source:{label:'Report',date:'2024',url:'https://example.org/report'}
 } as SourceObservation);
 const clinical=row('quality','provider','clinical');
 const context={provider:{ref},observations:[clinical,clinical,row('quality','physician','physician'),
  row('quality','geography','regional'),row('medicaid','billing-organization','payer'),
  row('billingDenials','billing-organization','denial'),row('billing','provider','wrong-scope'),
  row('equipment','unresolved','candidate')]} as SourceContext;
 const items=accountEvidenceReview(context,ref);
 assert.deepEqual(items.map(i=>i.label),['Care process','Medicaid','Denials']);
 assert.ok(items.every(i=>i.draft.includes('Reported 0%')&&i.draft.includes('Only 2024')&&i.draft.includes(i.reference)));
 assert.deepEqual(accountEvidenceReview(context,{...ref,state:'OH'}),[]);
});
