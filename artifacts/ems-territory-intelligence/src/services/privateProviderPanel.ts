import {loadDepartmentBrief} from './departmentBrief';
import {loadClassifiedProviderCatalog,type DirectoryProvider} from './providerCatalog';
import {officialIndex} from './supplementalPublicEvidence';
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
 const [catalog,brief,official]=await Promise.allSettled([
   loadClassifiedProviderCatalog(ref.state),loadDepartmentBrief(ref),officialIndex(ref.state)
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
 return {comparisons,service,review,issues,detail,record,credentialDate:ledger?.credentialObservedOn,enrollmentDate:ledger?.enrollmentExtractDate};
}
export type Panel=Awaited<ReturnType<typeof providerPanel>>;

export type Register={fields:Record<string,string[]>;supplements:Record<string,string[]>;labels:Record<string,string>;topics:Record<string,string>};
function present(v:unknown){
 return (typeof v==='number'&&Number.isFinite(v))||(typeof v==='string'&&!!v.trim()&&!/^(?:unknown|unreported|none|n\/?a|not (?:available|reported|known|applicable)|tbd|-)$/i.test(v.trim()));
}

// One pair per directory profile and field, regardless of the number of sources or events.
export function fieldCoverage(register:Register,source:Set<string>,blocked:Set<string>,reviews:ReviewRow[]|null){
 const latest=new Map<string,ReviewRow>();
 const confirmed=new Set<string>(),conflict=new Set(blocked);
 for(const item of reviews??[]){
   if(item.revision>(latest.get(item.task)?.revision??0))latest.set(item.task,item);
 }
 for(const {entry:e} of latest.values()){
   if(!Object.hasOwn(register.fields,e.topic))continue;
   const fields=[...register.fields[e.topic],...(register.supplements[e.topic]??[])];
   for(const field of fields){
     const key=e.topic+'.'+field;
     if(e.status==='disputed')conflict.add(key);
     if(e.status==='confirmed'&&present(e.source)&&present(e.observed)&&present(e[field]))confirmed.add(key);
   }
 }
 const groups=Object.entries(register.fields).map(([topic,base])=>{
   const fields=[...new Set([...base,...(register.supplements[topic]??[])])].map(field=>{
     const key=topic+'.'+field;
     return {key,label:register.labels[field]??field,status:conflict.has(key)?'Disputed':confirmed.has(key)?'TM confirmed':source.has(key)?'Source reported':'Gap'};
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
 const add=(key:string,value:unknown)=>{if(present(value))source.add(key)};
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
   add('operations.level',s.clinical[0]);add('operations.transport',s.transport[0]);
 }
 const e=p.detail?.evidence;
 for(const m of e?.medicalOversight??[]){
   if(!/medical director/i.test(m.role))continue;
   add('medical.director',m.person.name);add('medical.authority',m.scope);add('medical.effective',m.reportedEffectiveOn);
 }
 for(const a of e?.funding??[]){
   if(a.supersededBy?.length||a.status!=='Awarded')continue;
   add('grant.recipient',a.recipient);add('grant.award',a.awardCode);
   add('grant.awarded',a.awardedOn);add('grant.amount',a.amount);
   if(present(a.amount))add('grant.currency','USD');
 }
 for(const a of e?.equipment??[]){
   if(a.status!=='In service reported')continue;
   add('fleet.equipment',a.category);add('fleet.owner',a.owner);add('fleet.manufacturer',a.manufacturer);
   add('fleet.model',a.model);add('fleet.units',a.quantity);add('fleet.warranty',a.warrantyEnds);
   add('fleet.purchased',a.lastPurchasedOn);add('fleet.serviceEnd',a.serviceEnds);
 }
 if(h.npi&&((h.medicare.status==='fulfilled'&&h.medicare.value?.rows.length)||(h.medicaid.status==='fulfilled'&&h.medicaid.value?.length))){
   add('finance.billingId',h.npi);add('finance.payer','retained payer');
 }
 return {source,blocked};
}
