import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createReviewedOperatingIdentityIndex,reviewedOperatingProviderIdentity,
 reviewedOperatingProviderDisplayName,reviewedOperatingProviderIdentities} from '../../../../shared/reviewedOperatingProvider.mjs';
import {isAgencyOperator,hasProviderServiceName} from './providerServiceName';
import {loadSourceDirectoryState} from './nationalSourceDirectory';
import {loadNpiDetails} from './providerRegistryDetails';
import {departmentProfile,profileSourceKey} from './departmentIdentity';
import {snapshotRegistryIdentity,canCreateRegistryAccount} from './registryAccountLink';
import national from '../data/nationalAmbulanceReconciliation.json' with { type: 'json' };
import individual from '../data/reviewedOperatingProviderIdentities.json';

test('shared identity index consumes the exact reviewed operating cohort, never the billing-only cohort',()=>{
 const records=reviewedOperatingProviderIdentities();
 const dba=records.filter(r=>r.sourceKind==='national-dba-review');
 assert.equal(dba.length,Object.values(national.operating).flat().length);
 assert.equal(records.length,dba.length+individual.records.length);
 assert.equal(new Set(records.map(r=>r.npi)).size,records.length);
 assert.equal(new Set(dba.map(r=>r.state)).size,38);
 for(const [state,rows] of Object.entries(national.operating)) for(const row of rows) {
  const review=reviewedOperatingProviderIdentity(state,row.npi,row.legalName);
  assert.equal(review?.serviceName,row.serviceName);
  assert.equal(review?.sourceRow,row.sourceRow);
  assert.equal(review?.sourceReportSha256,national.sourceReportSha256.otherNames);
  assert.equal(reviewedOperatingProviderIdentity(state==='VA'?'ID':'VA',row.npi,row.legalName),undefined);
  assert.equal(reviewedOperatingProviderIdentity(state,row.npi,row.legalName+' OTHER'),undefined);
  const identity={sourceName:'NPPES',identifier:row.npi,stateCode:state,name:row.legalName};
  assert.equal(isAgencyOperator({name:row.legalName,registryIdentity:identity}),true);
  assert.equal(isAgencyOperator({name:row.serviceName,registryIdentity:identity}),true);
  assert.equal(isAgencyOperator({name:row.legalName,registryIdentity:{...identity,deactivatedAt:'2026-01-01'}}),false);
  assert.equal(isAgencyOperator({name:row.legalName,registryIdentity:{...identity,name:'Different organization'}}),false);
  assert.equal(reviewedOperatingProviderDisplayName(review,'Unrelated service'),false);
 }
 for(const [state,rows] of Object.entries(national.billing)) for(const row of rows) {
  assert.equal(reviewedOperatingProviderIdentity(state,row.npi,row.legalName),undefined);
 }
});
test('review index rejects duplicate, malformed, incomplete or billing-only evidence without changing policy code',()=>{
 const first=individual.records[0];
 const extra={...first,npi:'1871717272',nativeEvidence:['NPPES:1871717272','fixture:source-row'],evidenceUrls:['https://npiregistry.cms.hhs.gov/provider-view/1871717272','https://example.org/test'],legalName:'SYNTHETIC IDENTITY FIXTURE',state:'ID'};
 const fixture={...individual,records:[first,extra]};
 const index=createReviewedOperatingIdentityIndex(fixture,national);
 assert.equal(index.get(extra.npi)?.legalName,extra.legalName);
 assert.throws(()=>createReviewedOperatingIdentityIndex({...individual,records:[first,first]},national),/Conflicting/);
 assert.throws(()=>createReviewedOperatingIdentityIndex({...individual,records:[{...first,taxonomy:'invalid'}]},national),/Incomplete/);
 assert.throws(()=>createReviewedOperatingIdentityIndex({...individual,records:[{...first,evidenceUrls:['http://example.org']}]},national),/Incomplete/);
 assert.throws(()=>createReviewedOperatingIdentityIndex(individual,{...national,sourceReportSha256:{}}),/Invalid/);
 const state=Object.keys(national.operating).find(s=>national.operating[s as keyof typeof national.operating].length)!;
 assert.throws(()=>createReviewedOperatingIdentityIndex(individual,{...national,operating:{...national.operating,[state]:[]}}),/population mismatch/);
});
test('every reviewed standalone identity reaches the actual retained directory and account eligibility contract',async()=>{
 const saved=globalThis.fetch,root=new URL('../../public/',import.meta.url);
 globalThis.fetch=async input=>{
  const url=new URL(String(input),'https://build.local');
  assert.equal(url.origin,'https://build.local');
  const file=new URL('.'+url.pathname,root);assert.ok(file.href.startsWith(root.href));
  try{return new Response(await readFile(file));}
  catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return new Response(null,{status:404});throw error;}
 };
 try {
  const reviews=reviewedOperatingProviderIdentities();
  for(const state of new Set(reviews.map(r=>r.state))) {
   const directory=await loadSourceDirectoryState(state);
   const details=await loadNpiDetails(state);
   for(const review of reviews.filter(r=>r.state===state)) {
    const native='nppes:'+review.npi;
    const rows=directory.filter(r=>r[0]===native);
    assert.equal(rows.length,1,'Reviewed route missing or duplicate: '+review.npi);
    const row=rows[0],detail=details.get(review.npi);
    assert.equal(row[2],review.legalName);
    assert.equal(detail?.legalName,review.legalName);
    assert.ok(detail?.taxonomies.some(t=>t.startsWith('3416')));
    assert.ok(!row[9],'Deactivated retained identity: '+review.npi);
    assert.ok(!detail.deactivationDate||(detail.reactivationDate&&Date.parse(detail.reactivationDate)>Date.parse(detail.deactivationDate)));
    const ref={state,source:'registry' as const,id:native};
    assert.equal(profileSourceKey(departmentProfile(ref)),'NPI:'+review.npi,'Existing canonical collision: '+review.npi);
    const identity=snapshotRegistryIdentity(row)!;
    assert.ok(identity&&canCreateRegistryAccount(identity),'Account contract rejected: '+review.npi);
    assert.ok(isAgencyOperator({name:review.legalName,registryIdentity:identity}));
    if(review.serviceName)assert.ok(isAgencyOperator({name:review.serviceName,registryIdentity:identity}));
    assert.equal(hasProviderServiceName(review.legalName),false);
   }
  }
 }finally{globalThis.fetch=saved;}
});
