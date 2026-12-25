import type {DepartmentMetric,ProviderEquipmentEvidence} from '../data/providerProfileEvidence';

// Preserve the original measure and period. Never back-calculate cases from a percentage.
export function outcomeGaps(metric:DepartmentMetric){
 return metric.clinicalObservation?.kind==='outcome'?measureGaps(metric):[];
}
export function measureGaps(metric:DepartmentMetric){
 const o=metric.clinicalObservation;
 if(!o||o.scope!=='provider')return [];
 const n=o.numerator,d=o.denominator;
 const gaps:string[]=[];
 if(n==null||!Number.isSafeInteger(n)||n<0)gaps.push(o.kind==='process'?'process count':'outcome count');
 if(d==null||!Number.isSafeInteger(d)||d<=0)gaps.push('positive eligible case count');
 if(n!=null&&d!=null&&d>0&&n>d)gaps.push('counts in agreement');
 if(!metric.reportingPeriod?.trim())gaps.push('reporting period');
 if(!o.cohort?.trim())gaps.push('cohort definition');
 if(!metric.source.url?.trim())gaps.push('source link');
 return gaps;
}

export function deviceReview(row:ProviderEquipmentEvidence){
 const project=row.assetContext?.capitalProject;
 const requests:string[]=[];
 if(row.status==='Documented historically')requests.push('units still in use and their locations');
 if(project?.stage==='authorization'||row.assetContext?.events?.some(e=>e.kind==='replacement-authorized')){
  if(!row.acquiredOn&&!row.assetContext?.events?.some(e=>e.kind==='received'||e.kind==='installed'||e.kind==='replacement-reported'))requests.push('delivery or exchange confirmation');
 }
 if(!row.owner?.trim())requests.push('asset owner');
 if(!(row.manufacturer||row.brand)||!row.model)requests.push('installed make and model');
 if(!row.lastPurchasedOn)requests.push('dated purchase record');
 if(!row.assetContext?.events?.some(e=>e.kind.startsWith('replacement-')))requests.push('replacement plan');
 const exact=project?.relationship==='exact-project'?project:undefined;
 const reportedIncumbent=[exact?.incumbentManufacturer,exact?.incumbentModel].filter(Boolean).join(' ');
 const events=row.assetContext?.events??[];
 const delivery=row.acquiredOn||events.some(e=>['received','installed','in-service','replacement-reported'].includes(e.kind));
 const replacement=events.find(e=>e.kind==='replacement-reported');
 const due=exact?.nextMilestoneOn||exact?.purchasingWindow||(exact?.plannedFiscalYear?'FY '+exact.plannedFiscalYear:'');
 // A service or purchase date can anchor a question, never a derived replacement deadline.
 const timing=exact?.stage==='cancelled'?'Was a successor project funded after the cancellation?':
  exact?.stage==='proposal'||row.status==='Proposed purchase'?
   'What was approved after the '+(exact?.eventOn||row.source.date)+' proposal, and when will specifications be set?':
  !delivery&&(exact?.stage==='authorization'||row.status==='Purchase approved'||events.some(e=>e.kind==='replacement-authorized'))?
   'Which units were delivered or exchanged after the '+(exact?.eventOn||row.approvedOn||row.source.date)+' approval?':
  due?'What changed since the reported '+due+' purchasing milestone?':
  row.serviceEnds?'Was service renewed beyond '+row.serviceEnds+', or did the department plan a replacement?':
  row.warrantyEnds?'What coverage or replacement plan applies after the '+row.warrantyEnds+' warranty date?':
  replacement?'Which units from the '+replacement.date+' replacement are still in use, and when is the next review?':
  row.lastPurchasedOn?'Which units from the '+row.lastPurchasedOn+' purchase remain in use, and when is the next budget review?':
  row.status==='Documented historically'?'What is still in use from the '+row.source.date+' report, and when is the next fleet review?':
  'When will the department next review service costs and replacement funding?';
 const authority=exact?.authority?'The '+exact.eventOn+' record lists '+exact.authority+'. Who can approve the next purchase?':
  row.owner?'Does the reported owner, '+row.owner+', also control the replacement budget?':
  'Who owns the equipment, and who signs the purchase order?';
 const comparison=reportedIncumbent?'Is '+reportedIncumbent+' still the standard, and what would qualify an alternative?':
  exact?.procurementMethod==='sole-source'?'What would trigger a review of the sole-source specification?':
  ({monitor:'Which monitor is standard today, and how are service costs and data transfer evaluated?',
    cpr:'Which device is used during transport, and how does the crew evaluate deployment time?',
    aed:'Which AED models are deployed, and who tracks pad and battery replacement?',
    ventilator:'Which ventilator is in use, and what training would a change require?',
    supplies:'Which devices must these supplies fit, and when is the supply agreement reviewed?'})[row.category];
 return {requests,reportedIncumbent,timing,authority,comparison};
}

type Edition={npi:string;reportingYear:string|number;rows:readonly {npi?:string|null}[]};
type Payment={npi:string;years?:Record<string,unknown>|null};
export function payerPeriods(editions:readonly (Edition|null|undefined)[],payments:readonly Payment[]){
 const byId=new Map<string,{medicare:Set<string>;medicaid:Set<string>}>();
 function add(npi:string,payer:'medicare'|'medicaid',year:string){
  if(!/^\d{10}$/.test(npi)||!/^\d{4}$/.test(year))return;
  const entry=byId.get(npi)??{medicare:new Set<string>(),medicaid:new Set<string>()};
  entry[payer].add(year);
  byId.set(npi,entry);
 }
 for(const e of editions)if(e?.rows.some(r=>r.npi===e.npi))add(e.npi,'medicare',String(e.reportingYear));
 for(const p of payments)for(const year of Object.keys(p.years??{}))add(p.npi,'medicaid',year);
 return [...byId].map(([npi,v])=>({npi,medicare:[...v.medicare].sort(),medicaid:[...v.medicaid].sort(),
  overlap:[...v.medicare].filter(y=>v.medicaid.has(y)).sort()}));
}
