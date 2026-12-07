import type {EquipmentCategory,ProviderEquipmentEvidence,ProviderEvidence,ProviderEvidenceSource} from '../data/providerProfileEvidence';
import {buildCapitalProjects,type CapitalProject,type CapitalProjectState} from './equipmentCapitalPlanning';
import {noticeHasCurrentSourceProof,noticeResponseEvidence,isEvidenceUrl,type NoticeResponseEvidence} from './noticeVerification';
import {replacementEvidence,manufacturerLifecycleContext} from './equipmentAssetLifecycle';

export const commercialLabels={
 'active-competitive':'Active competitive opportunity',
 'future-capital':'Future capital opportunity',
 'replacement-research':'Replacement research opportunity',
 'restricted-purchasing':'Restricted purchasing opportunity',
 'completed-cancelled':'Completed or cancelled opportunity'
} as const;
export type CommercialOutcome=keyof typeof commercialLabels;
type O=CapitalProject['observations'][number];
type EvidenceValue<T>={value:T;asOf:string;basis:string;source:ProviderEvidenceSource;current:boolean};
export type Qualification={
 key:string;projectId?:string;category:EquipmentCategory;outcome:CommercialOutcome;stage:CapitalProjectState|'unlinked-lifecycle';asOf:string;
 freshness:'checked-today'|'stale-check'|'not-checked';checkedOn?:string;
 reason:string;nextAction:string;plannedWindow?:string;deadline?:string;nextMilestone?:string;
 authority?:string;procurementMethod?:string;projectContact?:string;incumbent?:string;incumbentManufacturer?:string;funding?:EvidenceValue<number>;remaining?:EvidenceValue<number>;
 noticeEvidence?:NoticeResponseEvidence;authorized?:EvidenceValue<number>;sources:ProviderEvidenceSource[];limitations:string[];
};
const day=(s:unknown):s is string=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const amount=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e15;
const qty=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const text=(s:unknown):s is string=>typeof s==='string'&&!!s.trim();
const sourceKey=(s:ProviderEvidenceSource)=>JSON.stringify([s.url,s.date,s.label]);
const uniqueSources=(s:ProviderEvidenceSource[])=>[...new Map(s.map(x=>[sourceKey(x),x])).values()];
function consensus(rows:O[],select:(o:O)=>string|undefined){
 const values=[...new Set(rows.map(select).filter(text))];
 return values.length===1?values[0]:undefined;
}
function latestValue(rows:O[],asOf:string,get:(o:O)=>{value:unknown;date:unknown;basis:unknown},valid:(v:unknown)=>v is number):{value?:EvidenceValue<number>;conflict:boolean}{
 // Require a named scope; a contract ceiling or purchase count is not a balance.
 const input=rows.filter(o=>text(o.project.scopeId)).map(o=>({...get(o),o})).filter(x=>day(x.date)&&x.date<=asOf&&valid(x.value)&&text(x.basis));
 const latest=input.map(x=>String(x.date)).sort().at(-1);
 if(!latest)return {conflict:false};
 const same=input.filter(x=>x.date===latest),values=new Set(same.map(x=>x.value));
 if(values.size!==1)return {conflict:true};
 const x=same.sort((a,b)=>sourceKey(a.o.equipment.source).localeCompare(sourceKey(b.o.equipment.source)))[0];
 return {conflict:false,value:{value:x.value as number,asOf:latest,basis:String(x.basis),source:x.o.equipment.source,current:latest===asOf}};
}
function projectWindow(rows:O[],asOf:string){
 const options=rows.filter(o=>{
  const p=o.project;
  if(p.plannedProjectStartsOn!==undefined||p.plannedProjectEndsOn!==undefined)return day(p.plannedProjectStartsOn)&&day(p.plannedProjectEndsOn)&&p.plannedProjectStartsOn<=p.plannedProjectEndsOn&&p.plannedProjectEndsOn>asOf;
  return Number.isInteger(p.plannedFiscalYear)&&p.plannedFiscalYear!>Number(asOf.slice(0,4))&&p.plannedFiscalYear!<=2100;
 });
 // Do not treat alternative versions as additive. More than one distinct
 // window is unresolved until its amendment/supersession is explicitly reviewed.
 const values=[...new Set(options.map(o=>{const p=o.project;return day(p.plannedProjectStartsOn)&&day(p.plannedProjectEndsOn)?'Estimated project period '+p.plannedProjectStartsOn+' to '+p.plannedProjectEndsOn:'Reported planning fiscal year '+p.plannedFiscalYear;}))];
 return values.length===1?values[0]:undefined;
}
function qualify(project:CapitalProject,category:EquipmentCategory,stage:CapitalProjectState,asOf:string):Qualification{
 const all=project.observations.filter(o=>o.equipment.category===category),exact=all.filter(o=>o.project.relationship==='exact-project');
 const scopeIds=new Set(exact.map(o=>o.project.scopeId).filter(text));
 const explicitScope=scopeIds.size===1&&exact.every(o=>o.project.scopeId===[...scopeIds][0]);
 const scopeConflict=scopeIds.size>1||(scopeIds.size===1&&!explicitScope);
 const checked=exact.map(o=>o.project.officialStatusCheckedOn).filter((x):x is string=>day(x)&&x<=asOf).sort().at(-1);
 const freshness=checked===asOf?'checked-today':checked?'stale-check':'not-checked';
 const plannedWindow=projectWindow(exact,asOf);
 const funding:ReturnType<typeof latestValue>=explicitScope?latestValue(exact,asOf,o=>({value:o.project.availableFundingAmount,date:o.project.availableFundingAsOf,basis:o.project.availableFundingBasis}),amount):{conflict:false};
 const remaining:ReturnType<typeof latestValue>=explicitScope?latestValue(exact,asOf,o=>({value:o.project.remainingPurchaseQuantity,date:o.project.remainingQuantityAsOf,basis:o.project.remainingQuantityBasis}),qty):{conflict:false};
 const authorized:ReturnType<typeof latestValue>=explicitScope?latestValue(exact,asOf,o=>({value:o.project.stage==='authorization'&&o.equipment.assetContext?.quantityBasis==='authorized'?o.equipment.quantity:undefined,date:o.project.eventOn,basis:'Source-reported authorization quantity; not an order, remaining quantity or deployment.'}),qty):{conflict:false};
 const notices=exact.filter(o=>o.project.stage==='solicitation-open');
 const freshNotice=explicitScope&&notices.length>0&&notices.every(o=>text(o.project.noticeId)&&o.project.noticeStatus==='open'&&noticeHasCurrentSourceProof(o.project,asOf)&&o.project.procurementMethod==='competitive'&&day(o.project.noticeDeadline)&&o.project.noticeDeadline>asOf)&&new Set(notices.map(o=>o.project.noticeId)).size===1&&new Set(notices.map(o=>o.project.noticeDeadline)).size===1;
 const noticeProof=notices.map(o=>noticeResponseEvidence(o.project,asOf));
 const noticeEvidence=noticeProof.length&&noticeProof.every(v=>v&&JSON.stringify(v)===JSON.stringify(noticeProof[0]))?noticeProof[0]:undefined;
 const currentClosed=exact.some(o=>o.project.officialStatusCheckedOn===asOf&&['closed','cancelled'].includes(o.project.noticeStatus??''));
 const limitations:string[]=[];
 if(!explicitScope)limitations.push('A complete single native project scope is not established; no current balance or remaining quantity calculated.');
 if(scopeConflict||funding.conflict||remaining.conflict)limitations.push('Conflicting scope or reported balances require reconciliation.');
 if(freshness!=='checked-today')limitations.push('No current same-day official status confirmation.');
 if(!funding.value)limitations.push('Available uncommitted funding not documented; package amounts and payments are not a balance.');
 if(!remaining.value)limitations.push('Remaining purchasing quantity not documented; original request, order and delivery quantities are not subtracted.');
 if(!consensus(exact,o=>o.project.authority))limitations.push('Approving or purchasing authority is unverified or conflicting.');
 if(!consensus(exact,o=>o.project.projectContact))limitations.push('Project-specific contact is unreported or conflicting.');
 let outcome:CommercialOutcome='replacement-research',reason='Documented project or equipment evidence requires current status and scope discovery.',nextAction='Verify the latest capital plan, adopted budget, procurement history, project scope and permissible contact.';
 if(!scopeConflict&&!funding.conflict&&!remaining.conflict&&stage!=='conflicting-evidence'&&project.state!=='conflicting-evidence'){
  if(stage==='completed'||stage==='cancelled'){
   outcome='completed-cancelled';reason=stage==='completed'?'Exact equipment scope has documented deployment.':'Exact project scope has documented cancellation.';nextAction='Do not pursue this acquisition. Verify a separate service or future replacement need only if documented.';
  }else if(['restricted-procurement','award-order-followup','delivery-followup'].includes(stage)){
   outcome='restricted-purchasing';reason='Named/restricted procurement or subsequent award, order or receipt prevents treating this scope as open competition.';nextAction='Verify contract execution, delivery, permissible communication and independent future needs.';
  }else if(stage==='open-competitive-notice'&&freshNotice&&!!noticeEvidence&&!currentClosed&&!(remaining.value?.current&&remaining.value.value===0)){
   outcome='active-competitive';reason='Exact competitive notice, current official open status and addenda check, future deadline, and unambiguous scope.';nextAction='Review eligibility and all addenda; use only the designated procurement channel before the official deadline.';
  }else if((stage==='proposal-review'||stage==='authorization-followup')&&plannedWindow&&!currentClosed){
   outcome='future-capital';reason='A source-reported capital project has a planned period extending into the future; no open solicitation is established.';nextAction='Confirm the current adopted CIP, project status, funding, evaluation criteria and authorized stakeholders before account development.';
  }
 }
 if(stage==='related-deployment-review')nextAction='Confirm exact project closure and any genuinely remaining purchasing scope; do not reopen the historical proposal.';
 if(stage==='notice-status-review'||stage==='open-competitive-notice'&&outcome!=='active-competitive')nextAction='Recheck the official notice, addenda, deadline, cancellation and exact remaining scope before responding.';
 const milestone=consensus(exact,o=>day(o.project.nextMilestoneOn)&&o.project.nextMilestoneOn>=asOf&&text(o.project.nextMilestone)?o.project.nextMilestoneOn+' · '+o.project.nextMilestone:undefined);
 return {key:project.projectId+'/'+category,projectId:project.projectId,category,outcome,stage,asOf,freshness,checkedOn:checked,reason,nextAction,plannedWindow,deadline:outcome==='active-competitive'?notices[0].project.noticeDeadline:undefined,nextMilestone:milestone,authority:consensus(exact,o=>o.project.authority),procurementMethod:consensus(exact,o=>o.project.procurementMethod),projectContact:consensus(exact,o=>o.project.projectContact),incumbent:consensus(exact,o=>[o.project.incumbentManufacturer,o.project.incumbentModel].filter(Boolean).join(' ')||undefined),incumbentManufacturer:explicitScope?consensus(exact,o=>o.project.incumbentManufacturer):undefined,funding:funding.value,remaining:remaining.value,authorized:authorized.value,noticeEvidence:outcome==='active-competitive'?noticeEvidence:undefined,sources:uniqueSources([...all.map(o=>o.equipment.source),...(noticeEvidence?[{url:noticeEvidence.statusUrl,date:asOf,label:'Official notice status evidence'},{url:noticeEvidence.addendaUrl,date:asOf,label:'Official addenda review evidence'},...([['Supplier eligibility',noticeEvidence.eligibilityUrl,noticeEvidence.eligibilityOn],['Purchasing restrictions',noticeEvidence.restrictionUrl,noticeEvidence.restrictionOn]] as const).flatMap(([label,url,date])=>isEvidenceUrl(url)&&date&&day(date)&&date<=asOf?[{label,url,date}]:[])]:[])]),limitations};
}
function eligibleResearch(row:ProviderEquipmentEvidence){
 const lifecycle=replacementEvidence(row);
 return !!(row.assetContext?.events?.some(e=>e.kind==='replacement-proposed'||e.kind==='replacement-authorized'||e.kind==='replacement-reported')||lifecycle.dates.length||manufacturerLifecycleContext(row)||row.status==='In service reported'||row.status==='Documented historically'||row.status==='Service agreement');
}
/** Canonical provider only. A category-level research record is not a new project,
 * and missing data remains outside the five opportunity outcomes. */
export function qualifyProviderOpportunities(rows:readonly ProviderEquipmentEvidence[],asOf=new Date().toISOString().slice(0,10)):Qualification[]{
 if(!day(asOf))throw Error('Valid UTC evaluation date required.');
 const projects=buildCapitalProjects(rows,asOf);
 const items=projects.flatMap(p=>p.scopes.map(s=>qualify(p,s.category,s.state,asOf)));
 const unlinked=rows.filter(r=>!r.assetContext?.capitalProject&&eligibleResearch(r)&&/^https:\/\//i.test(r.source.url)&&(!day(r.source.date)||r.source.date<=asOf));
 for(const category of new Set(unlinked.map(r=>r.category))){
  const observations=unlinked.filter(r=>r.category===category);
  const dated=observations.filter(r=>r.status==='In service reported'&&day(r.source.date)&&r.source.date<=asOf&&['response-fleet','public-access','department-allocation'].includes(r.assetContext?.scope??''));
  const makes=new Set(dated.map(r=>r.manufacturer?.trim()).filter(text));
  const incumbentManufacturer=dated.length>0&&dated.every(r=>text(r.manufacturer))&&makes.size===1?[...makes][0]:undefined;
  items.push({key:'unlinked/'+category,category,outcome:'replacement-research',stage:'unlinked-lifecycle',asOf,freshness:'not-checked',incumbentManufacturer,reason:'Dated equipment, maintenance or lifecycle observations exist without an exact project link.',nextAction:'Confirm current installed equipment, condition, ownership, replacement planning and authorized purchasing process.',sources:uniqueSources(observations.map(r=>r.source)),limitations:['No exact capital project or live procurement established.']});
 }
 const order=Object.keys(commercialLabels);
 return items.sort((a,b)=>order.indexOf(a.outcome)-order.indexOf(b.outcome)||a.key.localeCompare(b.key));
}
export function qualificationText(q:Qualification){
 const money=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n);
 return [commercialLabels[q.outcome],q.category,q.projectId??'No linked project','Evaluated '+q.asOf+' UTC',q.reason,
 q.checkedOn?'Official status check '+q.checkedOn:'Official current status not checked',
 q.plannedWindow,q.deadline&&'Notice deadline '+q.deadline,q.nextMilestone&&'Documented milestone '+q.nextMilestone,
 q.incumbent&&'Incumbent '+q.incumbent,q.authority&&'Authority '+q.authority,q.procurementMethod&&'Purchasing process '+q.procurementMethod,q.projectContact&&'Project contact '+q.projectContact,
 q.funding?'Source-reported available funds '+money(q.funding.value)+' as of '+q.funding.asOf+(q.funding.current?'':' (historical)')+' · '+q.funding.basis:'Available funding unknown',
 q.authorized&&'Source-reported authorized quantity '+q.authorized.value+' as of '+q.authorized.asOf+' (not remaining quantity)',q.noticeEvidence&&'Notice/addenda sources reviewed: '+q.noticeEvidence.addendaBasis,q.noticeEvidence?.channel&&'Designated channel: '+q.noticeEvidence.channel,
 q.remaining?'Source-reported remaining quantity '+q.remaining.value+' as of '+q.remaining.asOf+(q.remaining.current?'':' (historical)')+' · '+q.remaining.basis:'Remaining quantity unknown',
 'Next action: '+q.nextAction,...q.limitations].filter(Boolean).join(' · ');
}
/** Payments and approvals join only by an explicit identical transaction ID.
 * No sum, no quantity deduction, no implied acquisition stage. */
export function exactProjectTransactions(e:ProviderEvidence|undefined,projectId:string){
 return [...(e?.procurement??[]),...(e?.funding??[])].filter(r=>r.transactionId===projectId);
}
