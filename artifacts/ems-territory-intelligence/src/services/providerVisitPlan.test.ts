import test from 'node:test';
import assert from 'node:assert/strict';
import {providerVisitPlan, visitPlanText} from './providerVisitPlan';
import {structuredHeadquarters, directoryDepth,type VerificationCheck} from './directoryDepth';
import type {CallBrief} from './retainedAccountReview';
import {nerisObjectUrl,type NerisCatalogDepartment} from './nerisStationCatalog';
import type {PublicProviderProfile} from './publicProviderProfile';

const ref={state:'OH',source:'state-ems' as const,id:'12-113'};
const agency={name:'Example EMS',registryKey:'STATE-EMS:OH:agency-code:12-113',stateCode:'OH',state:'Ohio',city:'Example',
 kind:'EMS organization' as const,identifier:'State agency code 12-113',source:{name:'Roster',date:'2026-05-05',url:'https://example.org/file'}};
const brief:CallBrief={records:[agency],contacts:[],billingContacts:[],payments:[],publicActivity:[],medicare:[],awards:[],evidence:undefined};
const source={label:'Example report',date:'2024',url:'https://example.org/report'};
const check=(topic:VerificationCheck['topic'],value:string)=>({topic,value,source,question:'Who can verify this?'});
test('visit plan has six independent questions and no inferred roles, contacts, history or dates',()=>{
 const p=providerVisitPlan(ref,brief,[],[])!;
 assert.equal(p.topics.length,6);
 assert.ok(p.topics.every(t=>t.status==='Ask'&&t.records.length===0&&t.ask));
 assert.equal(p.contact,undefined);
 assert.equal(providerVisitPlan({...ref,id:'12-117'},brief,[],[]),undefined);
 assert.equal(providerVisitPlan(ref,{...brief,records:[agency,agency]},[],[]),undefined);
 assert.ok(visitPlanText(p).includes('OH/state-ems/12-113'));
});
test('roster conflicts do not identify a medical director and process data stay out of outcomes',()=>{
 const v=providerVisitPlan(ref,brief,[],[check('Medical oversight','Service identity disputed · Withheld Person'),
  check('Roster review','Unresolved roster match · 12-113'),check('Clinical process','Aggregate process'),
  check('Equipment','Grant purpose · AED request')])!;
 assert.equal(v.topics[0].status,'Resolve identity');
 assert.equal(v.topics[1].status,'Process only');
 assert.equal(v.topics[2].status,'Verify use');
 assert.equal(v.topics[3].records.length,0);
 assert.equal(v.topics[4].status,'Grant only');
 assert.equal(v.topics[5].records.length,0);
 assert.doesNotMatch(visitPlanText(v),/Withheld Person/);
});
test('historical service is a timing question and the incumbent stays with the exact project',()=>{
 const evidence={registryKey:agency.registryKey,registryName:agency.name,equipment:[{
  category:'monitor' as const,details:'Repair',serviceEnds:'2025-05-01',status:'Service agreement' as const,source,
  assetContext:{scope:'maintenance-scope' as const,quantityBasis:'service-covered' as const,
    capitalProject:{relationship:'exact-project' as const,projectId:'one',stage:'authorization' as const,
      sourceRecordId:'source',eventOn:'2024-05-01',incumbentManufacturer:'Example',incumbentModel:'ABC'}}}]};
 const plan=providerVisitPlan(ref,{...brief,evidence},[],[])!;
 assert.match(plan.topics[3].records[0].text,/Example · ABC/);
 assert.equal(plan.topics[4].status,'Decision or agreement');
 assert.match(plan.topics[5].records[0].text,/Service end 2025-05-01/);
 assert.doesNotMatch(visitPlanText(plan),/due on|2026-05-01/);
 const other=providerVisitPlan(ref,{...brief,evidence:{...evidence,registryKey:'FDID:OH:12345'}},[],[])!;
 assert.ok(other.topics.every(t=>!t.records.length));
});
test('headquarters from separate street and box components never credits a named station or mailing box',()=>{
 const id='FD36059091',name='Test Department',date='2026-11-26',url=nerisObjectUrl(0,1);
 const d:NerisCatalogDepartment={id,state:'NY',name,oid:1,address:['12 Main St','PO Box 44','Town','NY','11111'],
  stations:[],departmentType:null,reportedStationCount:null,entityType:null,coordinates:null,exportDate:Date.parse(date)};
 const address=d.address.join(', ');
 const r:PublicProviderProfile={name,stateCode:'NY',state:'New York',kind:'Fire department',city:'Town',zip:'11111',registryKey:'NERIS:'+id,
  source:{name:'USFA NERIS',url,date},locationLabel:'NERIS reported headquarters',recordedAddress:address,identifier:id,
  identity:{identifier:id,sourceName:'NERIS',stateCode:'NY',sourceUrl:url,sourceDate:date,retrievedAt:date,name,city:'Town',address}};
 const route={state:'NY',source:'neris' as const,id};
 assert.equal(directoryDepth(route,[r]).facts.length,0);
 const facts=structuredHeadquarters(route,r,d);
 assert.deepEqual(facts.map(f=>f.key),['organization.relationship']);
 assert.doesNotMatch(facts[0].scope,/Box 44/);
 for(const bad of [{...d,oid:42},{...d,name:'Other'},{...d,id:'FD36059001'},{...d,exportDate:null}]){
  assert.deepEqual(structuredHeadquarters(route,r,bad),[]);
 }
 assert.deepEqual(structuredHeadquarters(route,{...r,withholdGeography:true},d),[]);
});
