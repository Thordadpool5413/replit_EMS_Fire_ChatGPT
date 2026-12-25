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
 return {requests,reportedIncumbent:project?.relationship==='exact-project'?
  [project.incumbentManufacturer,project.incumbentModel].filter(Boolean).join(' '):''};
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
