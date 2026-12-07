import test from 'node:test';
import assert from 'node:assert/strict';
import {physicianCmsSnapshot,reviewedPhysicianApiQuery,physicianCmsRecord,retainedPhysicianApiReceipts} from './physicianCmsEvidence';
import apiEdition from '../data/providerReviewedPhysicianCmsApi.json';
import {retainedPhysicianRows,providerPhysicianRows,physicianKinds} from './providerPhysicianRelationships';
import {projectPublicFields,type PublicBrief} from './publicFieldLineage';
import type {ProviderEvidence} from '../data/providerProfileEvidence';
const source={label:'Test oversight source',date:'2026',url:'https://example.org'};
const npi=Object.keys(physicianCmsSnapshot.physicians).find(n=>!!physicianCmsSnapshot.physicians[n].annual)!;
const role=(id:string,number?:string)=>({id,person:{name:'Test physician',license:'Test',npi:number},role:'Medical director',scope:'Reported agency',observedOn:'2026',source,corroboration:[]});
const evidence:ProviderEvidence={registryKey:'FDID:FL:1',registryName:'Test agency',medicalOversight:[role('one',npi),role('two',npi),role('invalid','0000000000'),role('unresolved')]};
test('retain every snapshot row with edition identity and do not invent NPI relationships',()=>{
 const raw=physicianCmsSnapshot.physicians[npi], rows=retainedPhysicianRows(npi);
 assert.ok(rows.length);
 assert.equal(rows.length,physicianKinds.reduce((total,kind)=>{const item=raw[kind];return total+(Array.isArray(item)?item.length:item?1:0)},0));
 assert.equal(new Set(rows.map(r=>r.sourceId)).size,rows.length);
 for(const row of rows){
  const edition=physicianCmsSnapshot.sources[row.kind];
  assert.equal(row.sourceSha256,edition.sha256);
  assert.equal(row.sourceUrl,edition.url);
  assert.equal(row.reportingYear,edition.year);
  const original=raw[row.kind];
  assert.deepEqual(row.values,Array.isArray(original)?original[row.sourceRow-1]:original);
 }
 const linked=providerPhysicianRows(evidence);
 assert.equal(linked.length,rows.length);
 assert.ok(linked.every(r=>r.npi===npi&&r.roleIds.join(',')==='one,two'));
 assert.deepEqual(providerPhysicianRows(undefined),[]);
});
test('all populated physician source values survive actual public field projection',()=>{
 const brief={payments:[],facts:[],evidence} as unknown as PublicBrief;
 const projected=projectPublicFields(brief);
 const rows=providerPhysicianRows(evidence);
 for(const kind of physicianKinds){
  const expected=rows.filter(row=>row.kind===kind);
  const group=projected.groups.find(g=>g.id==='physician-'+kind);
  assert.equal(group?.rows.length??0,expected.length);
  for(const [i,row] of expected.entries()){
   const displayed=Object.fromEntries(group!.rows[i].map(f=>[f.field,f.value]));
   assert.equal(displayed.sourceId,row.sourceId);
   assert.equal(displayed.npi,row.npi);
   assert.equal(displayed.sourceUrl,row.sourceUrl);
   for(const [key,value] of Object.entries(row.values))if(value!=null&&value!=='')assert.equal(displayed['values.'+key],value);
  }
 }
 assert.equal(Object.keys(projected.counts.unmapped).filter(k=>k.startsWith('physician-')).length,0);
});

test('all twelve exact API rows preserve native values and provenance through the canonical field projection',()=>{
 let total=0;
 for(const [number,queries] of Object.entries(apiEdition.providers)){
  const rows=retainedPhysicianRows(number);
  assert.equal(rows.length,queries.annual.matchedRows+queries.procedures.matchedRows);
  total+=rows.length;
  for(const kind of ['annual','procedures'] as const){
   const q=reviewedPhysicianApiQuery(number,kind)!;
   assert.equal(q.matchedRows,queries[kind].matchedRows);
   const actual=rows.filter(r=>r.kind===kind);
   assert.equal(actual.length,q.rows.length);
   actual.forEach((row,i)=>{
    assert.equal(row.nativeRecordId,q.rows[i].recordId);
    assert.equal(row.sourceUrl,q.rows[i].sourceUrl);
    assert.equal(row.sourceAcquisition,'official-api');
    assert.deepEqual(row.values,q.rows[i].values);
   });
  }
  const brief={payments:[],facts:[],evidence:{...evidence,medicalOversight:[role('reviewed',number)]}} as unknown as PublicBrief;
  const projected=projectPublicFields(brief);
  assert.deepEqual(projected.counts.unmapped,{});
  for(const row of rows){
   const group=projected.groups.find(g=>g.id==='physician-'+row.kind)!;
   const projectedRow=group.rows.find(r=>r.some(v=>v.field==='nativeRecordId'&&v.value===row.nativeRecordId))!;
   assert.ok(projectedRow);
   for(const [k,v] of Object.entries(row.values))if(v!==undefined&&v!=='')assert.ok(projectedRow.some(x=>x.field==='values.'+k&&x.value===v));
  }
 }
 assert.equal(total,12);
 assert.equal(physicianCmsRecord('1043245699'),undefined);
 assert.equal(reviewedPhysicianApiQuery('1043245699','annual')?.matchedRows,0);
 assert.equal(reviewedPhysicianApiQuery('1043245699','procedures')?.matchedRows,0);
});

test('all eight exact query receipts retain zero published rows without creating clinical observations',()=>{
 const receipts=retainedPhysicianApiReceipts();
 assert.equal(receipts.length,8);
 assert.equal(receipts.filter(r=>r.matchedRows===0).length,2);
 assert.equal(receipts.reduce((sum,r)=>sum+r.matchedRows,0),12);
 for(const receipt of receipts){
  const query=reviewedPhysicianApiQuery(receipt.npi,receipt.kind)!;
  assert.equal(receipt.queryUrl,query.queryUrl);
  assert.equal(receipt.reportingPeriod,query.reportingPeriod);
  assert.equal(receipt.matchedRows,query.rows.length);
  assert.equal(retainedPhysicianRows(receipt.npi).filter(r=>r.kind===receipt.kind).length,receipt.matchedRows);
 }
});
