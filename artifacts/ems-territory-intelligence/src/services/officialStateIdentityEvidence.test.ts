import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import source from '../data/officialStateDepartmentCrosswalks.json';
import {officialStateIdentityEvidence} from './officialStateIdentityEvidence';
import {departmentKey} from './departmentIdentity';
import {findProviderEvidenceByConfirmedKeys} from '../data/providerProfileEvidence';

test('complete original official state editions map to exact existing provider evidence without merging accounts',()=>{
 const rows=officialStateIdentityEvidence(),index=new Map(rows.map(row=>[row.registryKey,row]));
 assert.equal(rows.length,1084);assert.equal(index.size,1084);
 let count=0,confirmed=0,candidates=0,held=0;
 for(const [state,doc] of Object.entries(source.states)){
  const native=JSON.parse(readFileSync(new URL('../../public/registry/national/'+state+'.json',import.meta.url),'utf8')) as string[][];
  const byKey=new Map(native.filter(row=>row[1]==='USFA').map(row=>[row[0].replace(/^usfa:/,'FDID:'),row]));
  const original=new URL('../../../../'+doc.originalPath,import.meta.url);
  assert.equal(createHash('sha256').update(readFileSync(original)).digest('hex'),doc.pdfSha256);
  count+=doc.rows.length;
  for(const row of doc.rows){
   assert.equal(row.canonicalMergeAuthorized,false);
   if(row.disposition==='existing_alias_confirmed_by_authority') {confirmed++;assert.equal(departmentKey(state,row.nerisKey),row.fdidKey);}
   else if(row.disposition==='official_pair_with_both_native_identities'){candidates++;assert.equal(departmentKey(state,row.nerisKey),undefined);}
   else {held++;continue;}
   const mapped=index.get(row.fdidKey)!;assert.ok(mapped);assert.equal(mapped.registryName,byKey.get(row.fdidKey)?.[2]);
   const evidence=findProviderEvidenceByConfirmedKeys([row.fdidKey]);
   assert.ok(evidence?.identitySources?.some(item=>item.excerpt===row.sourceText&&item.url===doc.sourceUrl+'#page='+row.page));
   assert.equal(mapped.identitySources?.[0].excerpt,row.sourceText);
  }
 }
 assert.deepEqual({count,confirmed,candidates,held},{count:1201,confirmed:1034,candidates:50,held:117});
});
