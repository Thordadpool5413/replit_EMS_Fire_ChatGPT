import test from 'node:test';
import assert from 'node:assert/strict';
import {federalAwardDetailEdition,retainedFederalAwardDetailById} from './federalAwardDetails';
import {federalGeographicDetails,federalCountyConflicts,parseFederalAwardDetailEdition} from '../src/services/retainedFederalAwardDetail';
import {projectPublicFields} from '../src/services/publicFieldLineage';
import type {PublicBrief} from '../src/services/publicFieldLineage';

const id='CONT_AWD_FA252124P0099_9700_-NONE-_-NONE-';
test('original federal detail receipts preserve exact award identity, geographic roles and null versus zero',()=>{
 const r=retainedFederalAwardDetailById.get(id)!;
 assert.ok(r);
 assert.ok(federalAwardDetailEdition.retainedContractRows>=federalAwardDetailEdition.records.length);
 assert.equal(r.fields.recipientName,'PANAKEIA, LLC');
 assert.equal(r.fields.recipientCountyFips,'12021');
 assert.equal(r.fields.performanceCountyFips,'12009');
 assert.equal(r.fields.totalObligation,117948.39);
 assert.equal(r.fields.totalOutlay,null);
 assert.equal(r.fields.accountOutlay,0);
 assert.equal(r.fields.recipientUei,'PSELUFK4WJK6');
 assert.equal(r.relationship,'contract-recipient');
 const recipient=federalGeographicDetails(federalAwardDetailEdition,'FL','12021').find(x=>x.record.id===id)!;
 const performance=federalGeographicDetails(federalAwardDetailEdition,'FL','12009').find(x=>x.record.id===id)!;
 assert.equal(recipient.recipient,true);assert.equal(recipient.performance,false);
 assert.equal(performance.recipient,false);assert.equal(performance.performance,true);
 assert.equal(federalGeographicDetails(federalAwardDetailEdition,'all').filter(x=>x.record.id===id).length,1);
 assert.equal(federalGeographicDetails(federalAwardDetailEdition,'FL','12086').some(x=>x.record.id===id),false);
});
test('reject duplicate or altered source identity and numeric fields',()=>{
 const r=retainedFederalAwardDetailById.get(id)!;
 for(const records of [[r,r],[{...r,sourceUrl:'https://example.org'}],[{...r,fields:{...r.fields,totalObligation:'117948.39'}}],[{...r,retainedSourceId:'another'}]])assert.throws(()=>parseFederalAwardDetailEdition({...federalAwardDetailEdition,records}));
});
test('existing funding source projection preserves retained federal detail without promoting inventory',()=>{
 const d=retainedFederalAwardDetailById.get(id)!;
 const award={title:'Federal contract recipient',status:'Awarded',basis:'Contractor record only',source:{label:'USAspending federal contract',url:'https://www.usaspending.gov/award/'+id,date:'2024-10-01'},federalAwardDetail:d};
 const projection=projectPublicFields({awards:[award],evidence:{funding:[award]}} as unknown as PublicBrief);
 for(const key of ['funding','retained-awards']){
  const values=projection.groups.find(x=>x.id===key)!.rows.flat();
  assert.equal(values.find(v=>v.field==='federalAwardDetail.fields.totalObligation')?.value,117948.39);
  assert.equal(values.find(v=>v.field==='federalAwardDetail.fields.accountOutlay')?.value,0);
  assert.equal(values.find(v=>v.field==='federalAwardDetail.fields.totalOutlay'),undefined);
  assert.equal(values.find(v=>v.field==='federalAwardDetail.fields.performanceCountyFips')?.value,'12009');
 }
 assert.equal(Object.keys(projection.counts.unmapped).filter(k=>k.includes('federalAwardDetail')).length,0);
 assert.equal(projection.groups.some(g=>g.id==='equipment'),false);
});

test('exact final contract is retained separately and geographic disagreement is visible without provider assignment',()=>{
 const id='CONT_AWD_36C10X26P0031_3600_-NONE-_-NONE-';
 const held=federalAwardDetailEdition.heldCountyConflicts?.find(r=>r.id===id)!;
 assert.ok(held);assert.equal(held.originalCountyFips,'12105');assert.equal(held.reportedCountyFips,'12097');assert.equal(held.performanceCountyFips,'36085');
 assert.equal(held.recipientUei,'PXAGPANKFC98');assert.equal(held.obligation,12061.44);assert.equal(retainedFederalAwardDetailById.has(id),false);
 assert.ok(federalCountyConflicts(federalAwardDetailEdition,'FL','12105').find(r=>r.record.id===id)?.original);
 assert.ok(federalCountyConflicts(federalAwardDetailEdition,'FL','12097').find(r=>r.record.id===id)?.reported);
 assert.ok(federalCountyConflicts(federalAwardDetailEdition,'NY','36085').find(r=>r.record.id===id)?.performance);
 assert.equal(federalCountyConflicts(federalAwardDetailEdition,'all').filter(r=>r.record.id===id).length,1);
});

test('official annual archive retains independent native action values and exact award scope',()=>{
 const admitted=federalAwardDetailEdition.records.flatMap(r=>r.annualObservations??[]);
 const held=(federalAwardDetailEdition.heldCountyConflicts??[]).flatMap(r=>r.annualObservations??[]);
 const all=[...admitted,...held];
 assert.equal(new Set(all.map(a=>a.nativeTransactionKey)).size,all.length);
 if(all.length===26)assert.ok(held.length>0,'Expected held county conflict annual evidence to be preserved');
 assert.equal(all.length,26);
 const r=retainedFederalAwardDetailById.get('CONT_AWD_45310024F0035_4500_36F79723D0002_3600')!;
 assert.equal(r.annualObservations?.[0].values.federal_action_obligation,'64649.64');
 assert.match(r.annualObservations![0].values.transaction_description,/20\) AEDS/);
 assert.equal(federalAwardDetailEdition.records.filter(r=>r.transactionHistory?.status==='retrieved').length,99);
 assert.throws(()=>parseFederalAwardDetailEdition({...federalAwardDetailEdition,records:[{...r,annualObservations:[{...r.annualObservations![0],awardId:'UNRELATED'}]}]}));
});

test('held annual evidence remains separate and cross-award or duplicate observations fail closed',()=>{
 const held=federalAwardDetailEdition.heldCountyConflicts![0];
 const original=federalAwardDetailEdition.records.find(r=>r.annualObservations?.length)!;
 const row=held.annualObservations?.[0]??original.annualObservations![0];
 assert.equal(retainedFederalAwardDetailById.has(held.id),false);
 assert.throws(()=>parseFederalAwardDetailEdition({...federalAwardDetailEdition,heldCountyConflicts:[{...held,annualObservations:[{...row,awardId:'UNRELATED'}]}]}));
 const forged={...original.annualObservations![0],awardId:held.id,values:{...original.annualObservations![0].values,contract_award_unique_key:held.id}};
 assert.throws(()=>parseFederalAwardDetailEdition({...federalAwardDetailEdition,heldCountyConflicts:[{...held,annualObservations:[forged]}]}));
});
