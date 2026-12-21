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
 assert.deepEqual(files['reconciliation-scope-FL-test.json'].records.map((r:{id:string})=>r.id),['1','2']);
 assert.deepEqual(files['reconciliation-scope-GA-test.json'].records.map((r:{id:string})=>r.id),['1']);
 assert.equal(files['reconciliation-scope-FL-test.json'].state,'FL');
 // The exact same held source row is available as a research candidate to both
 // accounts, including the out-of-source-state candidate. It is not counted.
 for(const [state,route] of [['FL',a.route],['GA',b.route]]){
  const research=files['reconciliation-research-'+state+'.json'];
  assert.deepEqual(research.byRoute[route],[0]);
  assert.deepEqual(research.records[0].row,files['reconciliation-source-test.json'].records[1]);
  assert.equal(research.records.length,1);
 }
 assert.equal(files['reconciliation-GA.json'].providers[b.route].test,1);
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
 assert.deepEqual(files['reconciliation-scope-GA-test.json'].records,[countyOnly,distinct,candidate]);
 assert.deepEqual(files['reconciliation-scope-FL-test.json'].records,[distinct]);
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

test('reported Washington rate service geography independently reaches multiple counties without any provider assignment',async()=>{
 const e=new NationalReconciliation(['WA'],new Map([['53033','WA'],['53061','WA'],['53053','WA']]));
 e.profile('WA','registry/usfa:WA:1',{counties:['53053'],sourceKeys:['FDID:WA:1']});
 e.register('wa-rates','Published rates','native source row','fixture');
 const observation={role:'rate-setting' as const,observedOn:'2026-12-02',sourceUrl:'https://data.wa.gov/d/r9b2-b8ff',row:{sourceRow:1,gaso_name:'Example',gaso_npi:'1234567890',rate_type:'resident' as const,effective_date:'2025-01-01T00:00:00.000',recorded_date:'2024-12-01T00:00:00.000',service_counties:'King, Snohomish'}};
 e.add('wa-rates',{id:'1',status:'identity_unresolved',reason:'held',sourceState:'WA',sourceCounties:['53033','53061'],waRateObservation:observation,candidates:[{state:'WA',route:'registry/usfa:WA:1'}]});
 assert.throws(()=>e.add('wa-rates',{id:'2',status:'identity_unresolved',reason:'held',sourceState:'WA',sourceCounties:['12009'],waRateObservation:observation}));
 const files:Record<string,any>={};await e.publish(async(n,p)=>{files[n]=JSON.parse(p)});
 assert.equal(files['reconciliation-national.json'].national['wa-rates'].records,1);
 const wa=files['reconciliation-WA.json'];
 assert.equal(wa.counties['53033']['wa-rates'].records,1);assert.equal(wa.counties['53061']['wa-rates'].records,1);
 assert.deepEqual(wa.counties['53053'],{});assert.deepEqual(wa.providers['registry/usfa:WA:1'],{});
 assert.equal(wa.geographyScope.counties['53061']['wa-rates'].sourceOnly,1);
 assert.deepEqual(files['reconciliation-source-wa-rates.json'].records[0].waRateObservation,observation);
});

test('identity-only historical site preserves canonical route without inventing measurements',async()=>{
 const e=fixture(),route={state:'FL',route:'registry/usfa:FL:1'};
 e.register('historical-stations','Historical sites','retained row','fixture');
 const observation={name:'Example site',street:'10 Main St',city:'Town',state:'FL',zip:'32901',reportedFdid:'1',contactDateAsReported:null,measurements:{NUMTRKS:0,NUMABUL:null,TOTAL_VEHI:0,FRST_MBRS:null,EMS_MBRS:null,TOTALPERS:null},sourceUrl:'https://example.gov/1',archiveCollectionDate:'2026-11-26'};
 const stationIdentity={providerKey:'FDID:FL:1',basis:'native_fdid_and_name',scope:'historical-site-identity-only' as const};
 e.add('historical-stations',{id:'FL/1',status:'linked',reason:'no_historical_measure',sourceState:'FL',routes:[route],stationObservation:observation,stationIdentity});
 assert.throws(()=>e.add('historical-stations',{id:'FL/2',status:'identity_unresolved',reason:'held',stationObservation:observation,stationIdentity}));
 const files:Record<string,any>={};await e.publish(async(n,p)=>{files[n]=JSON.parse(p)});
 assert.equal(files['reconciliation-FL.json'].providers[route.route]['historical-stations'],1);
 assert.deepEqual(files['reconciliation-source-historical-stations.json'].records[0].stationIdentity,stationIdentity);
 assert.deepEqual(files['reconciliation-source-historical-stations.json'].records[0].stationObservation,observation);
});
