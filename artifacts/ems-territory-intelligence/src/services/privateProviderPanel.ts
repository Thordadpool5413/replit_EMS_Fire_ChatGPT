import {heldOversightCredential} from './oversightReview';
import {stateEmsDepth} from './stateEmsDepth';
import {providerVisitPlan} from './providerVisitPlan';
import {additionalHeadquarters,directoryDepth,type VerificationCheck} from './directoryDepth';
import {clinicalChecks,clinicalDepth} from './clinicalDepth';
import {equipmentChecks,equipmentDepth} from './equipmentDepth';
import {stationChecks} from './stationReviewDepth';
import {operationalDepth} from './operationalDepth';
import {loadDepartmentBrief} from './departmentBrief';
import {loadClassifiedProviderCatalog,type DirectoryProvider} from './providerCatalog';
import {retainedDepth} from './retainedDepth';
import {officialIndex,loadSupplementalPublicEvidenceResult} from './supplementalPublicEvidence';
import {serviceReviewNote} from './serviceReviewEvidence';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import type {readSourceHistory} from './privateSourceHistory';

export type History=Awaited<ReturnType<typeof readSourceHistory>>;
export type ReviewRow={task:string;revision:number;entry:Record<string,string>};
export type Core={field:string;conflict:boolean;candidate?:string;confirmed:boolean};
const slugOf=(r:ProviderProfileRef)=>r.source+'/'+r.id;
export function regionalComparison(ref:ProviderProfileRef,rows:DirectoryProvider[],keys:string[]){
 if(ref.source!=='regional-ems')return [];
 const index=new Map<string,DirectoryProvider[]>();
 for(const row of rows){
   if(row.ref.state!==ref.state||row.ref.source!=='registry')continue;
   const key=row.ref.id.replace(/^nppes:/,'NPI:').replace(/^usfa:/,'FDID:');
   const group=index.get(key)??[];
   group.push(row);
   index.set(key,group);
 }
 return [...new Set(keys)].map(key=>{
   const group=index.get(key)??[];
   return {key,route:group.length===1?slugOf(group[0].ref):undefined,
    disposition:group.length===1?'One directory target':group.length?'Multiple directory targets':'No direct directory target'};
 });
}

export async function providerPanel(ref:ProviderProfileRef,h:History){
 const slug=slugOf(ref);
 const [catalog,brief,official,additional]=await Promise.allSettled([
   loadClassifiedProviderCatalog(ref.state),loadDepartmentBrief(ref),officialIndex(ref.state),loadSupplementalPublicEvidenceResult(ref)
 ] as const);
 const rows=catalog.status==='fulfilled'?catalog.value:[];
 const matches=rows.filter(r=>r.ref.state===ref.state&&slugOf(r.ref)===slug);
 const row=matches.length===1?matches[0]:undefined;
 const service=row?.serviceClassification;
 const review=service&&row?.serviceTrace?serviceReviewNote(service,row.serviceTrace):undefined;
 const ledger=official.status==='fulfilled'?official.value:undefined;
 const record=ledger?.byProfile[slug];
 const issues:string[]=[];
 if(!row)issues.push('Directory route');
 if(!service||!review)issues.push('Service edition');
 if(!ledger)issues.push('Enrollment and credentials');
 if(brief.status==='rejected')issues.push('Department evidence');
 else issues.push(...brief.value.unavailable);
 const candidates=h.candidates.status==='fulfilled'?h.candidates.value:[];
 const comparisons=catalog.status==='fulfilled'?regionalComparison(ref,rows,candidates.map(c=>c.key)):[];
 const detail=brief.status==='fulfilled'?brief.value:undefined;
 const extra=additional.status==='fulfilled'?additional.value:undefined;
 if(!extra)issues.push('Historical sites and registration');
 else for(const label of extra.unavailable)if(label!=='official')issues.push(label);
 const depth=row?retainedDepth(ref,detail?.records??[],detail?.evidence,extra?.evidence):[];
 const checks:VerificationCheck[]=row?stationChecks(ref):[];
 if(row&&detail){
  const directory=directoryDepth(ref,detail.records,detail.ops);
  const state=stateEmsDepth(ref,detail.records,detail.evidence);
  if(!directory.facts.some(d=>d.key==='organization.relationship')&&
     (ref.source==='neris'||(ref.source==='registry'&&ref.id.startsWith('usfa:')))){
    try{directory.facts.push(...await additionalHeadquarters(ref,detail.records));}
    catch{issues.push('Department headquarters edition');}
  }
  depth.push(...state.facts,...detail.documents,...operationalDepth(ref,detail.nerisDepartmentNative,detail.publicActivity,service?.conflictingMedicalScope),
   ...directory.facts,...clinicalDepth(ref,detail.records,detail.evidence),...equipmentDepth(ref,detail.records,detail.evidence));
  checks.push(...clinicalChecks(ref,detail.evidence),...equipmentChecks(ref,detail.evidence),...(state.checks.length?state.checks:directory.checks));
 }
 const heldRoles=detail?.evidence?.medicalOversight?.filter(heldOversightCredential).map(m=>m.id)??[];
 const visit=row&&detail?providerVisitPlan(ref,detail,depth,checks,!!service?.conflictingMedicalScope):undefined;
 return {visit,comparisons,service,review,issues,detail,record,depth,checks,heldRoles,credentialDate:ledger?.credentialObservedOn,enrollmentDate:ledger?.enrollmentExtractDate};
}
export type Panel=Awaited<ReturnType<typeof providerPanel>>;

export type Register={fields:Record<string,string[]>;supplements:Record<string,string[]>;labels:Record<string,string>;topics:Record<string,string>};
function present(v:unknown){
 return (typeof v==='number'&&Number.isFinite(v))||(typeof v==='string'&&!!v.trim()&&!/^(?:unknown|unreported|none|n\/?a|not (?:available|reported|known|applicable)|tbd|-)$/i.test(v.trim()));
}

// One pair per directory profile and field, regardless of the number of sources or events.
export function fieldCoverage(register:Register,source:Set<string>,blocked:Set<string>,reviews:ReviewRow[]|null){
 const latest=new Map<string,ReviewRow>();
 const lastFacts=new Map<string,ReviewRow>();
 const today=new Date().toISOString().slice(0,10);
 const confirmed=new Set<string>(),conflict=new Set(blocked);
 for(const item of reviews??[]){
   if(item.entry.status==='confirmed'&&item.revision>(lastFacts.get(item.task)?.revision??0))lastFacts.set(item.task,item);
   if(item.revision>(latest.get(item.task)?.revision??0))latest.set(item.task,item);
 }
 for(const {task,entry:e} of latest.values()){
   if(!Object.hasOwn(register.fields,e.topic))continue;
   const fields=[...register.fields[e.topic],...(register.supplements[e.topic]??[])];
   for(const field of fields){
     const key=e.topic+'.'+field;
     // A dispute is task-scoped. Never let a second device erase a valid independent observation.
     const previous=lastFacts.get(task)?.entry;
     if(e.status==='disputed'&&present((previous??e)[field]))conflict.add(key);
     if(e.through&&e.through<today)continue;
     if(e.topic==='outcome'&&(!present(e.cohort)||!present(e.unit)))continue;
     if(e.status==='confirmed'&&present(e.source)&&present(e.observed)&&present(e[field]))confirmed.add(key);
   }
 }
 const groups=Object.entries(register.fields).map(([topic,base])=>{
   const fields=[...new Set([...base,...(register.supplements[topic]??[])])].map(field=>{
     const key=topic+'.'+field;
     return {key,label:register.labels[field]??field,status:blocked.has(key)?'Disputed':confirmed.has(key)?'TM confirmed':conflict.has(key)?'Disputed':source.has(key)?'Source reported':'Gap',separateDispute:confirmed.has(key)&&conflict.has(key)&&!blocked.has(key)};
   });
   return {topic,title:register.topics[topic]??topic,fields};
 });
 const all=groups.flatMap(g=>g.fields);
 return {groups,total:all.length,confirmed:reviews===null?null:all.filter(f=>f.status==='TM confirmed').length,
   supported:all.filter(f=>f.status==='TM confirmed'||f.status==='Source reported').length,
   disputed:all.filter(f=>f.status==='Disputed').length};
}

export function sourceFields(p:Panel,h:History,core:Core[]){
 const source=new Set<string>(),blocked=new Set<string>();
 const values=new Map<string,Set<string>>();
 const add=(key:string,value:unknown)=>{
   if(!present(value))return;
   source.add(key);
   const group=values.get(key)??new Set<string>();
   group.add(String(value));values.set(key,group);
 };
 for(const fact of p.depth??[])add(fact.key,[fact.value,fact.scope,fact.source.label,fact.source.date].join(' · '));
 for(const r of core){
   const key=r.field.toLowerCase()+'.value';
   if(r.conflict)blocked.add(key);
   else add(key,r.candidate);
 }
 if(h.registry.status==='fulfilled'&&h.registry.value){
   for(const f of h.registry.value.fields){
     if(f.label==='Recorded address')add('provideraddress.value',f.value);
     if(f.label==='Registry reference'&&!f.value.includes(':location-'))add('departmentregistry.value',f.value);
   }
 }
 const s=p.service;
 if(s?.conflictingMedicalScope){
   blocked.add('operations.level');blocked.add('operations.transport');
 }else if(s?.observations.length){
   add('operations.level',s.clinical.join(', '));add('operations.transport',s.transport.join(', '));
   for(const o of s.observations)add('operations.service',o.original);
 }
 const e=p.detail?.evidence;
 for(const metric of p.detail?.staffing??[])add('operations.staffing',metric.label+' · '+metric.value);
 for(const loc of e?.serviceAreas??[])add('operations.area',[loc.city,loc.countyFips].filter(Boolean).join(' · '));
 for(const st of e?.stationDirectory?.stations??[]){
   add('operations.station',st.name||st.number);
   if(st.category==='Department'&&present(st.address)){
     add('organization.site',[st.name||st.number,st.address].filter(Boolean).join(' · '));
   }
   if(st.apparatus){add('vehicles.apparatus',st.apparatus);add('vehicles.station',st.name||st.number)}
 }
 for(const c of e?.contacts??[]){
   if(!c.name||!/^(?:fire chief|chief of department|ems chief|director of ems|ems director|fire rescue chief)$/i.test(c.role.trim()))continue;
   add('leadership.leader',c.name);add('leadership.role',c.role);add('leadership.contact',c.email??c.phone);
 }
 for(const q of e?.quality??[]){
   const o=q.clinicalObservation;
   if(!o||o.kind!=='outcome'||o.scope!=='provider'||!q.reportingPeriod)continue;
   add('outcome.registry',o.reporter);add('outcome.measure',q.label);add('outcome.cohort',o.cohort);
   add('outcome.definition',q.context);add('outcome.unit',q.format==='percent'?'Percent':undefined);
   if(/\b(?:pediatric|paediatric|children|adult|infant)\b/i.test(o.cohort))add('outcome.population',o.cohort);
   const year=/^(?:(?:CY|Calendar)\s*)?((?:19|20)\d{2})$/i.exec(q.reportingPeriod.trim())?.[1];
   const range=/^(\d{4}-\d{2}-\d{2})\s*(?:to|–|\/)\s*(\d{4}-\d{2}-\d{2})$/.exec(q.reportingPeriod);
   const exactDate=(v:string)=>Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
   if(year||range&&exactDate(range[1])&&exactDate(range[2])&&range[1]<=range[2]){
     add('outcome.start',year?year+'-01-01':range?.[1]);add('outcome.end',year?year+'-12-31':range?.[2]);
   }
   if(o.numerator!=null&&o.denominator!=null&&Number.isInteger(o.numerator)&&Number.isInteger(o.denominator)&&
      o.denominator>0&&o.numerator>=0&&o.numerator<=o.denominator){
     add('outcome.numerator',o.numerator);add('outcome.denominator',o.denominator);
   }
 }
 for(const m of e?.operations??[]){
   if(m.reportedComparison)continue;
   if(Number.isSafeInteger(m.value)&&m.value>=0){
     if(/^units in service$/i.test(m.label))add('vehicles.units',m.value);
     if(/^reserve units$/i.test(m.label)){
       add('vehicles.reserve',m.value);
       if(m.value>0)add('vehicles.assignment','Reserve · '+m.value);
     }
   }
   if(!m.reportingPeriod||!Number.isSafeInteger(m.value)||m.value<0)continue;
   const year=/^(?:(?:CY|Calendar)\s*)?((?:19|20)\d{2})$/i.exec(m.reportingPeriod)?.[1];
   if(!year)continue;
   if(/^(?:annual )?ems calls$/i.test(m.label)){add('operations.calls',m.value);add('operations.year',year)}
   if(/^(?:annual )?(?:ems |ambulance )?transports$/i.test(m.label)){add('operations.transports',m.value);add('operations.year',year)}
 }
 const disputedRoles=new Set<string>();
 for(const m of e?.medicalOversight??[]){
   if(!/medical director/i.test(m.role))continue;
   if(p.heldRoles?.includes(m.id)){
     disputedRoles.add('medical.director');disputedRoles.add('medical.authority');
     if(present(m.reportedEffectiveOn))disputedRoles.add('medical.effective');
     continue;
   }
   add('medical.director',m.person.name);add('medical.authority',m.scope);add('medical.effective',m.reportedEffectiveOn);
 }
 // A competing credential cannot erase an independent, undisputed appointment.
 for(const key of disputedRoles)if(!source.has(key))blocked.add(key);
 for(const a of e?.funding??[]){
   if(a.supersededBy?.length||a.status!=='Awarded')continue;
   add('grant.purpose',a.title);
   add('grant.recipient',a.recipient);add('grant.award',a.awardCode);
   add('grant.awarded',a.awardedOn);add('grant.amount',a.amount);
   if(present(a.amount))add('grant.currency','USD');
 }
 for(const a of e?.equipment??[]){
   // Scope historical incumbents and authorizations to the documented project.
   // They must never populate an installed model, owner, price or quantity.
   const project=a.assetContext?.capitalProject;
   if(project?.relationship==='exact-project'&&present(project.sourceRecordId)&&present(project.eventOn)){
     const context=project.sourceRecordId+' · '+project.eventOn;
     if(project.incumbentManufacturer&&present(project.incumbentManufacturer)&&!/^ZOLL\b/i.test(project.incumbentManufacturer.trim())){
       add('fleet.competitor',[project.incumbentManufacturer,project.incumbentModel,'Reported incumbent',context].filter(Boolean).join(' · '));
     }
     if(project.stage==='authorization'&&a.status==='Purchase approved'&&present(project.authority)){
       add('purchasing.scope',project.authority+' · Project authorization · '+context);
     }
   }
   if(a.status!=='In service reported')continue;
   add('fleet.deployment',a.deployment??a.status);
   for(const allocation of a.assetContext?.allocations??[]){
     if(allocation.kind==='station')add('fleet.station',allocation.stationNumber??allocation.label);
     if(allocation.kind==='apparatus')add('fleet.apparatusId',allocation.label);
   }
   for(const event of a.assetContext?.events??[]){
     if(event.kind==='in-service')add('fleet.deployed',event.date);
     if(event.kind==='replacement-authorized'&&/^20\d\d$/.test(event.date)&&/replacement year/i.test(event.note))add('fleet.replacement',event.date);
   }
   add('fleet.equipment',a.category);add('fleet.owner',a.owner);add('fleet.manufacturer',a.manufacturer);
   add('fleet.model',a.model);add('fleet.units',a.quantity);add('fleet.warranty',a.warrantyEnds);
   add('fleet.purchased',a.lastPurchasedOn);add('fleet.serviceEnd',a.serviceEnds);
 }
 // Show shared payer history in the source panel, without crediting the operator's coverage.
 if(h.npi&&h.scope.status==='fulfilled'&&h.scope.value?.shared===false&&((h.medicare.status==='fulfilled'&&h.medicare.value?.rows.length)||(h.medicaid.status==='fulfilled'&&h.medicaid.value?.length))){
   add('finance.billingId',h.npi);
   if(h.medicare.status==='fulfilled'&&h.medicare.value?.rows.length){
    add('finance.payer','Medicare');
    for(const row of h.medicare.value.rows)add('finance.entity',row.organizationName);
   }
   if(h.medicaid.status==='fulfilled'&&h.medicaid.value?.length){
    add('finance.payer','Medicaid and CHIP');
    for(const r of h.medicaid.value){
      if(!/^\d{4}$/.test(r.year)||!Number.isSafeInteger(r.paidCents))continue;
      add('finance.start',r.year+'-01-01');add('finance.end',r.year+'-12-31');
      add('finance.category','Published ambulance line payments');add('finance.amount',(r.paidCents/100).toFixed(2));
      add('finance.currency','USD');add('finance.basis','Payment to billing NPI');
    }
   }
 }
 return {source,blocked,values};
}
