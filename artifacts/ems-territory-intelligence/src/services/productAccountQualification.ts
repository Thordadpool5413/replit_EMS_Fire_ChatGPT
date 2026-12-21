import {reportedServiceResearchObservations,operationalDimension,operationalPreparationKey,type OperationalDimension,type SourceContext,type SourceObservation} from './providerSourceContextCore';
import type {ProviderEvidenceSource} from '../data/providerProfileEvidence';
import {commercialActionsForQualifications,commercialActionText,type CommercialAction} from './commercialTerritoryPlanning';
import {commercialPartyText,type CommercialParty} from './commercialPartyEvidence';
import {authorityLinkText,type AuthorityLink} from './procurementAuthorityInventory';
import type {PurchasingLifecycle} from './purchasingLifecycleResolution';

/** Product family research is independent from commercial opportunity qualification.
 * No clinical-effect, reimbursement, device fit, installed quantity or sales forecast is inferred. */
export const accountProductFamilies=['aed','monitor','cpr','ventilator'] as const;
export type AccountProductFamily=typeof accountProductFamilies[number];
const guide:Record<AccountProductFamily,{label:string;clinical:RegExp;workflow:string;roles:string;candidate:string}>={
 aed:{label:'AEDs',clinical:/\b(aeds?|bystander cpr|defibrillation|cardiac arrest|rosc)\b/i,workflow:'Confirm response versus public access sites, ownership, maintenance, pads, training and replacement criteria.',roles:'AED program owner, operations, training and purchasing authority',candidate:'ZOLL AED portfolio'},
 monitor:{label:'Monitor / defibrillators',clinical:/\b(cardiac arrest|rosc|defibrillation|stemi|12.lead|ecg|ekg|cardiac monitoring)\b/i,workflow:'Confirm monitor configuration, clinical protocols, data and handoff workflow, mounting, power and fleet standardization.',roles:'Medical direction, EMS operations, clinical education, fleet and purchasing authority',candidate:'ZOLL monitor / defibrillator portfolio'},
 cpr:{label:'Mechanical CPR',clinical:/\b(cpr|rosc|resuscitation|chest compressions?|cardiac arrest)\b/i,workflow:'Confirm local resuscitation protocol, patient selection, manual CPR workflow, device deployment and competency requirements.',roles:'Medical direction, resuscitation lead, training, operations and purchasing authority',candidate:'ZOLL mechanical CPR portfolio'},
 ventilator:{label:'Transport ventilation',clinical:/\b(ventilat\w*|respiratory|capnograph\w*|etco2|airway|intubat\w*)\b/i,workflow:'Confirm transport setting, ventilation protocols, patient population, alarms, oxygen, mounting, power and competency requirements.',roles:'Medical direction, respiratory or transport lead, training, fleet and purchasing authority',candidate:'ZOLL transport ventilation portfolio'}
};
const value=(o:SourceObservation,key:string)=>o.fields.find(f=>f.field===key)?.value;
const str=(o:SourceObservation,key:string)=>String(value(o,key)??'');
const safe=(url:string)=>{try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}};
function eligible(o:SourceObservation){return o.kind==='observation'&&o.scope==='provider'&&safe(o.source.url);}
function available(s:ProviderEvidenceSource,asOf:string){return !/^\d{4}-\d{2}-\d{2}$/.test(s.date)||s.date<=asOf;}
function ordered(rows:SourceObservation[]){return rows.slice().sort((a,b)=>b.source.date.localeCompare(a.source.date)||a.observationId.localeCompare(b.observationId));}
export type ClinicianResearch={observation:SourceObservation;roles:SourceObservation[]};
export type ProductWorkflowQuestion={id:string;kind:'asset-review'|'purchase-review'|'service-review'|'agency-clinical'|'clinical-workflow'|'clinician-context'|'medical-oversight'|'operational';role:string;question:string;limitations:string;sources:SourceObservation[]};
export type ProductAccountEvidence={supportingSupplies?:SourceObservation[];clinicianContext?:ClinicianResearch[];family:AccountProductFamily;equipment:SourceObservation[];documents:SourceObservation[];clinical:SourceObservation[];protocolContext:SourceObservation[];operational:SourceObservation[];oversight:SourceObservation[]};
export function collectProductAccountEvidence(observations:readonly SourceObservation[]):ProductAccountEvidence[]{
 const rows=observations.filter(eligible);
 const operations=ordered(rows.filter(o=>['operations','neris-native-metrics','nfirs-native-metrics','usfa-native-metrics','service-capabilities'].includes(o.groupId)&&!value(o,'clinicalObservation.measureId')&&typeof value(o,'label')==='string'&&value(o,'value')!==undefined));
 const oversight=ordered(rows.filter(o=>o.groupId==='medical-oversight'&&str(o,'person.name').trim()&&str(o,'role').trim()));
 // Exact retained role IDs AND NPI are required. The physician record is never
 // promoted into agency measurements, operating authority or purchasing evidence.
 const clinicianContext:ClinicianResearch[]=observations.flatMap(o=>{
  if(o.kind!=='observation'||o.scope!=='physician'||o.identityBasis!=='native'||!safe(o.source.url)||!['physician-procedures','physician-measures'].includes(o.groupId)||str(o,'relationship')!=='source-reported medical oversight')return [];
  const npi=str(o,'npi'),ids=new Set(o.fields.filter(f=>f.field==='roleIds[]').map(f=>String(f.value)));
  if(!/^\d{10}$/.test(npi)||!ids.size)return [];
  const roles=oversight.filter(r=>ids.has(str(r,'id'))&&str(r,'person.npi')===npi);
  return roles.length?[{observation:o,roles}]:[];
 });
 const clinical=rows.filter(o=>['quality','operations'].includes(o.groupId)&&/^(provider|agency|department)$/i.test(str(o,'clinicalObservation.scope'))&&str(o,'clinicalObservation.measureId')&&typeof value(o,'value')==='number'&&Number.isFinite(value(o,'value')));
 return accountProductFamilies.map(family=>({family,
  equipment:ordered(rows.filter(o=>o.groupId==='equipment'&&value(o,'category')===family)),
  // An explicit AED accessory reference belongs in procurement, never in device inventory.
  supportingSupplies:family==='aed'?ordered(rows.filter(o=>o.groupId==='equipment'&&value(o,'category')==='supplies'&&
   /\bAEDs?\b/i.test(str(o,'deployment')+' '+str(o,'details')))):[],
  documents:ordered(rows.filter(o=>o.groupId==='equipment-document-references'&&value(o,'family')===family)),
  clinical:ordered(clinical.filter(o=>guide[family].clinical.test(str(o,'label')+' '+str(o,'clinicalObservation.measureId')))),
  protocolContext:ordered(rows.filter(o=>o.groupId==='account-context'&&value(o,'area')==='Clinical workflow'&&guide[family].clinical.test(str(o,'title')+' '+str(o,'detail')))),
  operational:operations,oversight,
  clinicianContext:clinicianContext.filter(({observation:o})=>guide[family].clinical.test(str(o,'values.HCPCS_Desc')+' '+str(o,'values.measure_title'))).sort((a,b)=>b.observation.source.date.localeCompare(a.observation.source.date)||a.observation.observationId.localeCompare(b.observation.observationId))
 }));
}
const operationalResearch:Record<OperationalDimension,{role:string;question:string}>={
 fleet:{role:'EMS operations / fleet lead',question:'Which reported units actually carry this equipment, what is the current vehicle inventory, and what mounting, power, deployment and spare arrangements apply?'},
 staffing:{role:'Clinical educator / operations lead',question:'Which personnel actually deliver this workflow, and what current training, competency and refresher requirements apply to their service roles?'},
 services:{role:'Medical direction / EMS operations',question:'Which reported service capabilities are currently authorized, and what local protocols and equipment requirements apply to those actual services?'},
 activity:{role:'EMS operations / quality lead',question:'Which incident categories and reporting intervals are relevant to this workflow, and what independently verified workload or quality information would help evaluate it?'},
 stations:{role:'Operations / equipment custodian',question:'Which current sites and vehicles perform this workflow, and which dated deployment and maintenance records establish the actual equipment footprint?'}
};
/** Bounded, role-specific research from original observations. All raw evidence
 * remains in the account. This is never a demand or opportunity score. */
export function productWorkflowQuestions(e:ProductAccountEvidence):ProductWorkflowQuestion[]{
 const family=e.family,g=guide[family],result:ProductWorkflowQuestion[]=[];
 const add=(id:string,kind:ProductWorkflowQuestion['kind'],role:string,question:string,sources:SourceObservation[],limitations:string)=>{
  if(!sources.length)return;
  result.push({id:family+'/'+id,kind,role,question,limitations,sources:[...new Map(sources.map(o=>[o.observationId,o])).values()]});
 };
 // Ask separately for every retained asset and every documentary mention.
 // One grant may name multiple models. It cannot supply an installed quantity.
 for(const o of e.equipment){
  const model=[str(o,'manufacturer')||str(o,'brand'),str(o,'model')].filter(Boolean).join(' ')||g.label;
  const service=str(o,'serviceEnds'),warranty=str(o,'warrantyEnds');
  const dates=[service&&'service term '+service,warranty&&'warranty '+warranty].filter(Boolean);
  const status=str(o,'status');
  const prompts:Record<string,string>={
   'Proposed purchase':'Was the proposal for '+model+' approved, revised or declined? Which record confirms the decision?',
   'Purchase approved':'Was the approved '+model+' order placed? Which receiving record confirms delivery and the end user?',
   'Purchase documented':'Where was the purchased '+model+' delivered and what record shows whether it entered service?',
   'Service agreement':'Which '+model+' units and locations does the agreement cover, and what are the renewal terms?',
   'Documented historically':'What is the current disposition of the historically documented '+model+'?',
   'In service reported':'Is the reported '+model+' still in use? Which sites, vehicles and quantities can you confirm?',
  };
  const purchasing=['Proposed purchase','Purchase approved','Purchase documented'].includes(status);
  const check=dates.length?' The record lists '+dates.join(' and ')+'. What renewal or replacement decision, if any, followed?':
   status==='In service reported'?' What do maintenance records show about replacement timing?':'';
  add('asset/'+o.observationId,purchasing?'purchase-review':'asset-review',purchasing?'Procurement / receiving':'Equipment custodian / fleet lead',
   (prompts[status]??'What does the source establish about '+model+' and who can verify its status?')+check,
   [o],'Confirm ownership and actual configuration before comparing vendors. The record alone does not establish current use or replacement demand.');
 }
 for(const o of e.supportingSupplies??[]){
  add('supply/'+o.observationId,'purchase-review','Program manager / purchasing',
   'Which AED program supplies were requested, which were approved and what was delivered to each site?',
   [o],'Supplies are separate from device quantities. Confirm the actual recipient and delivery status.');
 }
 for(const o of e.documents){
  const product=str(o,'matchedText')||g.label;
  add('document/'+o.observationId,'purchase-review','Purchasing officer / end user',
   'The document mentions '+product+'. Who requested it, who made the purchasing decision and what, if anything, was delivered? Which record confirms the end user?',
   [o],'A document reference alone establishes neither a purchase nor available funding, installed equipment or an open bid.');
 }
 if(e.clinical[0])add('agency-clinical','agency-clinical','Medical direction / quality lead','How does clinical leadership interpret this agency-reported measure, its cohort and reporting period, and which current '+g.label+' workflow criteria should be verified?',[e.clinical[0]],'Agency-reported measure, not evidence of device effect or purchase intent.');
 if(e.protocolContext[0])add('clinical-workflow','clinical-workflow','Medical direction / clinical educator',g.workflow+' Which current authorized local protocol confirms the reported workflow?',[e.protocolContext[0]],'Reported workflow only; verify current protocol and scope.');
 const clinician=e.clinicianContext?.[0];
 if(clinician)add('clinician-context','clinician-context','Reported medical oversight / clinical educator','Confirm the current medical oversight appointment and whether the separately reported clinician procedure or quality measure is relevant to a local '+g.label+' workflow discussion. What agency-specific protocol and outcome evidence should be reviewed?',[clinician.observation,...clinician.roles],'Clinician or source-reported group context only, not agency outcomes, agency billing, device use, need or efficacy. No purchasing authority inferred.');
 if(e.oversight[0])add('medical-oversight','medical-oversight','Medical direction / clinical educator','Who currently holds the reported oversight responsibility, and what criteria would they use to review the '+g.label+' workflow?',[e.oversight[0]],'Reported appointment; confirm current role and responsibility. Not purchasing delegation.');
 // Explicit EMS-related observations allow operational discovery; a generic fire
 // fleet or an unrelated metric alone is not evidence of a medical device need.
 const native=e.operational.filter(o=>operationalDimension(o));
 const ems=native.find(o=>str(o,'label')==='NERIS reported EMS capabilities'&&/\b(ALS|BLS|AEMT|EMR|EMT|paramedic|EMS|transport|medical first response)\b/i.test(str(o,'value')))??native.find(o=>str(o,'label')==='NFIRS rescue and EMS incident reports'||/^(Full-time|Part-time|Volunteer) EMS-only personnel$/.test(str(o,'label')));
 const related=e.equipment[0]??e.documents[0]??e.clinical[0]??e.protocolContext[0]??e.oversight[0];
 if(ems||related){
  const seen=new Set<string>();
  for(const d of ['services','fleet','staffing','activity','stations'] as const){
   const o=native.find(row=>operationalDimension(row)===d&&!seen.has(operationalPreparationKey(row)??row.observationId));
   if(!o)continue;
   seen.add(operationalPreparationKey(o)??o.observationId);
   const q=operationalResearch[d];
   add('operations/'+d,'operational',q.role,q.question,[o,...(ems?[ems]:related?[related]:[])],o.limitation+' Research for '+g.label+' only; no product demand, clinical need, current authority or installed quantity inferred.');
  }
 }
 return result;
}
export function workflowQuestionText(q:ProductWorkflowQuestion){
 return q.role+': '+q.question+' '+q.limitations+' Supporting observations: '+q.sources.map(o=>o.detail+' | '+o.sourceRecordId+' | '+o.observationId+' | '+o.revisionId+' | '+o.source.label+' | '+o.source.date+' | '+o.source.url).join(' ; ');
}
type ProjectAssessment={action:CommercialAction;parties:CommercialParty[];authorities:AuthorityLink[];lifecycle?:PurchasingLifecycle;gaps:string[]};
export type ProductEvidenceGap={id:string;question:string;role:string;sourceRecords:string[]};
export type ProductAccountPlan={workflowQuestions:ProductWorkflowQuestion[];evidenceGaps:ProductEvidenceGap[];family:AccountProductFamily;label:string;candidate:string;basis:'qualified-record'|'equipment-research'|'document-research'|'purchasing-research'|'exploratory';why:string;nextAction:string;roles:string;workflow:string;asOf:string;evidence:ProductAccountEvidence;projects:ProjectAssessment[];historicalParties:CommercialParty[];independentAuthorities:AuthorityLink[];gaps:string[];hasResearch:boolean};
/** Independent source rows may support a question; no cross-record ownership,
 * dates, quantity, payment, deployment or current funding is manufactured. */
export function productEvidenceGaps(e:ProductAccountEvidence,projects:readonly ProjectAssessment[]):ProductEvidenceGap[]{
 const related=[...e.equipment,...e.documents].map(o=>o.observationId);
 const equipment=e.equipment;
 const gaps:ProductEvidenceGap[]=[];
 const add=(id:string,question:string,role:string,sourceRecords=related)=>gaps.push({id,question,role,sourceRecords:[...new Set(sourceRecords)]});
 if(!equipment.some(o=>str(o,'owner').trim()))add('owner','Who owns these devices, and who is the current operating end user?','Equipment owner / operational lead');
 if(!equipment.some(o=>str(o,'status')==='In service reported'&&['dated-inventory','allocation'].includes(str(o,'assetContext.quantityBasis'))&&typeof value(o,'quantity')==='number'&&Number.isSafeInteger(value(o,'quantity'))&&Number(value(o,'quantity'))>=0))add('inventory','Confirm a dated installed or in-service count, its unit of measure and site or fleet scope.','Equipment custodian / fleet lead');
 if(!equipment.some(o=>str(o,'acquiredOn').trim()||str(o,'lastPurchasedOn').trim()))add('acquisition','Obtain the actual acquisition or purchase date from an asset register or receiving record.','Asset management / purchasing');
 if(!equipment.some(o=>str(o,'warrantyEnds').trim()||str(o,'serviceEnds').trim()))add('service','Verify service agreement, warranty expiration and renewal terms independently of model age.','Service contract owner');
 if(!projects.some(p=>p.action.outcome==='future-capital'||p.action.outcome==='active-competitive'))add('replacement','Ask whether a documented replacement plan, authorized quantity or approved capital window exists.','Operations / capital planning');
 if(!projects.some(p=>p.action.readiness.responseReady))add('procurement','Confirm the exact project, permissible purchasing channel, official status, current delegation, available funds and remaining quantity.','Purchasing authority / finance');
 return gaps;
}
// Use only a single dated service observation per question. In particular,
// never pair a clinical level from one license with transport from another.
function serviceQuestions(c:SourceContext,asOf:string):Partial<Record<AccountProductFamily,ProductWorkflowQuestion>>{
 const result:Partial<Record<AccountProductFamily,ProductWorkflowQuestion>>={};
 const classification=c.serviceClassification;
 if(!classification||classification.conflictingMedicalScope||classification.noMedicalReported)return result;
 for(const o of ordered(reportedServiceResearchObservations(c).filter(o=>eligible(o)&&available(o.source,asOf)))){
  const levels=str(o,'clinical').split(' / '),modes=str(o,'transport').split(' / ');
  const add=(family:AccountProductFamily,question:string)=>{
   result[family]??={id:family+'/service/'+o.observationId,kind:'service-review',role:'Operations and medical direction',
    question:'The source reports '+o.subject+'. '+question,sources:[o],
    limitations:'Confirm current scope with the provider. No equipment ownership, current authorization or purchasing intent is implied.'};
  };
  if(levels.includes('BLS'))add('aed','Which BLS crews carry an AED, where are spares kept and who checks pads, batteries and readiness?');
  if(levels.includes('ALS')||levels.includes('Paramedic'))add('monitor','Which ALS crews use monitors, and how do they manage power, accessories and data transfer during a call?');
  if(modes.includes('Transport'))add('ventilator','Which transports, if any, require ventilation support and who supplies the equipment, training and maintenance?');
  if(levels.includes('ALS')||levels.includes('BLS'))add('cpr','How do crews coordinate CPR during movement and handoff, and what equipment, if any, is approved for that workflow?');
 }
 return result;
}

export function productAccountPlans(c:SourceContext|undefined,now=Date.now()):ProductAccountPlan[]{
 if(!c?.productAccountEvidence)return [];
 const asOf=new Date(now).toISOString().slice(0,10);
 const scoped=serviceQuestions(c,asOf);
 return c.productAccountEvidence.map(raw=>{
  const family=raw.family,g=guide[family];
  const e:ProductAccountEvidence={family,supportingSupplies:raw.supportingSupplies?.filter(o=>available(o.source,asOf)),equipment:raw.equipment.filter(o=>available(o.source,asOf)),documents:raw.documents.filter(o=>available(o.source,asOf)),clinical:raw.clinical.filter(o=>available(o.source,asOf)),protocolContext:raw.protocolContext.filter(o=>available(o.source,asOf)),operational:raw.operational.filter(o=>available(o.source,asOf)),oversight:raw.oversight.filter(o=>available(o.source,asOf)),clinicianContext:(raw.clinicianContext??[]).filter(r=>available(r.observation.source,asOf)).map(r=>({...r,roles:r.roles.filter(o=>available(o.source,asOf))})).filter(r=>r.roles.length>0)};
  const workflowQuestions=productWorkflowQuestions(e);
  const service=scoped[family];
  if(service)workflowQuestions.push(service);
  const actions=commercialActionsForQualifications((c.commercialQualification??[]).filter(q=>q.category===family),asOf,now);
  const projects=actions.map(action=>{
   const q=action.q,id=q.projectId;
   const authorities=id?(c.procurementAuthorities??[]).filter(a=>a.projectId===id&&a.categories.includes(family)&&available(a.source,asOf)):[];
   const parties=id?(c.commercialParties??[]).filter(p=>p.projectId===id&&p.category===family&&p.relationship==='exact-project'&&available(p.source,asOf)):[];
   const lifecycle=id?(c.purchasingLifecycle??[]).find(p=>p.projectId===id&&p.scopes.some(s=>s.category===family)):undefined;
   // Preserve the independent project boundary. Even project-level transaction totals
   // are not a product-specific balance, quantity or authorization.
   const gaps=[
    ...(!parties.some(p=>p.currentEndUserVerified)?['Confirm actual current equipment end user and delivery.']:[]),
    ...(!authorities.some(a=>a.currentDelegationVerified)?['Confirm current delegated purchasing authority.']:[]),
    ...(!(q.funding?.current&&q.funding.asOf===asOf)?['Current product-specific available funds not established.']:q.funding.value===0?['Reported current available funds are zero.']:[]),
    ...(!(q.remaining?.current&&q.remaining.asOf===asOf)?['Current remaining purchase quantity not established.']:q.remaining.value===0?['Reported current remaining purchase quantity is zero.']:[]),
    ...(!lifecycle?['Confirm exact purchasing lifecycle and scope.']:[]),
    ...action.readiness.gaps
   ];
   return {action,parties,authorities,lifecycle,gaps};
  });
  const linkedProjects=new Set(projects.map(p=>p.action.q.projectId).filter(Boolean));
  const independentAuthorities=(c.procurementAuthorities??[]).filter(a=>a.categories.includes(family)&&!linkedProjects.has(a.projectId)&&available(a.source,asOf));
  const historicalParties=(c.commercialParties??[]).filter(p=>p.category===family&&p.role==='historically-reported-end-user'&&available(p.source,asOf));
  const basis=projects.length?'qualified-record':e.equipment.length?'equipment-research':e.documents.length?'document-research':independentAuthorities.length?'purchasing-research':'exploratory';
  const hasResearch=basis!=='exploratory'||workflowQuestions.length>0||historicalParties.length>0;
  const why=projects.length?'A retained product-specific qualification exists; its current commercial classification is shown separately for each record.':e.equipment.length?'Dated structured equipment evidence warrants verification of current use, scope and lifecycle.':e.documents.length?'Original product document references warrant recipient, purpose and delivery verification; not installed equipment.':independentAuthorities.length?'A reviewed historical product-scoped purchasing authority record is available. Verify exact transaction, execution, ownership and current delegation; no equipment project is qualified.':(e.clinical.length||e.protocolContext.length)?'Related agency-reported clinical or workflow context supports a requirements discussion only; no equipment need or device effect is established.':workflowQuestions.length?'Dated medical oversight, clinician or operating context supports scoped workflow research only. No product-specific equipment or purchasing requirement is established.':'No product-specific equipment or purchasing requirement is established in the loaded evidence.';
  const nextAction=projects.length?projects[0].action.nextAction:e.equipment.length?'Confirm current inventory, lifecycle and actual replacement requirements with the responsible role.':e.documents.length?'Open the original document and verify the actual end user, scope, purchase and delivery before discussing a device.':independentAuthorities.length?'Review the original purchasing record, confirm the responsible role and whether any separate current evaluation exists.':workflowQuestions.length?'Review the original workflow evidence and ask the responsible role: '+workflowQuestions[0].question:'Explore the current workflow and ask whether an evaluation is relevant; do not assume a product gap.';
  const gaps=[...(!e.equipment.length?['No structured equipment observation in loaded sources.']:[]),...(!e.clinical.length?['No explicitly related agency-specific clinical measure in loaded sources.']:[]),...(!e.oversight.length?['No named medical oversight relationship in loaded sources.']:[]),...(!projects.length?['No product-specific qualified purchase or lifecycle record in loaded sources.']:[])];
  return {family,label:g.label,candidate:g.candidate,basis,why,nextAction,roles:g.roles,workflow:g.workflow,asOf,evidence:e,projects,historicalParties,independentAuthorities,gaps,evidenceGaps:productEvidenceGaps(e,projects),workflowQuestions,hasResearch};
 });
}
export function productAccountSource(plan:ProductAccountPlan){
 return plan.projects.flatMap(p=>p.action.q.sources).find(s=>safe(s.url))??[...plan.evidence.equipment,...plan.evidence.documents,...plan.evidence.clinical,...plan.evidence.protocolContext].find(o=>safe(o.source.url))?.source??plan.historicalParties[0]?.source??plan.independentAuthorities[0]?.source??plan.workflowQuestions[0]?.sources[0]?.source;
}
export function productAccountText(p:ProductAccountPlan,now=Date.now()){
 const examples=(label:string,rows:readonly SourceObservation[])=>rows.length?label+' ('+rows.length+' retained observations; showing '+Math.min(rows.length,2)+'): '+rows.slice(0,2).map(o=>o.detail+' | '+o.source.label+' | '+o.source.date+' | '+o.source.url+' | '+o.limitation).join(' ; '):'';
 return [p.label+' account research ('+p.basis+')',p.why,'Candidate for requirements evaluation only: '+p.candidate+'; verify current authorized product, configuration, clinical use and availability. No clinical-effect, pricing or reimbursement claim.',
 examples('Equipment',p.evidence.equipment),examples('Document references',p.evidence.documents),examples('Related agency clinical context, not evidence of device effect',p.evidence.clinical),examples('Reported clinical workflow; confirm current protocol',p.evidence.protocolContext),examples('Independent operating context, not device demand',p.evidence.operational),examples('Reported medical oversight, not purchasing delegation',p.evidence.oversight),
 ...p.projects.slice(0,3).map(x=>commercialActionText(x.action,now)+' | '+x.action.q.sources.map(s=>s.label+' '+s.date+' '+s.url).join(' ; ')+' | '+x.authorities.map(authorityLinkText).join(' ; ')+' | '+x.parties.map(commercialPartyText).join(' ; ')+' | Verify: '+x.gaps.join(' ; ')),
 ...(p.projects.length>3?['Additional project records: '+(p.projects.length-3)+'; see full account view.']:[]),
 ...p.historicalParties.slice(0,2).map(commercialPartyText),
 ...p.independentAuthorities.slice(0,3).map(a=>'Independent reviewed historical authority (no qualified equipment project): '+authorityLinkText(a)+' | '+a.source.label+' | '+a.source.date+' | '+a.source.url),
 ...p.workflowQuestions.map(workflowQuestionText),
 'Workflow: '+p.workflow,'Roles to confirm: '+p.roles,'Next action: '+p.nextAction,'Evidence closure questions: '+p.evidenceGaps.map(g=>g.role+': '+g.question).join(' ; '),'Unknown or unresolved: '+p.gaps.join(' ; '),'Independent context is not an exact project association; do not combine amounts, imply causation or change commercial status.'].filter(Boolean).join('\n');
}

/** Bounded AI fact, rather than sending a full multi-project account brief as one truncated record. */
export function productAccountDiscoveryText(p:ProductAccountPlan){
 const first=p.projects[0],q=first?.action.q;
 const clinical=p.evidence.clinical[0]??p.evidence.protocolContext[0],equipment=p.evidence.equipment[0]??p.evidence.documents[0];
 return [p.label+' account research: '+p.why,'Next action: '+p.nextAction,'Roles to confirm: '+p.roles,p.evidenceGaps[0]?'First evidence gap: '+p.evidenceGaps[0].role+': '+p.evidenceGaps[0].question:'',
  q?'First ranked record: '+(q.projectId??'Unlinked lifecycle')+'; '+first.action.outcome+'; '+q.reason+'; '+q.limitations.join('; '):'No qualified product-specific record established.',
  p.independentAuthorities[0]?'Independent historical purchasing context: '+authorityLinkText(p.independentAuthorities[0])+'; no current delegation or qualified equipment project.':'',
  equipment?'Dated equipment/document context: '+equipment.detail.slice(0,260)+'; '+equipment.source.date+'; '+equipment.limitation:'',
  clinical?'Separate agency clinical/workflow context: '+clinical.detail.slice(0,220)+'; '+clinical.source.date+'; not evidence of device effect.':'',
  p.workflowQuestions[0]?'Evidence-linked workflow research: '+p.workflowQuestions[0].role+': '+p.workflowQuestions[0].question+' '+p.workflowQuestions[0].limitations:'',
  'Do not infer current stock, device need, current authority or funds, clinical benefit or a relationship between independent records. See complete product account assessment.'].filter(Boolean).join(' · ');
}
