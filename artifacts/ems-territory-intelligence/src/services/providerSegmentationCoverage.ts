import {followUpKeys,reviewKeys,type ReviewCount} from './serviceReviewEvidence';
import type {DirectoryServiceFilter} from './providerCatalog';
import {CLINICAL_SERVICE_LEVELS,TRANSPORT_SERVICE_LEVELS,matchesProviderService} from './providerServiceClassification';
import {equipmentDirectoryCounties,portfolioProviderKey,type PortfolioDirectoryProvider} from './portfolioEquipmentPriority';
export const DIRECTORY_ORGANIZATION_KINDS=['fire','ems','combined'] as const;
/** Overlapping source-reported segments, never inferred credentials or market size. */
export function measureProviderSegmentation(providers:readonly PortfolioDirectoryProvider[]){
 const unique=new Set(providers.map(p=>portfolioProviderKey(p.ref)));
 if(unique.size!==providers.length)throw Error('Segmentation requires unique canonical provider routes');
 const count=(predicate:(p:PortfolioDirectoryProvider)=>boolean)=>providers.filter(predicate).length;
 if(providers.some(p=>!DIRECTORY_ORGANIZATION_KINDS.includes(p.kind)))throw Error('Invalid directory organization kind');
 const organization=Object.fromEntries(DIRECTORY_ORGANIZATION_KINDS.map(kind=>[kind,count(p=>p.kind===kind)]));
 const clinical=Object.fromEntries(CLINICAL_SERVICE_LEVELS.map(level=>[level,count(p=>matchesProviderService(p.serviceClassification,level,'all'))]));
 const transport=Object.fromEntries(TRANSPORT_SERVICE_LEVELS.map(level=>[level,count(p=>matchesProviderService(p.serviceClassification,'all',level))]));
 const pairs=Object.fromEntries(CLINICAL_SERVICE_LEVELS.flatMap(c=>TRANSPORT_SERVICE_LEVELS.map(t=>[c+'/'+t,count(p=>matchesProviderService(p.serviceClassification,c,t))])));
 const summary={providers:providers.length,organization,clinical,transport,pairs,
  clinicalUnreported:count(p=>!p.serviceClassification?.clinical.length),
  transportUnreported:count(p=>!p.serviceClassification?.transport.length),
  noMedicalReported:count(p=>!!p.serviceClassification?.noMedicalReported),
  conflictingMedicalScope:count(p=>!!p.serviceClassification?.conflictingMedicalScope),
  communityParamedicine:count(p=>!!p.serviceClassification?.communityParamedicine),
  noSourceClassification:count(p=>!p.serviceClassification?.observations.length)};
 const {main,details}=serviceMetrics(summary);
 if(providers.every(p=>p.serviceClassification))for(const m of [...main,...details])if(count(m.matches)!==m.count)throw Error("Directory drill-down mismatch: "+m.label);
 return summary;
}
export function segmentationByGeography(providers:readonly PortfolioDirectoryProvider[]){
 const states=new Map<string,PortfolioDirectoryProvider[]>(),counties=new Map<string,PortfolioDirectoryProvider[]>();
 const add=(m:Map<string,PortfolioDirectoryProvider[]>,key:string,p:PortfolioDirectoryProvider)=>{const rows=m.get(key)??[];rows.push(p);m.set(key,rows);};
 for(const p of providers){
  add(states,p.ref.state,p);
  for(const c of equipmentDirectoryCounties({...p,equipment:[]}))add(counties,p.ref.state+'/'+c.fips,p);
 }
 const rollup=(m:Map<string,PortfolioDirectoryProvider[]>)=>Object.fromEntries([...m].sort(([a],[b])=>a.localeCompare(b)).map(([key,rows])=>[key,measureProviderSegmentation(rows)]));
 return {national:measureProviderSegmentation(providers),states:rollup(states),counties:rollup(counties)};
}

export type ServiceSegmentationSummary=ReturnType<typeof measureProviderSegmentation>;
export type ServiceSegmentationEdition={schemaVersion:2;state:string;summary:ServiceSegmentationSummary;counties:Record<string,ServiceSegmentationSummary>;review?:{total:ReviewCount;counties:Record<string,ReviewCount>}};
const isObject=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const unknownFields=['clinicalUnreported','transportUnreported','noMedicalReported','conflictingMedicalScope','communityParamedicine','noSourceClassification'] as const;
const pairs=CLINICAL_SERVICE_LEVELS.flatMap(c=>TRANSPORT_SERVICE_LEVELS.map(t=>c+'/'+t));
function validateSummary(value:unknown):ServiceSegmentationSummary{
 if(!isObject(value)||typeof value.providers!=='number'||!Number.isSafeInteger(value.providers)||value.providers<0)throw Error('Invalid service segmentation population');
 const n=value.providers;
 const integer=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=n;
 const group=(g:unknown,keys:readonly string[])=>{
  if(!isObject(g)||Object.keys(g).length!==keys.length||keys.some(k=>!Object.hasOwn(g,k)||!integer(g[k])))throw Error('Invalid service segmentation count group');
  return g as Record<string,number>;
 };
 const organization=group(value.organization,DIRECTORY_ORGANIZATION_KINDS),clinical=group(value.clinical,CLINICAL_SERVICE_LEVELS),transport=group(value.transport,TRANSPORT_SERVICE_LEVELS),pairCounts=group(value.pairs,pairs);
 if(unknownFields.some(k=>!integer(value[k])))throw Error('Invalid service segmentation evidence count');
 const result=value as ServiceSegmentationSummary;
 if(Object.values(organization).reduce((sum,v)=>sum+v,0)!==n||
    Object.values(clinical).some(v=>v>n-result.clinicalUnreported)||
    Object.values(transport).some(v=>v>n-result.transportUnreported)||
    result.noSourceClassification>Math.min(result.clinicalUnreported,result.transportUnreported)||
    result.conflictingMedicalScope>result.noMedicalReported||
    CLINICAL_SERVICE_LEVELS.some(c=>TRANSPORT_SERVICE_LEVELS.some(t=>pairCounts[c+'/'+t]>Math.min(clinical[c],transport[t]))))throw Error('Inconsistent service segmentation counts');
 return result;
}
/** Validate the complete edition before exposing it to geographic consumers. */
export function validateServiceSegmentationEdition(value:unknown,state:string):ServiceSegmentationEdition{
 if(!isObject(value)||value.schemaVersion!==2||value.state!==state||!isObject(value.counties))throw Error('Invalid service segmentation edition');
 const summary=validateSummary(value.summary);
 if(state==='all'&&Object.keys(value.counties).length)throw Error('Invalid national service segmentation geography');
 for(const [fips,raw] of Object.entries(value.counties)){
  if(!/^[0-9]{5}$/.test(fips))throw Error('Invalid county service segmentation geography');
  const county=validateSummary(raw);
  if(county.providers>summary.providers||
     unknownFields.some(k=>county[k]>summary[k])||
     ['organization','clinical','transport','pairs'].some(group=>Object.entries(county[group as 'organization'|'clinical'|'transport'|'pairs']).some(([k,n])=>n>summary[group as 'organization'|'clinical'|'transport'|'pairs'][k])))throw Error('County service segmentation exceeds state population');
 }
 if(value.review!==undefined){
  const check=(v:unknown,c:ServiceSegmentationSummary)=>{
   if(!isObject(v)||reviewKeys.some(k=>!Number.isSafeInteger(v[k])||Number(v[k])<0||Number(v[k])>c.providers)||
     Number(v.matched)+Number(v.single)+Number(v.identity)!==c.noSourceClassification||
     Number(v.pending)!==Number(v.matched)+Number(v.single)||
     followUpKeys.reduce((n,k)=>n+Number(v[k]),0)!==Number(v.pending)||
     Number(v.mixedTier)+Number(v.alsTier)>Number(v.als)||Number(v.mixedTier)+Number(v.blsTier)>Number(v.bls)||
     Number(v.als)>c.clinicalUnreported||Number(v.bls)>c.clinicalUnreported||Number(v.transport)>c.transportUnreported||Number(v.scope)>c.noMedicalReported)
    throw Error('Invalid service follow-up totals');
  };
  const r=value.review;
  if(!isObject(r)||!isObject(r.counties)||Object.keys(r.counties).length!==Object.keys(value.counties).length)throw Error('Incomplete review geography');
  check(r.total,summary);
  for(const [code,counts] of Object.entries(value.counties)){
   check(r.counties[code],counts as ServiceSegmentationSummary);
   const local=r.counties[code] as ReviewCount,total=r.total as ReviewCount;
   if(reviewKeys.some(k=>local[k]>total[k]))throw Error('County follow-up exceeds state population');
  }
 }
 return value as ServiceSegmentationEdition;
}
export function serviceSegmentationForArea(edition:ServiceSegmentationEdition,state:string,county?:string){
 if(edition.schemaVersion!==2||edition.state!==state||!edition.summary||!edition.counties)throw Error('Invalid service segmentation edition');
 if(!county)return edition.summary;
 if(state==='all'||!/^[0-9]{5}$/.test(county))throw Error('Invalid service segmentation geography');
 return Object.hasOwn(edition.counties,county)?edition.counties[county]:undefined;
}
export async function loadServiceSegmentation(state:string){
 if(state!=='all'&&!/^[A-Z]{2}$/.test(state))throw Error('Invalid service segmentation state');
 const response=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/service-segmentation-'+(state==='all'?'national':state)+'.json',{signal:AbortSignal.timeout(20000),cache:'no-store'});
 if(!response.ok)throw Error('Reported service segmentation unavailable');
 return validateServiceSegmentationEdition(await response.json(),state);
}

type SegmentMember=Pick<PortfolioDirectoryProvider,'kind'|'serviceClassification'>;
export function serviceMetrics(c:ServiceSegmentationSummary){
 function metric(label:string,count:number,matches:(row:SegmentMember)=>boolean,
   context:DirectoryServiceFilter['context']='all',clinical='all',transport='all'){
   return {label,count,matches,filter:{clinical,transport,context}};
 }
 const designation=(label:string,count:number,level:string,mode:string)=>
  metric(label,count,p=>matchesProviderService(p.serviceClassification,level,mode),'all',level,mode);
 const main=[
  metric('Directory profiles',c.providers,()=>true),
  ...DIRECTORY_ORGANIZATION_KINDS.map(k=>metric(({fire:'Fire organization',ems:'EMS organization',combined:'Combined fire/EMS organization'})[k],c.organization[k],p=>p.kind===k,k==='combined'?k:k==='ems'?'ems-only':'fire-only')),
  ...CLINICAL_SERVICE_LEVELS.map(l=>designation(l+' reported',c.clinical[l],l,'all')),
  ...TRANSPORT_SERVICE_LEVELS.map(t=>designation(t+' reported',c.transport[t],'all',t)),
  designation('Clinical level not reported',c.clinicalUnreported,'unknown','all'),
  designation('Transport not reported',c.transportUnreported,'all','unknown')
 ];
 const details=[
  ...CLINICAL_SERVICE_LEVELS.flatMap(l=>TRANSPORT_SERVICE_LEVELS.map(t=>designation(l+' '+t.toLowerCase(),c.pairs[l+'/'+t],l,t))),
  metric('No medical services reported',c.noMedicalReported,p=>!!p.serviceClassification?.noMedicalReported,'no-medical'),
  metric('Conflicting medical scope',c.conflictingMedicalScope,p=>!!p.serviceClassification?.conflictingMedicalScope,'conflicting'),
  metric('No recognized service designation',c.noSourceClassification,p=>p.serviceClassification?.observations.length===0,'unreported'),
  metric('Community paramedicine',c.communityParamedicine,p=>!!p.serviceClassification?.communityParamedicine,'community')
 ];
 return {main,details};
}
