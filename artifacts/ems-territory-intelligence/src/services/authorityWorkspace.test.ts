import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {authorityBindingForAgency,authorityIdentityMaterial,loadAuthorityWorkspace} from './authorityWorkspace';
import type {Agency} from '../types';
const agency={id:'fixture',name:'Example',stateCode:'FL'} as Agency;
test('authorized authority reads pin the same server account binding before fetching rows',async()=>{
 const material=authorityIdentityMaterial(agency)!;
 const identity=createHash('sha256').update(material).digest('hex');
 assert.equal(await authorityBindingForAgency(agency),identity);
 assert.notEqual(await authorityBindingForAgency({...agency,name:'Changed'}),identity);
 const fetcher:typeof fetch=async(url,init)=>{
  assert.equal(url,'/api/agencies/fixture/authority-coverage?identity='+identity);
  assert.equal(init?.credentials,'include');assert.equal(init?.cache,'no-store');
  return new Response(JSON.stringify({identity,agencyId:agency.id,name:agency.name,stateCode:agency.stateCode,complete:true,recentReviewed:0,roles:[]}));
 };
 assert.equal((await loadAuthorityWorkspace(agency,true,undefined,fetcher)).complete,true);
 await assert.rejects(loadAuthorityWorkspace(agency,true,undefined,async()=>new Response(JSON.stringify({identity:'b'.repeat(64)}))),/identity mismatch/);
 await assert.rejects(loadAuthorityWorkspace({...agency,dataProvenanceTier:'generated_prospect'},true,undefined,fetcher),/identity unavailable/);
});
