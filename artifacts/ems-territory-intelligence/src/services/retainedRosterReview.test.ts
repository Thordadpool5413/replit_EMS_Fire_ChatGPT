import test from 'node:test';
import assert from 'node:assert/strict';
import {providerRateSchedule,rosterReview} from './retainedRosterReview';
import {buildProviderSourceContext} from './providerSourceContext';
import {mergeDiscoverySourceContext} from './discoverySourceContextCore';
import {coachingWorkflowOptions} from './fieldCoaching';
import {tpsServicePreparation} from './tpsPreparation';
import {classifyProviderServices} from './providerServiceClassification';

test('county roster uses only the named source county within the right state',()=>{
 const names={'30031':'Gallatin County','17059':'Gallatin County'};
 const local=rosterReview('MT','30031',names)!;
 assert.ok(local.rows.length&&local.rows.every(row=>String(row[5]).toLowerCase()==='gallatin'));
 assert.equal(rosterReview('MT','17059',names),undefined);
 assert.equal(rosterReview('MT','30031',{...names,'30999':'Gallatin'}),undefined);
 assert.equal(rosterReview('CT','09001',names),undefined);
 assert.equal(rosterReview('KY')!.rows.length,229);
 assert.equal(rosterReview('OR')!.isSchedule,true);
});

test('schedules reach account research without adding a clinical or transport designation',()=>{
 const ref={state:'OR',source:'registry' as const,id:'nppes:1023182417'};
 assert.equal(providerRateSchedule({...ref,state:'WA',id:'nppes:0000000000'}),undefined);
 assert.equal(providerRateSchedule({...ref,source:'neris'}),undefined);
 const context=buildProviderSourceContext(ref,undefined,undefined);
 assert.equal(context.serviceClassification,undefined);
 const evidence=context.billingReview![0];
 assert.equal(evidence.scope,'billing-organization');
 assert.match(evidence.detail,/2025-05-22.*A0426/);
 assert.ok(tpsServicePreparation(context,ref)?.[0].draft.includes(evidence.detail));
 assert.ok(coachingWorkflowOptions(ref,context).some(q=>q.sources.includes(evidence)));
 assert.ok(mergeDiscoverySourceContext([],ref,context).some(q=>q.topic==='Billing'&&q.detail.includes(evidence.detail)));
 const other={...ref,state:'MT'};
 assert.equal(tpsServicePreparation(context,other),undefined);
 assert.deepEqual(coachingWorkflowOptions(other,context),[]);
 assert.ok(!mergeDiscoverySourceContext([],other,context).some(q=>q.detail.includes(evidence.detail)));
});

test('held name and city matches never classify a provider',()=>{
 for(const [stateCode,registryKey] of [['MT','NPI:1245821867'],['MT','NPI:1245298942'],['CT','NPI:1790844785'],['CT','NPI:1063529741'],['CT','NPI:1790335834']]){
  const result=classifyProviderServices([{state:stateCode,stateCode,registryKey,identifier:registryKey,name:'Fixture',kind:'EMS organization',source:{name:'CMS NPPES',url:'https://example.org'}}]);
  assert.deepEqual(result.observations,[]);
 }
});

test('only positive transport units for the same billing NPI enter commercial review',()=>{
 const ref={state:'FL',source:'registry' as const,id:'nppes:1023182417'};
 const npi='1023182417';
 const run=(services:number|null,hcpcs='A0429',rowNpi=npi)=>buildProviderSourceContext(ref,{
  records:[],payments:[],facts:[],medicare:[{npi,reportingYear:2024,sourceUrl:'https://example.org/cms',
   rows:[{npi:rowNpi,services,hcpcs,placeOfService:'O'}]}],
 } as unknown as import('./publicFieldLineage').PublicBrief,undefined);
 for(const c of [run(null),run(0),run(-1),run(12,'A0425'),run(12,'A0429','1205946688')])assert.deepEqual(c.billingReview,[]);
 const c=run(12);
 assert.equal(c.billingReview?.length,1);
 assert.equal(mergeDiscoverySourceContext([],c.provider.ref,c).find(row=>row.sourceContext===c.billingReview![0])?.topic,'Billing');
 assert.equal(c.billingReview![0].source.date,'2024');
 assert.match(c.billingReview![0].detail,/A0429 .*12 service units/);
 assert.equal(c.serviceClassification,undefined);
});

import {rosterDepartments} from './retainedRosterReview';
import type {DirectoryProvider} from './providerCatalog';
test('roster navigation uses delivered state credentials, preserves conflicts and excludes rates',()=>{
 const state='CT',id='FD09150174';
 const serviceClassification=classifyProviderServices([{name:'Chaplin Volunteer Fire Department',stateCode:state,state:'Connecticut',
  identifier:id,registryKey:'NERIS:'+id,kind:'Fire department',source:{name:'NERIS',url:'https://example.org'}}]);
 const agency:DirectoryProvider={ref:{state,id,source:'neris'},city:'Chaplin',name:'Chaplin Volunteer Fire Department',county:'09150',kind:'fire',zip:'',serviceClassification};
 const license='0024SR';
 const directory=rosterDepartments(state,[agency,agency]);
 assert.equal(directory.get(license),agency);
 assert.deepEqual(serviceClassification.transport,[]);
 assert.deepEqual(serviceClassification.clinical,[]);
 assert.equal(rosterDepartments('ME',[agency]).size,0);
 assert.equal(rosterDepartments('WA',[agency]).size,0);
 assert.equal(rosterDepartments(state,[agency,{...agency,ref:{...agency.ref,id:'FD09150175'}},agency]).get(license),null);
 const wrong={...serviceClassification,observations:serviceClassification.observations.map(o=>({...o,url:'https://example.org'}))};
 assert.equal(rosterDepartments(state,[{...agency,serviceClassification:wrong}]).size,0);
});

import {scheduleAccounts} from './retainedRosterReview';
test('schedule navigation requires a unique same-state billing profile and never creates operational scope',()=>{
 const p:DirectoryProvider={ref:{state:'OR',source:'registry',id:'nppes:1023182417'},name:'Billing account',county:'41003',city:'Corvallis',zip:'',kind:'ems'};
 const id='1023182417';
 assert.equal(scheduleAccounts('OR',[p]).get(id),p);
 assert.equal(p.serviceClassification,undefined);
 assert.equal(scheduleAccounts('OR',[p,p]).get(id),null);
 assert.equal(scheduleAccounts('WA',[p]).size,0);
 assert.equal(scheduleAccounts('OR',[{...p,ref:{...p.ref,id:'nppes:0000000000'}}]).size,0);
 assert.equal(scheduleAccounts('OR',[{...p,ref:{...p.ref,source:'neris'}}]).size,0);
});

import {rosterServiceObservation} from './providerServiceClassification';
import {rosterCountyMatch} from './retainedRosterReview';
import type {DirectoryProvider} from './providerCatalog';

test('Kentucky county listings exclude out-of-state addresses even with identical county names',()=>{
 const names={'21109':'Jackson County','21041':'Carroll County','21121':'Knox County'};
 for(const fips of Object.keys(names)){
  const rows=rosterReview('KY',fips,names)!.rows;
  assert.ok(rows.every(r=>r[11]==='KY'));
 }
 const roster=rosterReview('KY')!;
 const local=roster.rows.filter(r=>r[11]==='KY');
 assert.equal(local.length,213);
 for(const r of local){
  const o=rosterServiceObservation('KY',String(r[1]))!;
  assert.equal(o.original,r[5]+' · '+r[6]);
  for(const tier of ['ALS','BLS'] as const)assert.equal(o.clinical?.includes(tier),String(r[5]).includes(tier));
  if(r[6]==='Rescue'||r[6]==='Community Paramedicine'||r[6]==='Critical Care (Ground)')assert.deepEqual(o.transport,[]);
 }
 assert.equal(rosterServiceObservation('WA','1428'),undefined);
});

test('profile county placement requires a unique in-state conflict-free record',()=>{
 const p={county:'09110',ref:{state:'CT',source:'registry',id:'usfa:CT:03123'}} as DirectoryProvider;
 assert.ok(rosterCountyMatch('CT','09110',p));
 assert.ok(!rosterCountyMatch('ND','09110',p));
 assert.ok(!rosterCountyMatch('CT','09120',p));
 assert.ok(!rosterCountyMatch('CT','09110',null));
 assert.ok(!rosterCountyMatch('CT','09110',{...p,countyConflict:{registry:'09110',streetMatch:'09120'}}));
});
