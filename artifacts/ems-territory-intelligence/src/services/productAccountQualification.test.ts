import {tpsPreparation} from './tpsPreparation';
import test from 'node:test';
import assert from 'node:assert/strict';
import {makeContext,formatSourceContext,type Projection,type Scalar,type ProviderRef} from './providerSourceContextCore';
import {collectProductAccountEvidence,productAccountPlans,productAccountDiscoveryText,productWorkflowQuestions,productAccountText,accountProductFamilies} from './productAccountQualification';
import {buildProviderSourceContext} from './providerSourceContext';
import {mergeDiscoverySourceContext,serializeDiscoveryCoachFacts} from './discoverySourceContextCore';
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
 const selected=tpsPreparation(c,ref,now).find(p=>p.family==='monitor')!;
 assert.equal(selected.projects[0].stakeholders.length,1);
 assert.match(selected.projects[0].stakeholders[0],/Intended department/);
 assert.doesNotMatch(selected.projects[0].stakeholders[0],/Wrong product|Other project|Unverified program/);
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

test('cached qualification status, reasoning and balances are consistent in every sales preparation consumer',()=>{
 const stale=q({outcome:'active-competitive',stage:'open-competitive-notice',asOf:'2026-12-08',checkedOn:'2026-12-08',freshness:'checked-today',deadline:'2026-12-12',reason:'Exact competitive notice is open',nextAction:'Submit response',funding:{value:5000,asOf:'2026-12-08',basis:'Original reported funds',source,current:true}});
 const future=q({key:'future/monitor',projectId:'future',asOf:'2027-01-01',reason:'Future record'});
 const c={...context(),commercialQualification:[stale,future]};
 const p=productAccountPlans(c,now).find(p=>p.family==='monitor')!;
 assert.equal(p.projects.length,1);const a=p.projects[0].action;
 assert.equal(a.outcome,'replacement-research');assert.equal(a.q.outcome,a.outcome);
 assert.equal(a.q.stage,'notice-status-review');assert.equal(a.q.funding?.current,false);
 assert.equal(a.q.deadline,undefined);assert.equal(a.q.funding?.value,5000);
 for(const output of [productAccountDiscoveryText(p),productAccountText(p,now),formatSourceContext(c,now),mergeDiscoverySourceContext([],ref,c,now).map(f=>f.detail).join(' ')]) {
  assert.match(output,/recheck|Recheck|replacement-research/i);
  assert.doesNotMatch(output,/Exact competitive notice is open|Submit response|Future record/);
 }
 assert.equal(stale.outcome,'active-competitive');assert.equal(stale.funding?.current,true);
});

test('reviewed product-scoped purchasing authority reaches preparation without a qualified equipment project',async()=>{
 const {providerAuthorityLinks}=await import('./procurementAuthorityInventory');
 const {findProviderEvidenceByConfirmedKeys}=await import('../data/providerProfileEvidence');
 const brevard=findProviderEvidenceByConfirmedKeys(['FDID:FL:19182']);
 assert.ok(brevard);
 const existing=providerAuthorityLinks(brevard).find(l=>l.projectId==='brevard-legistar-7981')!;
 assert.ok(existing);
 // Synthetic category scope for the boundary test, not a new provider fact.
 const link={...existing,categories:['monitor']};
 const c={...context(),procurementAuthorities:[link]};
 const monitor=productAccountPlans(c,now).find(p=>p.family==='monitor')!;
 assert.equal(monitor.basis,'purchasing-research');assert.equal(monitor.projects.length,0);
 assert.equal(tpsPreparation(c,ref,now).find(p=>p.family==='monitor')!.historical.length,1);
 assert.equal(tpsPreparation(c,ref,now).find(p=>p.family==='aed')!.historical.length,0);
 assert.equal(monitor.independentAuthorities.length,1);assert.ok(monitor.hasResearch);
 assert.equal(productAccountPlans(c,now).find(p=>p.family==='aed')!.independentAuthorities.length,0);
 assert.match(productAccountText(monitor,now),/Independent reviewed historical authority/);
 assert.match(productAccountDiscoveryText(monitor),/no current delegation or qualified equipment project/);
 assert.match(formatSourceContext(c,now),/Independent reviewed historical authority/);
 assert.ok(mergeDiscoverySourceContext([],ref,c,now).some(f=>f.detail.includes('Independent historical purchasing context')));
});

test('exact clinician role IDs and NPI enable product workflow research without attributing physician performance to the agency',()=>{
 const npi='1234567893',native='https://data.cms.gov/provider-summary',role={'id':'role-1','person.name':'Synthetic physician','person.npi':npi,role:'Medical director'};
 const row={sourceId:npi+'/procedures/1',npi,kind:'procedures',dataset:'source-edition',reportingYear:2024,sourceUrl:native,relationship:'source-reported medical oversight','values.HCPCS_Desc':'Routine ECG using at least 12 leads with interpretation'};
 const clinician=group('physician-procedures','claims',[row]);
 // The production projection expands the exact roleIds array into registered leaves.
 clinician.rows[0].push({field:'roleIds[]',path:'roleIds[1]',value:'role-1'});
 const c=context([group('medical-oversight','people',[role]),clinician]);
 const plans=productAccountPlans(c,now),monitor=plans.find(p=>p.family==='monitor')!;
 assert.equal(monitor.basis,'exploratory');assert.ok(monitor.hasResearch);
 assert.equal(monitor.projects.length,0);assert.equal(monitor.evidence.clinical.length,0);
 assert.equal(monitor.evidence.clinicianContext?.length,1);
 const q=monitor.workflowQuestions.find(q=>q.kind==='clinician-context')!;
 assert.ok(q);assert.equal(q.sources.length,2);assert.equal(q.sources[0].scope,'physician');assert.equal(q.sources[1].groupId,'medical-oversight');
 assert.match(q.limitations,/not agency outcomes/);
 assert.equal(plans.find(p=>p.family==='ventilator')!.evidence.clinicianContext?.length,0);
 assert.ok(productAccountText(monitor,now).includes(q.sources[0].observationId));
 assert.ok(formatSourceContext(c,now).includes(q.sources[1].observationId));
 const facts=mergeDiscoverySourceContext([],ref,c,now);
 const fact=facts.find(f=>f.workflowQuestion?.id===q.id)!;
 assert.ok(fact);assert.equal(fact.researchFamily,'monitor');
 const serialized=serializeDiscoveryCoachFacts(facts,'monitor clinical workflow and medical director');
 assert.ok(serialized.length<=12&&serialized.every(s=>s.length<=1800));
 assert.ok(serialized.some(s=>s.includes(q.sources[0].observationId)&&s.includes(q.sources[1].observationId)&&s.includes('not agency outcomes')));
 assert.deepEqual(mergeDiscoverySourceContext([],{...ref,id:'wrong'},c,now),[]);
 for(const badRole of [{...role,id:'unrelated'},{...role,'person.npi':'9999999999'}]){
  const bad=context([group('medical-oversight','people',[badRole]),clinician]);
  assert.equal(productAccountPlans(bad,now).find(p=>p.family==='monitor')!.evidence.clinicianContext?.length,0);
 }
 const future=context([group('medical-oversight','people',[{...role,'source.date':'2027-01-01'}]),clinician]);
 assert.equal(productAccountPlans(future,now).find(p=>p.family==='monitor')!.evidence.clinicianContext?.length,0);
});

test('native operating context yields independent verification questions, not a product or opportunity qualification',()=>{
 const neris={'source.label':'NERIS department directory · FD12345678','source.date':'2026-11-29','source.url':'https://services5.arcgis.com/lPbcyJOcoLyZmvo6/arcgis/rest/services/NERIS%20Public%20Fire%20Departments/FeatureServer/0/query?'+new URLSearchParams({where:"neris_id = 'FD12345678'"})};
 const fleet={...neris,label:'NERIS registered units (all types)',value:14};
 const staffing={...neris,label:'Volunteer EMS-only personnel',value:0};
 const capabilities={...neris,label:'NERIS reported EMS capabilities',value:'BLS'};
 const c=context([group('operations','operations',[fleet,staffing]),group('service-capabilities','service',[capabilities])]);
 const monitor=productAccountPlans(c,now).find(p=>p.family==='monitor')!;
 assert.equal(monitor.basis,'exploratory');assert.ok(monitor.hasResearch);assert.equal(monitor.projects.length,0);
 assert.deepEqual(monitor.workflowQuestions.map(q=>q.id),['monitor/operations/services','monitor/operations/fleet','monitor/operations/staffing']);
 assert.ok(monitor.workflowQuestions.every(q=>q.limitations.includes('no product demand')));
 const q=monitor.workflowQuestions.find(q=>q.id.endsWith('/staffing'))!;
 assert.ok(q.sources.some(o=>o.fields.some(f=>f.field==='value'&&f.value===0)));
 const onlyFleet=context([group('operations','operations',[fleet])]);
 assert.ok(productAccountPlans(onlyFleet,now).every(p=>!p.hasResearch&&!p.workflowQuestions.length));
 const unrelated=context([group('operations','operations',[{label:'Generic fleet count',value:14}])]);
 assert.ok(productAccountPlans(unrelated,now).every(p=>!p.hasResearch));
});

test('dated USFA station and staffing facts support commercial research only with related EMS evidence',()=>{
 const counts=group('usfa-native-metrics','operations',[
  {registryKey:'FDID:WA:12345',label:'Fire stations',value:0,'source.label':'USFA National Fire Department Registry','source.url':'https://apps.usfa.fema.gov/registry/api/download/national','source.date':'2026-11-26'},
  {registryKey:'FDID:WA:12345',label:'Career firefighters',value:17,'source.label':'USFA National Fire Department Registry','source.url':'https://apps.usfa.fema.gov/registry/api/download/national','source.date':'2026-11-26'}
 ]);
 const bare=context([counts]);
 assert.equal(bare.productAccountEvidence[0].operational.length,2);
 assert.ok(bare.productAccountEvidence.every(e=>productWorkflowQuestions(e).length===0));
 const ems=group('nfirs-native-metrics','operations',[{label:'NFIRS rescue and EMS incident reports',value:12,'source.label':'USFA NFIRS Public Data Release Lite · FDID WA:12345','source.url':'https://www.arcgis.com/home/item.html?id=ae24acbfd250480b9ae36377218229d8'}]);
 const c=context([counts,ems]);
 for(const e of c.productAccountEvidence){
  const questions=productWorkflowQuestions(e);
  assert.ok(questions.some(q=>q.id===e.family+'/operations/stations'&&q.sources.some(s=>s.groupId==='usfa-native-metrics')));
  assert.ok(questions.some(q=>q.id===e.family+'/operations/staffing'&&q.sources.some(s=>s.groupId==='usfa-native-metrics')));
  assert.ok(questions.every(q=>q.limitations.includes('no product demand')));
 }
});

test('TPS retains dated amounts and zero remaining units only for the matching product',()=>{
 const asOf='2026-12-08';
 const qualification=q({
  funding:{value:12500.75,asOf,basis:'Authorized balance',source,current:false},
  remaining:{value:0,asOf,basis:'Order snapshot',source,current:false}
 });
 const plans=tpsPreparation({...context(),commercialQualification:[qualification]},ref,now);
 const monitor=plans.find(p=>p.family==='monitor')!;
 assert.equal(monitor.projects.length,1);
 const [project]=monitor.projects;
 assert.match(project.detail,/available funds 12500\.75 USD as of 2026-12-08 \(historical\) · Authorized balance/);
 assert.match(project.detail,/remaining quantity 0 as of 2026-12-08 \(historical\) · Order snapshot/);
 assert.deepEqual(project.references,[[source.label,source.date,source.url].join(' · ')]);
 assert.ok(plans.filter(p=>p!==monitor).every(p=>!p.projects.length));
 const unknown=tpsPreparation({...context(),commercialQualification:[q()]},ref,now)
  .find(p=>p.family==='monitor')!.projects[0].detail;
 assert.match(unknown,/Available funding unknown/);
 assert.match(unknown,/Remaining quantity unknown/);
});

test('dated product verification follows exact equipment and mentions through Discovery, TPS and coaching',async()=>{
 const {coachingWorkflowOptions}=await import('./fieldCoaching');
 const c=context([
  group('equipment','equipment',[
   {category:'monitor',manufacturer:'Stryker',model:'LIFEPAK 15',status:'In service reported',serviceEnds:'2027-03-01'},
   {category:'aed',model:'Future AED','source.date':'2027-01-01'},
  ]),
  group('equipment-document-references','equipment',[
   {recordId:'g1',sourceField:'purpose',start:0,family:'monitor',matchedText:'LIFEPAK 15'},
   {recordId:'g2',sourceField:'purpose',start:1,family:'monitor',matchedText:'LIFEPAK 15'},
  ])
 ]);
 const plan=productAccountPlans(c,now).find(p=>p.family==='monitor')!;
 assert.equal(plan.projects.length,0);
 const questions=plan.workflowQuestions.filter(q=>q.kind==='asset-review'||q.kind==='purchase-review');
 assert.equal(questions.length,3);
 assert.equal(new Set(questions.map(q=>q.id)).size,3);
 assert.match(questions[0].question,/2027-03-01/);
 const cards=tpsPreparation(c,ref,now),facts=mergeDiscoverySourceContext([],ref,c,now),options=coachingWorkflowOptions(ref,c,now);
 for(const q of questions){
  assert.equal(q.sources.length,1);
  assert.ok(cards.find(card=>card.family==='monitor')?.questions.some(i=>i.references.some(r=>r.includes(q.sources[0].sourceRecordId))));
  assert.equal(facts.find(f=>f.workflowQuestion?.id===q.id)?.topic,q.kind==='asset-review'?'Equipment':'Procurement');
  assert.ok(options.some(o=>o.id===q.id&&o.question===q.question));
 }
 assert.ok(!JSON.stringify(cards).includes('Future AED'));
 assert.deepEqual(coachingWorkflowOptions({...ref,id:'wrong'},c,now),[]);
});

test('BLS AED, ALS monitor and transport prompts preserve separate scope and withhold medical conflicts',()=>{
 const service={original:'BLS NO TRANSPORT',source:source.label,url:source.url,date:source.date,basis:'neris-reported' as const,clinical:['BLS' as const],transport:['Nontransport' as const]};
 const classification={clinical:service.clinical,transport:service.transport,communityParamedicine:false,noMedicalReported:false,conflictingMedicalScope:false,observations:[service]};
 const c={...context(),serviceClassification:classification};
 const plans=productAccountPlans(c,now);
 assert.deepEqual(plans.filter(p=>p.workflowQuestions.length).map(p=>p.family),['aed','cpr']);
 assert.match(plans[0].workflowQuestions[0].question,/pads, batteries/);
 const als={...service,original:'ALS TRANSPORT',clinical:['ALS' as const],transport:['Transport' as const]};
 const both=productAccountPlans({...c,serviceClassification:{...classification,clinical:['ALS','BLS'],transport:['Nontransport','Transport'],observations:[als,service]}},now);
 assert.ok(both.every(p=>p.workflowQuestions.length===1&&p.basis==='exploratory'&&!p.projects.length));
 for(const family of ['monitor','ventilator'])assert.equal(both.find(p=>p.family===family)?.workflowQuestions[0].sources[0].subject,'ALS TRANSPORT');
 for(const patch of [{conflictingMedicalScope:true},{noMedicalReported:true},{observations:[{...service,date:'2027-01-01'}]}]){
  assert.ok(productAccountPlans({...c,serviceClassification:{...classification,...patch}},now).every(p=>!p.workflowQuestions.length));
 }
});

test('a proposal, an approval and related AED supplies do not imply devices in service',()=>{
 const c=context([group('equipment','equipment',[
  {category:'monitor',model:'Example monitor',status:'Proposed purchase'},
  {category:'ventilator',model:'Example vent',status:'Purchase approved'},
  {category:'supplies',deployment:'Public-access AED program',quantity:4,status:'Proposed purchase'},
  {category:'supplies',deployment:'General supplies',quantity:5,status:'Proposed purchase'},
 ])]);
 const plans=productAccountPlans(c,now);
 const questions=plans.flatMap(p=>p.workflowQuestions);
 assert.equal(questions.length,3);
 assert.ok(questions.every(q=>q.kind==='purchase-review'&&!q.question.includes('still in use')));
 assert.ok(questions.some(q=>q.question.includes('approved, revised or declined')));
 assert.ok(questions.some(q=>q.question.includes('receiving record')));
 const aed=plans.find(p=>p.family==='aed')!;
 assert.equal(aed.evidence.equipment.length,0);
 assert.equal(aed.workflowQuestions.length,1);
 assert.match(aed.workflowQuestions[0].limitations,/separate from device quantities/);
});
