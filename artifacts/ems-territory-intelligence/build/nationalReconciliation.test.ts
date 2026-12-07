import test from 'node:test';
import assert from 'node:assert/strict';
import {NationalReconciliation,fundingStatus,holdStatus,reportedFundingCountyIndex} from './nationalReconciliation';
const fixture=()=>{
 const engine=new NationalReconciliation(['FL','GA'],new Map([['12009','FL'],['12095','FL'],['13121','GA']]));
 engine.profile('FL','registry/usfa:FL:1',{counties:['12009','12095'],sourceKeys:['FDID:FL:1']});
 engine.profile('GA','registry/usfa:GA:2',{counties:['13121'],sourceKeys:['FDID:GA:2']});
 engine.register('test','Test','source record','fixture');
 return engine;
};
test('retained source rows conserve status counts and verified routes only',async()=>{
 const e=fixture(),a={state:'FL',route:'registry/usfa:FL:1'},b={state:'GA',route:'registry/usfa:GA:2'};
 e.add('test',{id:'1',status:'linked',reason:'exact',routes:[a,a,b],observations:3});
 e.add('test',{id:'2',status:'ambiguous',reason:'multiple',sourceState:'FL',candidates:[a,b]});
 e.add('test',{id:'3',status:'identity_unresolved',reason:'no match'});
 e.add('test',{id:'4',status:'excluded',reason:'outside'});
 const files:Record<string,any>={};
 await e.publish(async(name,payload)=>{files[name]=JSON.parse(payload);});
 const n=files['reconciliation-national.json'];
 assert.equal(n.national.test.records,4);
 assert.equal(n.national.test.observations,6);
 assert.equal(n.national.test.linked,1);
 assert.equal(n.states.FL.test.records,2);
 assert.equal(n.states.GA.test.records,1);
 const fl=files['reconciliation-FL.json'];
 assert.equal(fl.counties['12009'].test.records,1);
 assert.equal(fl.counties['12095'].test.records,1);
 assert.equal(fl.providers[a.route].test,1);
 assert.equal(files['reconciliation-source-test.json'].records.length,4);
});
test('reject duplicate identities, unverified assignments and phantom routes',async()=>{
 const e=fixture();
 assert.throws(()=>e.add('test',{id:'1',status:'linked',reason:'no route'}));
 e.add('test',{id:'2',status:'identity_unresolved',reason:'held'});
 assert.throws(()=>e.add('test',{id:'2',status:'excluded',reason:'duplicate'}));
 assert.throws(()=>e.add('test',{id:'3',status:'ambiguous',reason:'hold',routes:[{state:'FL',route:'registry/usfa:FL:1'}]}));
 e.add('test',{id:'4',status:'linked',reason:'bad route',routes:[{state:'FL',route:'missing'}]});
 await assert.rejects(e.publish(async()=>{}),/Unknown canonical route/);
});
test('source-specific statuses remain distinct',()=>{
 assert.equal(fundingStatus('duplicate_observation'),'duplicate');
 assert.equal(fundingStatus('unmatched'),'identity_unresolved');
 assert.equal(holdStatus('hold_reviewed_credential_identity_conflict'),'identity_conflict');
 assert.equal(holdStatus('mapped_exact_name_street_zip'),'linked');
 assert.equal(holdStatus('same_rate_setting_profile'),'linked');
 assert.equal(holdStatus('hold_invalid_contractor_npi'),'review_required');
 assert.throws(()=>fundingStatus('unknown'));
});

test('source county contributes to its state without creating a provider relationship',async()=>{
 const e=fixture();
 const fl={state:'FL',route:'registry/usfa:FL:1'};
 e.add('test',{id:'county-only',status:'identity_unresolved',reason:'source jurisdiction only',sourceCounty:'13121'});
 e.add('test',{id:'different-jurisdictions',status:'geography_unresolved',reason:'source geography distinct from provider',sourceCounty:'13121',sourceState:'GA',routes:[fl]});
 e.add('test',{id:'candidate-only',status:'ambiguous',reason:'candidate does not establish provider scope',sourceCounty:'13121',candidates:[fl]});
 const files:Record<string,any>={};
 await e.publish(async(name,payload)=>{files[name]=JSON.parse(payload);});
 const n=files['reconciliation-national.json'];
 assert.equal(n.national.test.records,3);
 assert.equal(n.states.GA.test.records,3);
 assert.equal(n.states.FL.test.records,1);
 assert.equal(files['reconciliation-GA.json'].counties['13121'].test.records,3);
 assert.deepEqual(files['reconciliation-GA.json'].providers['registry/usfa:GA:2'],{});
 assert.equal(files['reconciliation-FL.json'].providers[fl.route].test,1);
 assert.equal(files['reconciliation-source-test.json'].records[0].routes,undefined);
 assert.deepEqual(n.geographyScope.national.test,{sourceOnly:2,routeOnly:0,both:1,neither:0});
 assert.deepEqual(n.geographyScope.states.GA.test,{sourceOnly:3,routeOnly:0,both:0,neither:0});
 assert.deepEqual(n.geographyScope.states.FL.test,{sourceOnly:0,routeOnly:1,both:0,neither:0});
 assert.deepEqual(files['reconciliation-GA.json'].geographyScope.counties['13121'].test,{sourceOnly:3,routeOnly:0,both:0,neither:0});
 const [countyOnly,distinct,candidate]=files['reconciliation-source-test.json'].records;
 assert.deepEqual(countyOnly.sourceScopeStates,['GA']);assert.deepEqual(countyOnly.verifiedRouteCounties,[]);
 assert.deepEqual(distinct.sourceScopeStates,['GA']);assert.deepEqual(distinct.verifiedRouteCounties,['12009','12095']);
 assert.deepEqual(candidate.verifiedRouteCounties,[]);
});

test('source funding jurisdiction is exact, state scoped and not inferred from provider',()=>{
 const lookup=reportedFundingCountyIndex([{GEOID:'12009',USPS:'FL',NAME:'Brevard County'},{GEOID:'51059',USPS:'VA',NAME:'Fairfax County'},{GEOID:'51600',USPS:'VA',NAME:'Fairfax city'},{GEOID:'09110',USPS:'CT',NAME:'Capitol Planning Region'}]);
 assert.equal(lookup('FL',' Brevard '),'12009');
 assert.equal(lookup('FL','BREVARD COUNTY'),'12009');
 assert.equal(lookup('GA','Brevard'),undefined);
 assert.equal(lookup('VA','Fairfax'),undefined);
 assert.equal(lookup('VA','Fairfax County'),'51059');
 assert.equal(lookup('VA','Fairfax city'),'51600');
 assert.equal(lookup('CT','Hartford County'),undefined);
 assert.equal(lookup('FL','Brevard / Orange'),undefined);
});

test('geographic scope partitions same-county overlap and national-only rows without multiplying observations',async()=>{
 const e=fixture(),a={state:'FL',route:'registry/usfa:FL:1'};
 e.add('test',{id:'overlap',status:'linked',reason:'verified',sourceState:'FL',sourceCounty:'12009',routes:[a,a],observations:100});
 e.add('test',{id:'national',status:'identity_unresolved',reason:'no geography'});
 const files:Record<string,any>={};await e.publish(async(n,p)=>{files[n]=JSON.parse(p)});
 assert.deepEqual(files['reconciliation-national.json'].geographyScope.national.test,{sourceOnly:0,routeOnly:0,both:1,neither:1});
 assert.deepEqual(files['reconciliation-FL.json'].geographyScope.counties['12009'].test,{sourceOnly:0,routeOnly:0,both:1,neither:0});
 assert.deepEqual(files['reconciliation-FL.json'].geographyScope.counties['12095'].test,{sourceOnly:0,routeOnly:1,both:0,neither:0});
});
