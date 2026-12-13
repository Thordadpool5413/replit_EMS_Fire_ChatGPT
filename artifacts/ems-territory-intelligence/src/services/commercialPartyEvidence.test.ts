import assert from 'node:assert/strict';
import test from 'node:test';
import {commercialPartyEvidence,commercialPartyText} from './commercialPartyEvidence';
import {findProviderEvidenceByConfirmedKeys,type ProviderEvidence} from '../data/providerProfileEvidence';
import {qualifyProviderOpportunities} from './opportunityQualification';
import {makeContext,formatSourceContext,type ProviderRef} from './providerSourceContextCore';
import {mergeDiscoverySourceContext} from './discoverySourceContextCore';
test('exact retained Mesa council CPR award identifies the intended department but not delivery or the federal award',()=>{
 const e=findProviderEvidenceByConfirmedKeys(['FDID:AZ:08183'])!;
 assert.ok(e);
 const parties=commercialPartyEvidence(e);
 const named=parties.filter(r=>r.role==='named-intended-beneficiary');
 assert.equal(named.length,1);
 assert.equal(named[0].projectId,'mesa-council-26-0725');
 assert.equal(named[0].name,'Mesa Fire and Medical Department');
 assert.equal(named[0].currentEndUserVerified,false);assert.equal(named[0].currentAuthorityVerified,false);
 assert.ok(parties.some(r=>r.role==='named-supplier'&&r.projectId===named[0].projectId&&r.name.includes('Stryker')));
 assert.match(named[0].basis,/Exact federal grant link/);
 assert.ok(!qualifyProviderOpportunities(e.equipment??[],'2026-12-09',Date.parse('2026-12-09T12:00:00Z')).some(q=>q.projectId===named[0].projectId&&q.outcome==='active-competitive'));
 assert.equal(commercialPartyEvidence({...e,registryKey:'FDID:AZ:other'}).filter(r=>r.role==='named-intended-beneficiary').length,0);
});
test('historically documented allocations and in-service records keep end users and owners independent',()=>{
 for(const [key,name] of [['FDID:MA:23052','Carver Fire Department'],['FDID:FL:19112','Melbourne Beach Volunteer Fire Department'],['FDID:IL:MK332','Normal Fire Department']]){
  const e=findProviderEvidenceByConfirmedKeys([key])!;
  assert.ok(e,key);
  const p=commercialPartyEvidence(e);
  const use=p.find(r=>r.role==='historically-reported-end-user'&&r.name===name);
  assert.ok(use,key);assert.equal(use.currentEndUserVerified,false);assert.equal(use.currentAuthorityVerified,false);
  assert.equal(commercialPartyEvidence({...e,registryKey:'unknown'}).filter(r=>r.role==='historically-reported-end-user').length,0);
  if(key==='FDID:IL:MK332')assert.ok(p.some(r=>r.role==='reported-owner'&&r.name==='Town of Normal'));
 }
});
test('source-reported legal recipient is not a current end user; shared context retains original role and provider boundary',()=>{
 const source={label:'Grant',date:'2026-01-01',url:'https://example.gov/grant'};
 const e:ProviderEvidence={registryKey:'FDID:FL:12345',registryName:'Fixture',funding:[{evidenceId:'grant-1',recipient:'Example City',evidenceType:'fema-afg',title:'Award',status:'Awarded',basis:'Grant recipient only',source}]};
 const parties=commercialPartyEvidence(e);assert.equal(parties.length,1);assert.equal(parties[0].role,'legal-grant-recipient');assert.equal(parties[0].currentEndUserVerified,false);
 assert.match(commercialPartyText(parties[0]),/Current end user and delegated purchasing authority not established/);
 assert.equal(qualifyProviderOpportunities(e.equipment??[]).length,0);
 const ref:ProviderRef={state:'FL',source:'registry',id:'usfa:FL:12345'};
 const context={...makeContext(ref,'?profile='+encodeURIComponent('FL/registry/usfa:FL:12345'),[]),commercialParties:parties};
 assert.match(formatSourceContext(context),/legal grant recipient: Example City/);
 assert.ok(mergeDiscoverySourceContext([],ref,context).some(f=>f.detail.includes('legal grant recipient: Example City')));
 assert.deepEqual(mergeDiscoverySourceContext([],{...ref,id:'other'},context),[]);
});
