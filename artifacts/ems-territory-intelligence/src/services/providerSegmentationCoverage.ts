import {CLINICAL_SERVICE_LEVELS,TRANSPORT_SERVICE_LEVELS,matchesProviderService} from './providerServiceClassification';
import {equipmentDirectoryCounties,portfolioProviderKey,type PortfolioDirectoryProvider} from './portfolioEquipmentPriority';
/** Overlapping source-reported segments, never inferred credentials or market size. */
export function measureProviderSegmentation(providers:readonly PortfolioDirectoryProvider[]){
 const unique=new Set(providers.map(p=>portfolioProviderKey(p.ref)));
 if(unique.size!==providers.length)throw Error('Segmentation requires unique canonical provider routes');
 const count=(predicate:(p:PortfolioDirectoryProvider)=>boolean)=>providers.filter(predicate).length;
 const clinical=Object.fromEntries(CLINICAL_SERVICE_LEVELS.map(level=>[level,count(p=>matchesProviderService(p.serviceClassification,level,'all'))]));
 const transport=Object.fromEntries(TRANSPORT_SERVICE_LEVELS.map(level=>[level,count(p=>matchesProviderService(p.serviceClassification,'all',level))]));
 const pairs=Object.fromEntries(CLINICAL_SERVICE_LEVELS.flatMap(c=>TRANSPORT_SERVICE_LEVELS.map(t=>[c+'/'+t,count(p=>matchesProviderService(p.serviceClassification,c,t))])));
 return {providers:providers.length,clinical,transport,pairs,
  clinicalUnreported:count(p=>!p.serviceClassification?.clinical.length),
  transportUnreported:count(p=>!p.serviceClassification?.transport.length),
  noMedicalReported:count(p=>!!p.serviceClassification?.noMedicalReported),
  conflictingMedicalScope:count(p=>!!p.serviceClassification?.conflictingMedicalScope),
  communityParamedicine:count(p=>!!p.serviceClassification?.communityParamedicine),
  noSourceClassification:count(p=>!p.serviceClassification?.observations.length)};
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
