import {validateWithPublicApiLineage} from './publicApiLineage';
import {validateNationalSample,type NationalSample} from './nationalProcurementContract';
import type {SourceContext} from './providerSourceContextCore';
export async function loadNationalProcurement(state:string,signal:AbortSignal){
 const response=await fetch('/api/discovery/feed?'+new URLSearchParams({state}),{cache:'no-store',credentials:'omit',signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});
 if(!response.ok)throw Error('National state source sample is unavailable.');
 return validateWithPublicApiLineage('feed',await response.json(),v=>validateNationalSample(v,state));
}
/** Match only an already retained source-native grant identity, not an agency name.
 * A fresh observation remains a funding review, not an inferred available balance. */
export function linkedNationalGrantRows(sample:NationalSample,context:SourceContext){
 if(sample.state!==context.provider.ref.state)return [];
 const scope=sample.scopes.find(s=>s.id==='fema');
 const observations=context.observations.filter(o=>o.groupId==='funding'&&o.scope==='provider'&&o.kind==='observation');
 const field=(o:typeof observations[number],name:string)=>o.fields.find(f=>f.field===name)?.value;
 return (scope?.records??[]).flatMap(row=>{
  const matches=observations.filter(o=>field(o,'evidenceType')==='fema-afg'&&field(o,'evidenceId')==='fema-afg:'+row.id&&field(o,'documentId')===row.id&&field(o,'awardCode')===row.number&&field(o,'recipient')===row.recipient);
  return matches.length===1?[{row,scope,observation:matches[0]}]:[];
 });
}
