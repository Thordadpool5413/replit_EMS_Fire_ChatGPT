import test from 'node:test';
import assert from 'node:assert/strict';
import {physicianCmsSnapshot} from './physicianCmsEvidence';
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
