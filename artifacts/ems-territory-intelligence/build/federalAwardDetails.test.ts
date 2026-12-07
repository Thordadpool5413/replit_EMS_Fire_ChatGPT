import test from 'node:test';
import assert from 'node:assert/strict';
import {federalAwardDetailEdition,retainedFederalAwardDetailById} from './federalAwardDetails';
import {federalGeographicDetails,parseFederalAwardDetailEdition} from '../src/services/retainedFederalAwardDetail';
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
