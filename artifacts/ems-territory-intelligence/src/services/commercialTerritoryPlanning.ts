import type {EquipmentCategory,ProviderEquipmentEvidence} from '../data/providerProfileEvidence';
import {commercialReadiness,commercialReadinessText} from './commercialActionReadiness';
import {qualifyProviderOpportunities,commercialLabels,type Qualification} from './opportunityQualification';
export const commercialBands=['respond','develop','verify','monitor','closed'] as const;
export type CommercialBand=typeof commercialBands[number];
export const commercialBandLabels:Record<CommercialBand,string>={respond:'Review competitive procurement',develop:'Develop future account plan',verify:'Verify replacement need',monitor:'Monitor committed or restricted purchase',closed:'Closed acquisition'};
export const commercialMotions={displacement:'Competitive displacement research',expansion:'Existing ZOLL footprint research',unknown:'Manufacturer / account relationship unconfirmed',none:'No acquisition pursuit'} as const;
export type CommercialMotion=keyof typeof commercialMotions;
const knownCompetitors=new Set(['stryker','stryker / physio-control','physio-control','philips','hamilton medical','hamilton','corpuls','weinmann','dräger','draeger','mindray','nihon kohden','schiller']);
const roles:Record<EquipmentCategory,string[]>={
 aed:['AED program coordinator: sites, ownership, pads, training and current deployment','Purchasing / budget authority: exact device and replenishment scope'],
 monitor:['Medical director / clinical education: required monitoring capabilities and evaluation protocol','EMS operations / fleet: device, mount, power and implementation needs','Purchasing / budget authority: approved scope and solicitation rules'],
 cpr:['Medical director / resuscitation lead: protocol and patient selection','Training / operations: deployment and competency process','Purchasing / budget authority: evaluation and acquisition scope'],
 ventilator:['Medical director / respiratory lead: transport ventilation requirements','Clinical education / fleet: training, mounting and oxygen logistics','Purchasing / budget authority: acquisition and service terms'],
 supplies:['Clinical supply / logistics: compatible devices, consumables and replenishment','Purchasing / budget authority: contract scope and ordering method']
};
const products:Record<EquipmentCategory,string>={aed:'AED evaluation and compatible accessories',monitor:'Monitor / defibrillator evaluation',cpr:'Mechanical CPR evaluation',ventilator:'Transport ventilator evaluation',supplies:'Compatible accessories and consumables'};
export function commercialAction(q:Qualification,asOf=q.asOf,now=Date.now()){
 // Cached results never retain a current active classification across a UTC day.
 const readiness=commercialReadiness(q,asOf,now),active=readiness.active;
 const outcome=q.outcome==='active-competitive'&&!active?'replacement-research':q.outcome;
 const band:CommercialBand=outcome==='active-competitive'?'respond':outcome==='future-capital'?'develop':outcome==='replacement-research'?'verify':outcome==='restricted-purchasing'?'monitor':'closed';
 const manufacturer=q.incumbentManufacturer?.trim().toLowerCase();
 const motion:CommercialMotion=band==='closed'||band==='monitor'?'none':manufacturer==='zoll'||manufacturer==='zoll medical corporation'?'expansion':manufacturer&&knownCompetitors.has(manufacturer)?'displacement':'unknown';
 const nextAction=active&&!readiness.responseReady?'Confirm response prerequisites through the designated procurement channel before bidding.':q.outcome==='active-competitive'&&!active?'Recheck official notice status, all addenda, eligibility and deadline before responding.':q.nextAction;
 const stakeholderQuestions=band==='respond'?['Use the designated solicitation contact and published question process; confirm permitted communications.']:band==='closed'?[]:band==='monitor'?['Confirm contract owner and execution using permitted channels; distinguish independent service and future needs.']:roles[q.category];
 return {q,outcome,band,motion,readiness,product:products[q.category],nextAction,stakeholderQuestions,deadline:active?q.deadline:undefined,asOf};
}
export type CommercialAction=ReturnType<typeof commercialAction>;
export function compareCommercialActions(a:CommercialAction,b:CommercialAction){
 return commercialBands.indexOf(a.band)-commercialBands.indexOf(b.band)||Number(b.readiness.responseReady)-Number(a.readiness.responseReady)||(a.deadline??'9999-12-31').localeCompare(b.deadline??'9999-12-31')||
 Number(!!b.q.nextMilestone)-Number(!!a.q.nextMilestone)||a.q.key.localeCompare(b.q.key);
}
export function commercialProviderPlan(rows:readonly ProviderEquipmentEvidence[],asOf:string,category='all',now=Date.now()){
 return qualifyProviderOpportunities(rows,asOf,now).filter(q=>category==='all'||q.category===category).map(q=>commercialAction(q,asOf,now)).sort(compareCommercialActions);
}
export function commercialActionText(a:CommercialAction,now=Date.now()){
 const q=a.q;
 return [commercialBandLabels[a.band],commercialLabels[a.outcome],a.product,commercialMotions[a.motion],q.projectId??'Unlinked research',q.incumbentManufacturer&&'Reported incumbent: '+q.incumbentManufacturer,q.projectContact&&'Documented project contact: '+q.projectContact,q.authority&&'Documented authority: '+q.authority,q.procurementMethod?'Reported procurement route: '+q.procurementMethod:'Purchasing process requires verification',q.plannedWindow,q.nextMilestone,q.funding?'Source-reported available funds '+q.funding.value+' USD as of '+q.funding.asOf+(q.funding.asOf===a.asOf&&q.funding.current?'':' (historical)')+' · '+q.funding.basis:'Available funding unknown',q.remaining?'Source-reported remaining quantity '+q.remaining.value+' as of '+q.remaining.asOf+(q.remaining.asOf===a.asOf&&q.remaining.current?'':' (historical)')+' · '+q.remaining.basis:'Remaining quantity unknown',commercialReadinessText(q,a.asOf,now),a.deadline&&'Official deadline: '+a.deadline,'Action: '+a.nextAction,...a.stakeholderQuestions.map(x=>'Role / question to verify: '+x),'Research priority, not a probability of sale or verified customer relationship.'].filter(Boolean).join(' · ');
}
