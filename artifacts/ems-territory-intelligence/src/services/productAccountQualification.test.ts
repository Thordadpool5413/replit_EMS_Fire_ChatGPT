import test from 'node:test';
import assert from 'node:assert/strict';
import {makeContext,formatSourceContext,type Projection,type Scalar,type ProviderRef} from './providerSourceContextCore';
import {collectProductAccountEvidence,productAccountPlans,productAccountDiscoveryText,productAccountText,accountProductFamilies} from './productAccountQualification';
import {buildProviderSourceContext} from './providerSourceContext';
import {mergeDiscoverySourceContext} from './discoverySourceContextCore';
import type {Qualification} from './opportunityQualification';
import type {CommercialParty} from './commercialPartyEvidence';
const ref:ProviderRef={state:'WA',source:'registry',id:'usfa:WA:12345'};
const now=Date.parse('2026-12-09T12:00:00Z'),day='2026-12-09';
const source={label:'Original dated record',date:'2026-01-01',url:'https://example.gov/report'};
const fields={'source.label':source.label,'source.date':source.date,'source.url':source.url};
const group=(id:string,category:string,records:Record<string,Scalar>[])=>({id,category,subject:id,storage:'Fixture',rows:records.map(r=>Object.entries({...fields,...r}).map(([field,value])=>({field,path:field,value})))});
function context(groups:Projection['groups']=[]){
 const c=makeContext(ref,'?profile='+encodeURIComponent('WA/registry/usfa:WA:12345'),[{groups,counts:{mapped:{},unmapped:{}}}]);
 return {...c,productAccountEvidence:collectProductAccountEvidence(c.observations)};
}
const q=(over:Partial<Qualification>={}):Qualification=>({key:'p1/monitor',projectId:'p1',category:'monitor',outcome:'restricted-purchasing',stage:'unlinked-lifecycle',asOf:day,freshness:'not-checked',reason:'Named vendor award',nextAction:'Confirm execution through permitted channels',sources:[source],limitations:['No open competition'],...over});
const party=(over:Partial<CommercialParty>={}):CommercialParty=>({role:'named-intended-beneficiary',name:'Intended department',recordId:'native-1',projectId:'p1',category:'monitor',source,basis:'Reported intended recipient only',relationship:'exact-project',currentAuthorityVerified:false,currentEndUserVerified:false,...over});
test('all four product families are assessed without inventing equipment or opportunity',()=>{
 const c=context(),plans=productAccountPlans(c,now);
 assert.deepEqual(plans.map(p=>p.family),[...accountProductFamilies]);
 assert.ok(plans.every(p=>p.basis==='exploratory'&&!p.hasResearch&&!p.projects.length));
 assert.equal(productAccountPlans(undefined,now).length,0);
});
test('preserve product evidence, agency clinical scope and independent operational context',()=>{
 const c=context([
  group('equipment-document-references','equipment',[{recordId:'grant-1',sourceField:'purpose',start:0,family:'monitor',matchedText:'LIFEPAK 15',role:'contract-recipient'}]),
  group('quality','quality',[{label:'Reported ROSC',value:17,'clinicalObservation.measureId':'agency-rosc','clinicalObservation.scope':'provider'},{label:'Physician ROSC',value:98,'clinicalObservation.measureId':'individual','clinicalObservation.scope':'physician'}]),
  group('physician-scores','quality',[{sourceId:'phys-1',npi:'1234567890','values.Quality_category_score':99}]),
  group('operations','operations',[{label:'Reported EMS calls',value:700,reportingPeriod:'CY2025'}]),
  group('account-context','operations',[{area:'Clinical workflow',title:'Ventilation protocol',detail:'Reported transport ventilation workflow'}]),
  group('medical-oversight','people',[{id:'role-1','person.name':'Reported physician',role:'Medical director'}])
 ]);
 const plans=productAccountPlans(c,now),monitor=plans.find(p=>p.family==='monitor')!,vent=plans.find(p=>p.family==='ventilator')!;
 assert.equal(monitor.basis,'document-research');assert.equal(monitor.evidence.equipment.length,0);assert.equal(monitor.evidence.documents.length,1);
 assert.equal(monitor.evidence.clinical.length,1);assert.equal(vent.evidence.clinical.length,0);assert.equal(vent.evidence.protocolContext.length,1);
 assert.equal(monitor.evidence.operational.length,1);assert.equal(monitor.evidence.oversight.length,1);
 assert.equal(monitor.projects.length,0);assert.match(productAccountText(monitor,now),/not installed equipment/);
 assert.doesNotMatch(productAccountText(monitor,now),/Physician ROSC|Quality_category_score/);
 assert.match(productAccountDiscoveryText(monitor),/Do not infer current stock/);
 assert.ok(mergeDiscoverySourceContext([],ref,c,now).some(f=>f.detail.includes('Monitor / defibrillators account research')));
 assert.deepEqual(mergeDiscoverySourceContext([],{...ref,id:'wrong'},c,now),[]);
 assert.match(formatSourceContext(c,now),/Monitor \/ defibrillators account research/);
});
test('project association is exact by both project and product; qualification cannot be promoted by context',()=>{
 const c={...context(),commercialQualification:[q(),q({key:'p2/aed',projectId:'p2',category:'aed',outcome:'future-capital'})],commercialParties:[party(),party({name:'Wrong product',category:'aed'}),party({name:'Other project',projectId:'p2'}),party({name:'Unverified program',relationship:'program-context'})]};
 const plans=productAccountPlans(c,now),monitor=plans.find(p=>p.family==='monitor')!;
 assert.equal(monitor.projects.length,1);assert.equal(monitor.projects[0].action.outcome,'restricted-purchasing');
 assert.deepEqual(monitor.projects[0].parties.map(p=>p.name),['Intended department']);
 assert.ok(monitor.projects[0].gaps.includes('Confirm actual current equipment end user and delivery.'));
 assert.ok(monitor.projects[0].gaps.includes('Current product-specific available funds not established.'));
 assert.equal(plans.find(p=>p.family==='ventilator')!.projects.length,0);
 assert.equal(c.commercialQualification[0].outcome,'restricted-purchasing');
});
test('cached active claims, future documents and zero funding never become response-ready through product context',()=>{
 const c={...context([group('equipment-document-references','equipment',[{recordId:'future',sourceField:'purpose',start:0,family:'monitor',matchedText:'LIFEPAK 15','source.date':'2027-01-01'}])]),commercialQualification:[q({outcome:'active-competitive',checkedOn:'2026-12-08',asOf:'2026-12-08',funding:{value:0,asOf:'2026-12-08',basis:'Dated amount',source,current:true}})]};
 const p=productAccountPlans(c,now).find(p=>p.family==='monitor')!;
 assert.equal(p.evidence.documents.length,0);assert.equal(p.projects[0].action.readiness.active,false);
 assert.equal(p.projects[0].action.outcome,'replacement-research');
 assert.ok(p.projects[0].gaps.includes('Current product-specific available funds not established.'));
});

test('documentary reference closure questions never turn an award quantity into owned equipment or purchasing authority',()=>{
 const c=context([group('equipment-document-references','equipment',[{recordId:'award-1',sourceField:'purpose',start:0,family:'cpr',matchedText:'2 LUCAS 3',quantity:2,role:'grant-recipient'}]),group('quality','quality',[{label:'Cardiac arrest ROSC',value:20,'clinicalObservation.measureId':'department-rosc','clinicalObservation.scope':'department'}])]);
 const plan=productAccountPlans(c,now).find(p=>p.family==='cpr')!;
 assert.equal(plan.evidence.clinical.length,1);assert.equal(plan.basis,'document-research');
 assert.deepEqual(plan.evidenceGaps.map(g=>g.id),['owner','inventory','acquisition','service','replacement','procurement']);
 assert.ok(plan.evidenceGaps.every(g=>g.sourceRecords.includes(plan.evidence.documents[0].observationId)));
 assert.match(productAccountText(plan,now),/Evidence closure questions/);assert.match(productAccountDiscoveryText(plan),/First evidence gap/);
 assert.equal(plan.projects.length,0);
});
test('unavailable canonical brief cannot suppress independent product research assessments',()=>{
 const c=buildProviderSourceContext(ref,undefined,undefined,['Canonical public brief']);
 assert.equal(productAccountPlans(c,now).length,4);
 assert.ok(productAccountPlans(c,now).every(p=>p.basis==='exploratory'&&!p.projects.length));
 assert.deepEqual(c.unavailable,['Canonical public brief']);
});
