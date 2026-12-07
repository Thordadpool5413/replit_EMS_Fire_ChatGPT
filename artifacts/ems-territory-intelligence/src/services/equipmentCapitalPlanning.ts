import type {EquipmentCapitalProject,ProviderEquipmentEvidence} from '../data/providerProfileEvidence';

export type CapitalProjectState='proposal-review'|'authorization-followup'|'restricted-procurement'|'notice-status-review'|'open-competitive-notice'|'award-order-followup'|'delivery-followup'|'completed'|'cancelled'|'related-deployment-review'|'conflicting-evidence';
export const capitalProjectLabels:Record<CapitalProjectState,string>={
 'proposal-review':'Proposal / capital planning research',
 'authorization-followup':'Authorization documented; verify execution',
 'restricted-procurement':'Named-vendor or restricted procurement; not open competition',
 'notice-status-review':'Solicitation status requires verification',
 'open-competitive-notice':'Open competitive notice verified as of stated date',
 'award-order-followup':'Award / order follow-up; not open competition',
 'delivery-followup':'Receipt reported; verify deployment',
 completed:'Deployment documented for this project',
 cancelled:'Cancellation documented',
 'related-deployment-review':'Related deployment reported; exact project closure unresolved',
 'conflicting-evidence':'Conflicting project events; review required'
};
const isoDay=(s:string|undefined):s is string=>{
 if(!s||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
 const t=Date.parse(s+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s;
};
type Observation={equipment:ProviderEquipmentEvidence;project:EquipmentCapitalProject};
const closed=new Set<EquipmentCapitalProject['stage']>(['deployed','cancelled']);
const rank:Record<EquipmentCapitalProject['stage'],number>={proposal:0,authorization:1,'solicitation-open':2,'solicitation-closed':3,award:4,ordered:5,received:6,deployed:7,cancelled:8};
/** Input rows must belong to one canonical provider. No joins by model,
 * supplier, amount, date proximity, geography or text similarity. */
export function buildCapitalProjects(rows:readonly ProviderEquipmentEvidence[],asOf=new Date().toISOString().slice(0,10)){
 const groups=new Map<string,Observation[]>();
 for(const equipment of rows){
  const project=equipment.assetContext?.capitalProject;
  if(!project?.projectId.trim()||!project.sourceRecordId.trim()||!project.eventOn.trim()||!/^https:\/\//i.test(equipment.source.url))continue;
  if(isoDay(project.eventOn)&&isoDay(asOf)&&project.eventOn>asOf)continue;
  const observations=groups.get(project.projectId)??[];
  observations.push({equipment,project});groups.set(project.projectId,observations);
 }
 return [...groups].map(([projectId,observations])=>{
  const exact=observations.filter(o=>o.project.relationship==='exact-project');
  const ordered=[...exact].sort((a,b)=>rank[b.project.stage]-rank[a.project.stage]);
  const leading=ordered[0]?.project;
  const stages=new Set(exact.map(o=>o.project.stage));
  const relatedDeployment=observations.some(o=>o.project.relationship==='program-context'&&o.project.stage==='deployed');
  const terminalConflict=stages.has('cancelled')&&stages.has('deployed');
  const reverseSequence=exact.some(a=>exact.some(b=>rank[a.project.stage]>rank[b.project.stage]&&isoDay(a.project.eventOn)&&isoDay(b.project.eventOn)&&a.project.eventOn<b.project.eventOn));
  const restricted=exact.some(o=>o.project.procurementMethod==='sole-source'||o.project.procurementMethod==='cooperative');
  let state:CapitalProjectState='proposal-review';
  if(!leading||terminalConflict||reverseSequence)state='conflicting-evidence';
  else if(closed.has(leading.stage))state=leading.stage==='deployed'?'completed':'cancelled';
  else if(relatedDeployment)state='related-deployment-review';
  else if(leading.stage==='received')state='delivery-followup';
  else if(leading.stage==='award'||leading.stage==='ordered')state='award-order-followup';
  else if(restricted)state='restricted-procurement';
  else if(leading.stage==='solicitation-open'){
   // Fresh same-day official status check, exact identity, valid future deadline,
   // and explicitly competitive route are mandatory. Cached future dates alone
   // are not proof of a still-open opportunity. Same-day deadline needs time verification.
   const eligible=isoDay(asOf)&&isoDay(leading.eventOn)&&leading.eventOn<=asOf&&leading.officialStatusCheckedOn===asOf&&isoDay(leading.noticeDeadline)&&leading.noticeDeadline>asOf&&leading.procurementMethod==='competitive';
   state=eligible?'open-competitive-notice':'notice-status-review';
  }else if(leading.stage==='solicitation-closed')state='notice-status-review';
  else if(leading.stage==='authorization')state='authorization-followup';
  const nextAction=state==='open-competitive-notice'?'Check all addenda, eligibility and designated communication channel before responding.':state==='completed'||state==='delivery-followup'||state==='related-deployment-review'?'Confirm actual deployment, remaining scope and service needs; do not reopen the old purchase.':state==='restricted-procurement'||state==='award-order-followup'?'Confirm order execution and future account planning; do not treat the named-vendor purchase as open competition.':state==='cancelled'?'Do not pursue the cancelled project unless a new independently documented notice exists.':'Verify adopted budget, approval, procurement method, current stage and responsible authority before positioning products.';
  return {projectId,state,label:capitalProjectLabels[state],observations,nextAction,activeCompetitiveNotice:state==='open-competitive-notice'};
 }).sort((a,b)=>a.projectId.localeCompare(b.projectId));
}
