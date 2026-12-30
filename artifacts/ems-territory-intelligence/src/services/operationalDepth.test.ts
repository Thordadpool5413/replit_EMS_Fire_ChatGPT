import test from 'node:test';
import assert from 'node:assert/strict';
import {operationalDepth} from './operationalDepth';
import {departmentFactsForDisplay,type NerisNativeDepartmentObservation} from './nerisDepartmentFacts';
import {NERIS_DEPARTMENT_LAYER} from './nerisDepartmentFactsContract';
import type {DepartmentMetric} from '../data/providerProfileEvidence';

const ref={state:'WA',source:'neris' as const,id:'FD12345678'};
const counts={firefighters_career_ft:12,ems_only_career_pt:0,unit_count:6,station_count:2};
const retrievedAt='2026-06-15T00:00:00Z';
const {metrics}=departmentFactsForDisplay(ref.id,{counts,capabilities:{},exportDate:null},retrievedAt);
const native={nativeKey:'NERIS:'+ref.id,jurisdiction:ref.state,source:metrics[0].source,
 sourceLayer:NERIS_DEPARTMENT_LAYER,counts,retrievedAt,exportDateReported:false} as NerisNativeDepartmentObservation;

test('NERIS preserves observed department categories and the dated source separately from crew and units',()=>{
 const facts=operationalDepth(ref,[native]);
 assert.deepEqual(facts.map(x=>x.key),['operations.staffing']);
 assert.match(facts[0].value,/Full-time firefighters 12/);
 assert.match(facts[0].value,/Part-time EMS-only personnel 0/);
 assert.doesNotMatch(facts[0].value,/volunteer|stations|units/i);
 assert.match(facts[0].scope,/Retrieved 2026-06-15/);
 assert.equal(operationalDepth(ref,[native,native]).length,0);
 for(const change of [{jurisdiction:'ME'},{nativeKey:'NERIS:FD00000001'},{exportDateReported:true},
   {source:{...native.source,url:NERIS_DEPARTMENT_LAYER+'/query?where=other'}},
   {counts:{firefighters_volunteer:0,station_count:30}},{counts:{...counts,ems_only_volunteer:-1}},
   {counts:{...counts,ems_only_volunteer:1.2}},{counts:{civilians_career_ft:1}}]){
  assert.deepEqual(operationalDepth(ref,[{...native,...change}]),[]);
 }
});
test('the NFIRS reporting year requires the original matched pair and supplies no annual volume field',()=>{
 const route={state:'WA',source:'registry' as const,id:'usfa:WA:00123'};
 const source={date:'2024',label:'USFA NFIRS Public Data Release Lite · FDID WA:00123',
  url:'https://www.arcgis.com/home/item.html?id=ae24acbfd250480b9ae36377218229d8'};
 const n={kind:'nfirs-2024' as const,nativeKey:'FDID:WA:00123',jurisdiction:'WA',reportingYear:2024 as const,shard:'data/providers/nfirs-WA.json'};
 const a:DepartmentMetric={label:'NFIRS primary incident reports',source,reportingPeriod:'2024',value:23,nativeOperationalSource:{...n,primaryReports:23}};
 const b:DepartmentMetric={label:'NFIRS rescue and EMS incident reports',source,reportingPeriod:'2024',value:0,nativeOperationalSource:{...n,rescueEmsReports:0}};
 const facts=operationalDepth(route,[],[b,a]);
 assert.deepEqual(facts.map(x=>x.key),['operations.year']);
 assert.match(facts[0].scope,/23 NFIRS primary reports, including 0 rescue/);
 for(const bad of [[a],[a,b,b],[a,{...b,value:4}],[a,{...b,reportingPeriod:'2023'}],
  [a,{...b,nativeOperationalSource:{...n,jurisdiction:'OR',rescueEmsReports:0}}],
  [a,{...b,value:24,nativeOperationalSource:{...n,rescueEmsReports:24}}],
  [{...a,value:0,nativeOperationalSource:{...n,primaryReports:0}},b]])
  assert.deepEqual(operationalDepth(route,[],bad),[]);
});

test('only explicit rescue and firefighting services count, with no clinical or transport inference',()=>{
 const value={...native,counts:{},capabilities:{fire_services:'UNKNOWN, NO RESCUE, VEHICLE RESCUE, STRUCTURAL FIREFIGHTING, VEHICLE RESCUE'}};
 const facts=operationalDepth(ref,[value]);
 assert.deepEqual(facts.map(f=>[f.key,f.value]),[['operations.service','VEHICLE RESCUE, STRUCTURAL FIREFIGHTING']]);
 assert.deepEqual(operationalDepth(ref,[value],[],true),[]);
 assert.deepEqual(operationalDepth(ref,[{...value,capabilities:{fire_services:'NO MEDICAL, NO FIRE SERVICE'}}]),[]);
 assert.deepEqual(operationalDepth(ref,[value,value]),[]);
 assert.deepEqual(operationalDepth({...ref,state:'OR'},[value]),[]);
});
