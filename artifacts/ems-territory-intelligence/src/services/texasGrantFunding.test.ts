import test from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {texasGrantAwardedOn,texasGrantProviderFunding,type TexasGrantSourceRow} from './retainedFundingSource';
import {fundingEvidenceMetadata} from './fundingEvidenceDisplay';
import {projectPublicFields} from './publicFieldLineage';
const editions: {date:string;url:string;rows:TexasGrantSourceRow[]}[]=JSON.parse(gunzipSync(readFileSync(new URL('../../build/data/texas-fire-grants.json.gz',import.meta.url))).toString());
test('all retained Texas final approvals preserve the explicit document award date and native recipient fields',()=>{
 assert.deepEqual(editions.map(e=>[e.date,e.rows.length]),[['2025-10-14',879],['2026-02-13',708]]);
 for(const e of editions)for(const row of e.rows){
  const f=texasGrantProviderFunding(row,e);
  assert.equal(f.awardedOn,e.date);assert.equal(f.recipient,row.recipient);assert.equal(f.reportedCounty,row.county);
  assert.equal(f.rowId,String(row.index));assert.equal(f.amount,row.amount);
  assert.equal(f.status,'Awarded');assert.equal(f.source.url,e.url+'#page='+row.page);
  assert.equal(f.equipmentSource?.recordId,'texas:'+e.date+':'+row.index+':'+row.page);
  assert.equal(f.publishedOn,undefined);assert.equal(f.spendBy,undefined);assert.equal(f.localMatch,undefined);
 }
});
test('unknown or conflicting edition does not manufacture an award date',()=>{
 const e=editions[0],r=e.rows[0];
 assert.equal(texasGrantAwardedOn({...e,date:'2025-10-15'}),undefined);
 assert.equal(texasGrantProviderFunding(r,{...e,url:'https://example.org/funding.pdf'}).awardedOn,undefined);
});
test('provider funding display uses reported award date without unsupported project amount or match',()=>{
 const e=editions[0],f=texasGrantProviderFunding(e.rows[0],e);
 const fields=Object.fromEntries(fundingEvidenceMetadata(f,new Intl.NumberFormat('en-US')));
 assert.equal(fields['Award date'],e.date);assert.equal(fields['Grant recipient'],e.rows[0].recipient);
 assert.equal(fields['Grant-table county as reported'],e.rows[0].county);
 assert.equal(fields['Grantee match'],undefined);assert.equal(fields['Project total'],undefined);
});
test('native Texas award date reaches existing registered funding and retained award field groups',()=>{
 const e=editions[0],f=texasGrantProviderFunding(e.rows[0],e);
 const projected=projectPublicFields({evidence:{registryKey:'FDID:TX:00001',registryName:'Fixture',funding:[f]},awards:[f]} as Parameters<typeof projectPublicFields>[0]);
 // Both consumer groups preserve the same actual event.
 assert.equal(projected.counts.mapped['funding:awardedOn'],1);
 assert.equal(projected.counts.mapped['retained-awards:awardedOn'],1);
});
