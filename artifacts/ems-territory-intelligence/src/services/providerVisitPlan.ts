import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import type {ProviderEvidenceSource} from '../data/providerProfileEvidence';
import type {DepthFact} from './retainedDepth';
import type {VerificationCheck} from './directoryDepth';
import type {CallBrief} from './retainedAccountReview';
import {departmentAliases,profileSourceKey} from './departmentIdentity';
import {directoryEntry} from './providerCallPrep';
import {professionalSource, professionalPhone} from './professionalContacts';
import {providerEquipmentLabels} from './providerCardIntelligence';
import {deviceReview} from './providerFollowUp';

type Source=Pick<ProviderEvidenceSource,'label'|'date'|'url'>;
type Entry={text:string;source:Source};
export type VisitTopic={label:string;status:string;ask:string;records:Entry[]};
const join=(...items:(string|undefined|null|false)[])=>items.filter(Boolean).join(' · ');
const usable=(s:Source)=>!!(s.label.trim()&&s.date.trim()&&professionalSource(s.url));
const entry=(text:string,source:Source):Entry=>({text,source:{label:source.label,date:source.date,url:source.url}});
const distinct=(items:Entry[])=>[...new Map(items.filter(r=>r.text&&usable(r.source)).map(r=>[JSON.stringify(r),r])).values()];

// Visit topics are a reading aid. They never write to the checklist, change
// eligibility or join a saved account to a possible directory candidate.
export function providerVisitPlan(ref:ProviderProfileRef,b:CallBrief,depth:DepthFact[],checks:VerificationCheck[],conflict=false){
 const key=profileSourceKey(ref),keys=new Set([key,...departmentAliases(ref.state,key)]);
 const location=ref.source==='registry'&&ref.id.startsWith('usfa:'+ref.state+':location-');
 const direct=(b.records??[]).filter(r=>r.stateCode===ref.state&&(location?!r.registryKey&&!r.identity:
   r.registryKey===(key.startsWith('FDID:')?key.toUpperCase():key)));
 if(direct.length!==1)return;
 const record=direct[0];
 const listed=location?undefined:directoryEntry(ref,b,keys);
 const dial=professionalPhone(listed?.phone)?.replace(/[ .()+-]/g,'').replace(/^1(?=\d{10}$)/,'');
 const contact=listed&&dial&&/^[2-9]\d{2}[2-9]\d{6}$/.test(dial)&&listed.date&&professionalSource(listed.url)
   ?{name:listed.name,role:listed.role,phone:dial,source:{label:listed.label,date:listed.date,url:listed.url}}:undefined;
 const match=(...topics:VerificationCheck['topic'][])=>checks.filter(c=>topics.includes(c.topic)&&usable(c.source));
 const report=(...topics:VerificationCheck['topic'][])=>match(...topics).map(c=>entry(c.value,c.source));
 const facts=(...fields:string[])=>depth.filter(f=>fields.includes(f.key)).map(f=>entry(join(f.value,f.scope),f.source));
 const e=b.evidence&&keys.has(b.evidence.registryKey)&&!location?b.evidence:undefined;
 const assets=(e?.equipment??[]).filter(a=>usable(a.source));
 const topics:VisitTopic[]=[];
 function topic(label:string,status:string,ask:string,items:Entry[]){
  const records=distinct(items);
  topics.push({label,status:records.length?status:'Ask',ask,records});
 }
 const roster=match('Roster review')[0];
 const oversight=match('Medical oversight').filter(c=>!c.value.startsWith('Service identity disputed'));
 const held=match('Medical oversight').find(c=>c.value.startsWith('Service identity disputed'));
 const lead=depth.find(f=>f.key==='leadership.leader'&&usable(f.source));
 const role=lead&&depth.find(f=>f.key==='leadership.role'&&f.scope===lead.scope&&f.source.url===lead.source.url&&f.source.date===lead.source.date);
 const leadership=lead?[entry(join('Operations contact',lead.value,role?.value),lead.source)]:[];
 const director=oversight[0];
 topic('Medical leadership',director?'Dated role':held||roster?'Resolve identity':'Operations contact',
  director?.question??held?.question??roster?.question??'Who signs your protocols, which bases do they cover, and who runs case review?',
  [...oversight.map(o=>entry(o.value,o.source)),...leadership,...report('Roster review'),
   ...(held?[entry('Conflicting service records. Verify the appointment before using a name.',held.source)]:[])]);
 const outcome=match('Clinical outcome')[0], process=match('Clinical process','Clinical workload')[0];
 topic('Clinical performance',outcome?'Outcome reported':process?.topic==='Clinical process'?'Process only':'Workload only',
  outcome?.question??process?.question??'Who tracks cardiac arrest outcomes? Can we review the last complete period, eligible cases and results, with pediatric cases separate?',
  [...report('Clinical outcome'),...match('Clinical process','Clinical workload').map(c=>entry(join(c.topic,c.value),c.source))]);
 const device=(a:typeof assets[number])=>join(providerEquipmentLabels[a.category],a.manufacturer||a.brand,a.model);
 const installed=assets.filter(a=>a.status==='In service reported').map(a=>entry(join(device(a),a.deployment,a.status,a.owner&&'Listed owner '+a.owner),a.source));
 const history=facts('fleet.deployment','fleet.owner');
 const equipment=match('Equipment');
 const grant=equipment.find(c=>c.value.startsWith('Grant purpose'));
 const unitSources=(b.nerisDepartmentNative??[]).filter(n=>keys.has(n.nativeKey)&&n.jurisdiction===ref.state&&
   Number.isSafeInteger(n.counts.unit_count)&&n.counts.unit_count!>0);
 const unit=unitSources.length===1?unitSources[0]:undefined;
 const units=unit?[entry(unit.counts.unit_count+' registered units of all types. Confirm which carry medical equipment.',unit.source)]:[];
 const deviceAsk=unit?'Which of the '+unit.counts.unit_count+' registered units carry monitors or AEDs today? Who has the current inventory by unit?':
  'Which monitors, AEDs and CPR devices are in service at each base? Who owns them and tracks serial numbers?';
 topic('Installed equipment',installed.length?'Dated service record':history.length?'Historical record':equipment.length?'Verify use':'Unit list only',
  equipment[0]?.question??deviceAsk,[...installed,...history,...report('Equipment'),...units]);
 const competing=facts('fleet.competitor');
 for(const a of assets){
  const project=a.assetContext?.capitalProject;
  if(project?.relationship==='exact-project'&&project.sourceRecordId&&project.eventOn&&project.incumbentManufacturer&&
     !/^ZOLL\b/i.test(project.incumbentManufacturer))
   competing.push(entry(join('Incumbent on record',project.incumbentManufacturer,project.incumbentModel,project.sourceRecordId,project.eventOn),a.source));
 }
 topic('Competing manufacturers','Dated incumbent',
  'Which manufacturer is standard today? What do crews want to keep, and what would justify a side-by-side evaluation?',competing);
 const orders=assets.filter(a=>a.status==='Purchase documented'||a.paidOn||a.lastPurchasedOn||a.acquiredOn);
 const decisions=assets.filter(a=>a.status==='Purchase approved'||a.status==='Proposed purchase'||a.status==='Service agreement');
 const purchases=[...orders,...decisions.filter(a=>!orders.includes(a))].map(a=>entry(join(device(a),a.status,
  a.lastPurchasedOn&&'Purchase '+a.lastPurchasedOn,a.paidOn&&'Paid '+a.paidOn,a.acquiredOn&&'Acquired '+a.acquiredOn,
  a.approvedOn&&'Approved '+a.approvedOn,a.details),a.source));
 const procure=(e?.procurement??[]).map(p=>entry(join(p.title,p.status,p.eventDate,p.supplier,p.amountBasis+
  ' '+p.amount.toLocaleString('en-US',{style:'currency',currency:'USD'}),p.details),p.source));
 const spending=equipment.filter(c=>c.value.includes('reported expenditure')).map(c=>entry(c.value,c.source));
 topic('Purchasing history',orders.length?'Transaction record':spending.length?'Expenditure':purchases.length||procure.length?'Decision or agreement':'Grant only',
   grant&&!orders.length?grant.question:'Who approved the last order? Can we compare the signed order, invoice and delivery record by model?',
   [...purchases,...procure,...spending,...(grant?[entry(grant.value,grant.source)]:[])]);
 const timing:Entry[]=[];
 for(const a of assets){
  const p=a.assetContext?.capitalProject;
  for(const event of a.assetContext?.events??[])if(event.kind.startsWith('replacement-'))
   timing.push(entry(join(device(a),event.kind.replace('-',' '),event.date,event.note),a.source));
  if(p?.relationship==='exact-project'&&p.sourceRecordId&&p.eventOn&&(p.purpose==='replacement'||p.nextMilestoneOn||p.purchasingWindow||p.plannedFiscalYear))
   timing.push(entry(join(device(a),p.stage,p.sourceRecordId,p.eventOn,p.nextMilestoneOn&&'Milestone '+p.nextMilestoneOn,p.purchasingWindow,
    p.plannedFiscalYear?'Planned FY '+p.plannedFiscalYear:undefined,p.limitation),a.source));
  if(a.serviceEnds||a.warrantyEnds)timing.push(entry(join(device(a),a.serviceEnds&&'Service end '+a.serviceEnds,
   a.warrantyEnds&&'Warranty end '+a.warrantyEnds,'Confirm any renewal separately.'),a.source));
 }
 const anchor=assets.find(a=>a.assetContext?.events?.some(e=>e.kind.startsWith('replacement-'))||a.warrantyEnds||a.serviceEnds);
 topic('Replacement timing','Check the plan',anchor?deviceReview(anchor).timing:
   'When is the next budget review? Which units have a funded replacement year, and who can share the approved plan?',timing);
 const rosterCheck=match('Service roster','Organization')[0];
 const disputed=conflict||record.withholdGeography||location||ref.source==='regional-ems'||
    (ref.source==='state-ems'&&((ref.state==='OH'&&(!record.identity?.serviceLevel||record.city?.startsWith('*')))||
    !!record.identity?.licenseExpiresAt&&record.identity.licenseExpiresAt<(record.source.date??'')));
 const first=disputed?undefined:roster??grant??equipment[0]??director??outcome??process;
 const initial=first??rosterCheck;
 const ask=conflict?'Which credential resolves the conflicting medical and transport reports for this service?':
   initial?.question??'Which organization staffs this location, and who manages clinical review and equipment purchasing?';
 const start=disputed?'Confirm the service and location':first?.topic==='Equipment'?(grant?'Trace the grant':'Check the device record'):
  first?.topic==='Roster review'?'Resolve the roster match':first?'Review clinical oversight':lead?'Confirm the operations contact':'Confirm the response team';
 const who=disputed?'Agency administrator':first?.topic==='Equipment'?(grant?'Grant administrator':'Equipment or purchasing lead'):
  director&&first===director?director.value.split(' · ')[0]+' · verify the listed role':first?'Clinical coordinator':
  lead?join(lead.value,role?.value,'verify the listed role'):'Operations lead';
 const fallback={label:record.source.name,url:record.source.url,date:record.source.date??''};
 return {name:record.name,route:[ref.state,ref.source,ref.id].join('/'),contact,start,who,ask,topics,
   context:initial?entry(initial.value,initial.source):usable(fallback)?entry(join(record.name,record.identifier,record.city),fallback):undefined};
}
export type VisitPlan=NonNullable<ReturnType<typeof providerVisitPlan>>;
export function visitPlanText(plan:VisitPlan){
 return [plan.name,plan.route,plan.start,'Ask for '+plan.who,
  plan.contact&&[plan.contact.phone,plan.contact.role,plan.contact.source.date,plan.contact.source.url].join(' · '),
  plan.context&&join(plan.context.text,plan.context.source.date,plan.context.source.url),plan.ask,
  ...plan.topics.flatMap(t=>['',t.label+' · '+t.status,...t.records.map(r=>join(r.text,r.source.date,r.source.url)),t.ask]),
  'Confirm current use and authority. A service date or grant does not establish replacement timing.'].filter(v=>v!==undefined).join('\n');
}
