import {localWatches,localScopeIds,validateLocalSample,type LocalSample,type LocalAward} from './localProcurementContract';
import {departmentKey,departmentProfile,profileSourceKey} from './departmentIdentity';
import type {SourceContext} from './providerSourceContextCore';
import type {ProviderEvidence} from '../data/providerProfileEvidence';
import {validateWithPublicApiLineage} from './publicApiLineage';
type Watch=typeof localWatches[number];
function canonical(state:string,key:string){return departmentKey(state,key)??key;}
export function watchMatchesContext(w:Watch,c:SourceContext){
 if(w.state!==c.provider.ref.state||canonical(w.state,w.providerKey)!==profileSourceKey(departmentProfile(c.provider.ref)))return false;
 return c.observations.some(o=>o.kind==='observation'&&o.scope==='provider'&&o.source.url===w.url&&(
 o.groupId==='equipment'&&o.fields.some(f=>f.field==='assetContext.capitalProject.projectId'&&f.value===w.projectId)&&o.fields.some(f=>f.field==='category'&&w.categories.includes(String(f.value)))||
 ['funding','procurement'].includes(o.groupId)&&o.fields.some(f=>f.field==='transactionId'&&f.value===w.projectId)));
}
export function watchMatchesEvidence(w:Watch,e:ProviderEvidence){
 if(canonical(w.state,w.providerKey)!==canonical(w.state,e.registryKey))return false;
 return (e.equipment??[]).some(x=>w.categories.includes(x.category)&&x.source.url===w.url&&x.assetContext?.capitalProject?.projectId===w.projectId)||
 [...(e.funding??[]),...(e.procurement??[])].some(x=>x.source.url===w.url&&x.transactionId===w.projectId);
}
export function localReview(sample:LocalSample,context?:SourceContext,evidence?:ProviderEvidence){
 const relevant=localWatches.filter(w=>w.state===sample.state&&(!context||watchMatchesContext(w,context))&&(!evidence||watchMatchesEvidence(w,evidence)));
 const documents=relevant.map(w=>{const scope=sample.scopes.find(s=>s.id===w.id);return {watch:w,scope,resolution:resolveLocalDocument(scope)};});
 const awards=new Map<string,LocalAward>(),conflicts=new Set<string>();
 if(!context&&!evidence)for(const s of sample.scopes)for(const row of s.awards){
  const prior=awards.get(row.id);if(prior&&JSON.stringify(prior)!==JSON.stringify(row))conflicts.add(row.id);else awards.set(row.id,row);
 }
 return {documents,unresolvedAwards:[...awards.values()].filter(r=>!conflicts.has(r.id)),conflictingAwards:conflicts.size};
}
export async function loadLocalProcurement(state:string,signal:AbortSignal){
 if(!localScopeIds(state).length)throw Error('No direct local source configured');
 const res=await fetch('/api/discovery/feed?'+new URLSearchParams({local:state}),{credentials:'omit',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});
 if(!res.ok)throw Error('Local source sample unavailable');
 return validateWithPublicApiLineage('feed',await res.json(),v=>validateLocalSample(v,state));
}

export function resolveLocalDocument(scope:LocalSample['scopes'][number]|undefined){
 if(!scope||scope.status==='unavailable')return {state:'unavailable',action:'Retrieve original source; retain prior evidence without inferring closure.'};
 if(scope.status==='partial')return {state:'partial',action:'Resolve incomplete source retrieval before reviewing procurement status.'};
 if(scope.document?.change==='changed')return {state:'revision-review',action:'Compare the changed original document and legislative status to the retained project; do not infer approval or execution from a fingerprint.'};
 return {state:'historical-source-retrieved',action:'Review exact current legislative action and subsequent purchasing documents; retrieval alone cannot establish an active solicitation.'};
}
