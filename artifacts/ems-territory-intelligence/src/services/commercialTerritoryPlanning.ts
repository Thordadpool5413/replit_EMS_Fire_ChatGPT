import type {EquipmentCategory,ProviderEquipmentEvidence} from '../data/providerProfileEvidence';
import {commercialReadiness,describeCommercialReadiness} from './commercialActionReadiness';
import {canonicalReportedVendor} from './reportedVendorIdentity';
import {qualifyProviderOpportunities,commercialLabels,plannedCapitalWindowIsFuture,type Qualification} from './opportunityQualification';
export const commercialBands=['respond','develop','verify','monitor','closed'] as const;
export type CommercialBand=typeof commercialBands[number];
export const commercialBandLabels:Record<CommercialBand,string>={respond:'Review competitive procurement',develop:'Develop future account plan',verify:'Verify replacement need',monitor:'Monitor committed or restricted purchase',closed:'Closed acquisition'};
export const commercialMotions={displacement:'Competitive displacement research',expansion:'Existing ZOLL footprint research',unknown:'Manufacturer / account relationship unconfirmed',none:'No acquisition pursuit'} as const;
export type CommercialMotion=keyof typeof commercialMotions;
const roles:Record<EquipmentCategory,string[]>={
 aed:['AED program coordinator: sites, ownership, pads, training and current deployment','Purchasing / budget authority: exact device and replenishment scope'],
 monitor:['Medical director / clinical education: required monitoring capabilities and evaluation protocol','EMS operations / fleet: device, mount, power and implementation needs','Purchasing / budget authority: approved scope and solicitation rules'],
 cpr:['Medical director / resuscitation lead: protocol and patient selection','Training / operations: deployment and competency process','Purchasing / budget authority: evaluation and acquisition scope'],
 ventilator:['Medical director / respiratory lead: transport ventilation requirements','Clinical education / fleet: training, mounting and oxygen logistics','Purchasing / budget authority: acquisition and service terms'],
 supplies:['Clinical supply / logistics: compatible devices, consumables and replenishment','Purchasing / budget authority: contract scope and ordering method']
};
const products:Record<EquipmentCategory,string>={aed:'AED evaluation and compatible accessories',monitor:'Monitor / defibrillator evaluation',cpr:'Mechanical CPR evaluation',ventilator:'Transport ventilator evaluation',supplies:'Compatible accessories and consumables'};
export function commercialAction(original:Qualification,asOf=original.asOf,now=Date.now()){
 let q=original;
 // Cached results never retain a current active classification across a UTC day.
 const readiness=commercialReadiness(q,asOf,now),active=readiness.active;
 const expiredNotice=q.outcome==='active-competitive'&&!active;
 const expiredPlan=q.outcome==='future-capital'&&((q.plannedPeriod!==undefined&&!plannedCapitalWindowIsFuture(q.plannedPeriod,asOf))||(q.plannedPeriod===undefined&&q.asOf!==asOf));
 const outcome=expiredNotice||expiredPlan?'replacement-research':q.outcome;
 const band:CommercialBand=outcome==='active-competitive'?'respond':outcome==='future-capital'?'develop':outcome==='replacement-research'?'verify':outcome==='restricted-purchasing'?'monitor':'closed';
 const manufacturer=canonicalReportedVendor(q.incumbentManufacturer);
 const motion:CommercialMotion=band==='closed'||band==='monitor'?'none':manufacturer==='ZOLL'?'expansion':manufacturer?'displacement':'unknown';
 const nextAction=active&&!readiness.responseReady?'Confirm response prerequisites through the designated procurement channel before bidding.':expiredNotice?'Recheck official notice status, all addenda, eligibility and deadline before responding.':expiredPlan?'Retrieve the current adopted capital plan, amendments and purchasing status before developing a future opportunity.':q.nextAction;
 const stakeholderQuestions=band==='respond'?['Use the designated solicitation contact and published question process; confirm permitted communications.']:band==='closed'?[]:band==='monitor'?['Confirm contract owner and execution using permitted channels; distinguish independent service and future needs.']:roles[q.category];
 // A cached qualification remains source evidence, not a current assertion.
 // All downstream text, cards and preparation use the same evaluated view.
 const stale=q.asOf!==asOf;
 if(stale||outcome!==q.outcome){
  q={...q,outcome,nextAction,
    ...(expiredNotice?{stage:'notice-status-review' as const,reason:'Current competitive status requires rechecking.'}:{}),
    ...(expiredPlan?{reason:'The previously reported planning window has ended or cannot be revalidated from this cached qualification.',plannedWindow:q.plannedWindow?'Previously reported window: '+q.plannedWindow:undefined}:{}),
    ...(stale?{freshness:q.checkedOn?'stale-check' as const:'not-checked' as const}:{}),
    ...(!active?{deadline:undefined,noticeEvidence:undefined}:{}),
    funding:q.funding&&{...q.funding,current:!stale&&q.funding.current&&q.funding.asOf===asOf},
    remaining:q.remaining&&{...q.remaining,current:!stale&&q.remaining.current&&q.remaining.asOf===asOf},
    authorized:q.authorized&&{...q.authorized,current:!stale&&q.authorized.current&&q.authorized.asOf===asOf}};
 }
 return {q,outcome,band,motion,readiness,product:products[q.category],nextAction,stakeholderQuestions,deadline:active?q.deadline:undefined,asOf};
}
export type CommercialAction=ReturnType<typeof commercialAction>;
export function compareCommercialActions(a:CommercialAction,b:CommercialAction){
 return commercialBands.indexOf(a.band)-commercialBands.indexOf(b.band)||Number(b.readiness.responseReady)-Number(a.readiness.responseReady)||(a.deadline??'9999-12-31').localeCompare(b.deadline??'9999-12-31')||
 (a.deadline&&b.deadline?((a.q.noticeEvidence?.deadlineAt??'9999').localeCompare(b.q.noticeEvidence?.deadlineAt??'9999')):0)||Number(!!b.q.nextMilestone)-Number(!!a.q.nextMilestone)||a.q.key.localeCompare(b.q.key);
}
export function commercialActionsForQualifications(items:readonly Qualification[],asOf:string,now=Date.now()){
 return items.filter(q=>q.asOf<=asOf).map(q=>commercialAction(q,asOf,now)).sort(compareCommercialActions);
}
export function commercialProviderPlan(rows:readonly ProviderEquipmentEvidence[],asOf:string,category='all',now=Date.now()){
 return commercialActionsForQualifications(qualifyProviderOpportunities(rows,asOf,now).filter(q=>category==='all'||q.category===category),asOf,now);
}
export function commercialActionText(a:CommercialAction,_now=Date.now()){
 const q=a.q;
 return [commercialBandLabels[a.band],commercialLabels[a.outcome],a.product,commercialMotions[a.motion],q.projectId??'Unlinked research',q.incumbentManufacturer&&'Reported incumbent: '+q.incumbentManufacturer,q.projectContact&&'Documented project contact: '+q.projectContact,q.authority&&'Documented authority: '+q.authority,q.procurementMethod?'Reported procurement route: '+q.procurementMethod:'Purchasing process requires verification',q.plannedWindow,q.nextMilestone,q.funding?'Source-reported available funds '+q.funding.value+' USD as of '+q.funding.asOf+(q.funding.asOf===a.asOf&&q.funding.current?'':' (historical)')+' · '+q.funding.basis:'Available funding unknown',q.remaining?'Source-reported remaining quantity '+q.remaining.value+' as of '+q.remaining.asOf+(q.remaining.asOf===a.asOf&&q.remaining.current?'':' (historical)')+' · '+q.remaining.basis:'Remaining quantity unknown',describeCommercialReadiness(a.readiness),a.deadline&&'Official deadline: '+a.deadline,'Action: '+a.nextAction,...a.stakeholderQuestions.map(x=>'Role / question to verify: '+x),'Research priority, not a probability of sale or verified customer relationship.'].filter(Boolean).join(' · ');
}
