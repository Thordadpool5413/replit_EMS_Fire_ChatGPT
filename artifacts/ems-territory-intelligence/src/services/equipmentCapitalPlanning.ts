import type {EquipmentCapitalProject,EquipmentCategory,ProviderEquipmentEvidence} from '../data/providerProfileEvidence';
import {noticeDeadlineIsFuture,noticeResponseEvidence} from './noticeVerification';
import {equipmentQuantityLabel} from './equipmentAssetLifecycle';

export type CapitalProjectState='proposal-review'|'authorization-followup'|'restricted-procurement'|'notice-status-review'|'open-competitive-notice'|'award-order-followup'|'delivery-followup'|'completed'|'cancelled'|'related-deployment-review'|'conflicting-evidence'|'mixed-stage-review';
export const capitalProjectLabels:Record<CapitalProjectState,string>={
 'proposal-review':'Proposal / capital planning research',
 'authorization-followup':'Authorization documented; verify execution',
 'restricted-procurement':'Named-vendor or restricted procurement; not verified open competition',
 'notice-status-review':'Solicitation status requires verification',
 'open-competitive-notice':'Open competitive notice verified as of stated date',
 'award-order-followup':'Award / order follow-up; not open competition',
 'delivery-followup':'Receipt reported; verify deployment',
 completed:'Deployment documented for this project scope',
 cancelled:'Cancellation documented',
 'related-deployment-review':'Related deployment reported; exact project closure unresolved',
 'conflicting-evidence':'Conflicting or incomplete project events; review required',
 'mixed-stage-review':'Different equipment scopes have different project stages; review separately'
};
const isoDay=(s:string|undefined):s is string=>{
 if(!s||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
 const t=Date.parse(s+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s;
};
// Bounds are for ordering only, never published as an invented source date.
function dateBounds(s:string|undefined):[string,string]|undefined{
 if(isoDay(s))return [s,s];
 if(!s)return undefined;
 if(/^\d{4}$/.test(s))return [s+'-01-01',s+'-12-31'];
 if(/^\d{4}-(0[1-9]|1[0-2])$/.test(s)){
  const start=s+'-01',d=new Date(start+'T00:00:00Z');
  if(!Number.isFinite(+d))return undefined;
  d.setUTCMonth(d.getUTCMonth()+1,0);
  return [start,d.toISOString().slice(0,10)];
 }
 return undefined;
}
type Observation={equipment:ProviderEquipmentEvidence;project:EquipmentCapitalProject};
const rank:Record<EquipmentCapitalProject['stage'],number>={proposal:0,authorization:1,'solicitation-open':2,'solicitation-closed':3,award:4,ordered:5,received:6,deployed:7,cancelled:8};
function isPublicSource(url:string){try{const u=new URL(url);return u.protocol==='https:'&&!!u.hostname&&!u.username&&!u.password;}catch{return false;}}
function categoryState(observations:Observation[],asOf:string,now:number):CapitalProjectState{
 const exact=observations.filter(o=>o.project.relationship==='exact-project');
 const ordered=[...exact].sort((a,b)=>rank[b.project.stage]-rank[a.project.stage]||b.project.eventOn.localeCompare(a.project.eventOn));
 const leading=ordered[0]?.project,stages=new Set(exact.map(o=>o.project.stage));
 const relatedDeployment=observations.some(o=>o.project.relationship==='program-context'&&o.project.stage==='deployed');
 if(!leading||!isoDay(asOf)||exact.some(o=>!dateBounds(o.project.eventOn)||dateBounds(o.project.eventOn)![1]>asOf))return 'conflicting-evidence';
 const terminalConflict=stages.has('cancelled')&&stages.has('deployed');
 const reverseSequence=exact.some(a=>exact.some(b=>rank[a.project.stage]>rank[b.project.stage]&&dateBounds(a.project.eventOn)![1]<dateBounds(b.project.eventOn)![0]));
 if(terminalConflict||reverseSequence)return 'conflicting-evidence';
 if(leading.stage==='deployed')return 'completed';
 if(leading.stage==='cancelled')return 'cancelled';
 if(relatedDeployment)return 'related-deployment-review';
 if(leading.stage==='received')return 'delivery-followup';
 if(leading.stage==='award'||leading.stage==='ordered')return 'award-order-followup';
 const restricted=exact.some(o=>['sole-source','cooperative','named-vendor'].includes(o.project.procurementMethod??''));
 if(restricted)return 'restricted-procurement';
 if(leading.stage==='solicitation-open'){
  // A future deadline on a cached document never establishes current status.
  // Multiple distinct notice IDs/deadlines are unresolved unless separately scoped.
  const notices=exact.filter(o=>o.project.stage==='solicitation-open');
  const signatures=new Set(notices.map(o=>[o.project.sourceRecordId,o.project.noticeDeadline,o.project.procurementMethod].join('|')));
  const scopes=new Set(exact.map(o=>o.project.scopeId));
  const ids=new Set(notices.map(o=>o.project.noticeId));
  const eligible=signatures.size===1&&scopes.size===1&&!!leading.scopeId?.trim()&&ids.size===1&&!!leading.noticeId?.trim()&&notices.every(({project})=>{
   const proof=noticeResponseEvidence(project,asOf);
   return project.noticeStatus==='open'&&!!proof&&project.procurementMethod==='competitive'&&isoDay(project.noticeDeadline)&&noticeDeadlineIsFuture(proof,project.noticeDeadline,asOf,now);
  })&&isoDay(leading.eventOn)&&!exact.some(o=>o.project.officialStatusCheckedOn===asOf&&['closed','cancelled'].includes(o.project.noticeStatus??''));
  return eligible?'open-competitive-notice':'notice-status-review';
 }
 if(leading.stage==='solicitation-closed')return 'notice-status-review';
 return leading.stage==='authorization'?'authorization-followup':'proposal-review';
}
function action(state:CapitalProjectState){
 switch(state){
 case 'open-competitive-notice':return 'Check all addenda, eligibility and designated communication channel before responding.';
 case 'completed':case 'delivery-followup':case 'related-deployment-review':return 'Confirm actual deployment, remaining scope and service needs; do not reopen the old purchase.';
 case 'restricted-procurement':case 'award-order-followup':return 'Confirm order execution and future account planning; do not treat the named-vendor purchase as open competition.';
 case 'cancelled':return 'Do not pursue the cancelled project unless a new independently documented notice exists.';
 case 'mixed-stage-review':case 'conflicting-evidence':return 'Resolve the exact project, equipment scope, conflicting dates and current status before qualifying an opportunity.';
 default:return 'Verify adopted budget, approval, procurement method, current stage and responsible authority before positioning products.';
 }
}
/** Input must be a single canonical provider. Never join by model, vendor,
 * amount, date proximity or geography. Preserve each source and quantity basis. */
export function buildCapitalProjects(rows:readonly ProviderEquipmentEvidence[],asOf=new Date().toISOString().slice(0,10),now=Date.now()){
 const groups=new Map<string,Observation[]>();
 for(const equipment of rows){
  const project=equipment.assetContext?.capitalProject;
  if(!project?.projectId.trim()||!project.sourceRecordId.trim()||!project.eventOn.trim()||!isPublicSource(equipment.source.url))continue;
  const event=dateBounds(project.eventOn),published=dateBounds(equipment.source.date);
  if(isoDay(asOf)&&((event&&event[0]>asOf)||(published&&published[0]>asOf)))continue;
  const observations=groups.get(project.projectId)??[];
  observations.push({equipment,project});groups.set(project.projectId,observations);
 }
 return [...groups].map(([projectId,raw])=>{
  const observations=[...raw].sort((a,b)=>a.project.eventOn.localeCompare(b.project.eventOn)||rank[a.project.stage]-rank[b.project.stage]||a.equipment.category.localeCompare(b.equipment.category)||a.project.sourceRecordId.localeCompare(b.project.sourceRecordId));
  const categories=[...new Set(observations.map(o=>o.equipment.category))].sort();
  const scopes=categories.map(category=>{
   const scoped=observations.filter(o=>o.equipment.category===category);
   const state=categoryState(scoped,asOf,now);
   return {category,state,label:capitalProjectLabels[state],nextAction:action(state)};
  });
  const states=new Set(scopes.map(s=>s.state));
  const state:CapitalProjectState=states.has('conflicting-evidence')?'conflicting-evidence':states.size===1?scopes[0].state:'mixed-stage-review';
  const replacementDocumented=observations.some(o=>o.project.relationship==='exact-project'&&(o.project.purpose==='replacement'||o.equipment.assetContext?.events?.some(e=>e.kind==='replacement-proposed'||e.kind==='replacement-authorized')));
  return {projectId,asOf,state,label:capitalProjectLabels[state],observations,scopes,replacementDocumented,nextAction:action(state),activeCompetitiveNotice:state==='open-competitive-notice'};
 }).sort((a,b)=>a.projectId.localeCompare(b.projectId));
}
export type CapitalProject=ReturnType<typeof buildCapitalProjects>[number];
const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
export function capitalObservationFields(o:Observation):[string,string][]{
 const p=o.project,e=o.equipment;
 const fields:[string,string|undefined][]=[
  ['Equipment', [e.manufacturer??e.brand,e.model].filter(Boolean).join(' ')||e.category],
  ['Reported quantity / basis',equipmentQuantityLabel(e)],['Supplier',e.supplier],
  ['Purpose',p.purpose],['Documented reason',p.reason],
   ['Intended apparatus (not confirmed allocation)',p.intendedApparatus],
  ['Reported funding status',p.fundingStatus],['Package amount (not additive or available balance)',typeof p.packageAmount==='number'&&Number.isFinite(p.packageAmount)&&p.packageAmount>=0?usd.format(p.packageAmount):undefined],
  ['Funding basis',p.fundingBasis],['Reported purchasing window',p.purchasingWindow],
  ['Procurement route',p.procurementMethod],['Incumbent manufacturer / model',[p.incumbentManufacturer,p.incumbentModel].filter(Boolean).join(' ')||undefined],
  ['Documented authority',p.authority],['Documented project contact',p.projectContact],
  ['Notice deadline',p.noticeDeadline],['Official status checked',p.officialStatusCheckedOn],
  ['Native scope',p.scopeId],['Document type',p.documentKind],['Notice identifier',p.noticeId],['Notice status',p.noticeStatus],['Addenda checked',p.addendaCheckedOn],
  ["noticeStatusSourceUrl",p.noticeStatusSourceUrl],["noticeAddendaSourceUrl",p.noticeAddendaSourceUrl],["noticeAddendaBasis",p.noticeAddendaBasis],["noticeDeadlineAt",p.noticeDeadlineAt],["noticeTimeZone",p.noticeTimeZone],["noticeSubmissionChannel",p.noticeSubmissionChannel],["supplierEligibility",p.supplierEligibility],["eligibilityCheckedOn",p.eligibilityCheckedOn],["eligibilitySourceUrl",p.eligibilitySourceUrl],["eligibilityBasis",p.eligibilityBasis],["restrictionDisposition",p.restrictionDisposition],["restrictionsCheckedOn",p.restrictionsCheckedOn],["restrictionsSourceUrl",p.restrictionsSourceUrl],["restrictionsBasis",p.restrictionsBasis],
  ['Estimated project start',p.plannedProjectStartsOn],['Estimated project end',p.plannedProjectEndsOn],['Planning fiscal year',p.plannedFiscalYear?.toString()],
  ['Available funds as reported',typeof p.availableFundingAmount==='number'&&Number.isFinite(p.availableFundingAmount)?usd.format(p.availableFundingAmount):undefined],['Funds reported as of',p.availableFundingAsOf],['Funds evidence basis',p.availableFundingBasis],
  ['Remaining purchasing quantity as reported',p.remainingPurchaseQuantity?.toString()],['Remaining quantity reported as of',p.remainingQuantityAsOf],['Remaining quantity basis',p.remainingQuantityBasis],
  ['Documented milestone',p.nextMilestone],['Milestone date',p.nextMilestoneOn],['Evidence limitation',p.limitation]
 ];
 return fields.filter((x):x is [string,string]=>!!x[1]);
}
export function capitalProjectGaps(project:CapitalProject){
 const exact=project.observations.filter(o=>o.project.relationship==='exact-project');
 const gaps:string[]=[];
 if(!exact.some(o=>o.project.purchasingWindow||o.project.noticeDeadline))gaps.push('Purchasing window not documented');
 if(!exact.some(o=>o.project.fundingStatus&&o.project.fundingStatus!=='unknown'))gaps.push('Funding basis not verified');
 if(!exact.some(o=>o.project.availableFundingAmount!==undefined&&o.project.availableFundingAsOf===project.asOf&&o.project.availableFundingBasis))gaps.push('Current uncommitted funding balance not established');
 for(const category of project.scopes.map(s=>s.category)){
  if(!exact.some(o=>o.equipment.category===category&&o.equipment.quantity!==undefined))gaps.push(category+': project quantity not reported');
  if(!exact.some(o=>o.equipment.category===category&&o.project.incumbentManufacturer))gaps.push(category+': incumbent manufacturer not reported for this project');
 }
 if(!exact.some(o=>o.project.authority))gaps.push('Approving authority not documented');
 if(!exact.some(o=>o.project.projectContact))gaps.push('Project-specific contact not documented');
 return gaps;
}
/** Use the reconciled state, not the independent proposal, in call preparation.
 * Each fact retains its own source; never substitute a generic contact or sum packages. */
export function capitalProjectFacts(rows:readonly ProviderEquipmentEvidence[],asOf?:string,now=Date.now()){
 return buildCapitalProjects(rows,asOf,now).flatMap(p=>p.observations.map(o=>({
  label:p.projectId+' · '+p.label,
  source:o.equipment.source,
  detail:[p.label,'As of '+p.asOf,o.project.purpose==='acquisition'?'Documented acquisition scope; not a replacement for this observation':p.replacementDocumented?'Documented replacement scope':'Equipment acquisition / replacement intent not established',o.project.relationship+' · '+o.project.stage+' · '+o.project.eventOn,'Source record '+o.project.sourceRecordId,...capitalObservationFields(o).map(([k,v])=>k+': '+v),o.equipment.details,'Next: '+p.nextAction].join(' · ')
 })));
}
