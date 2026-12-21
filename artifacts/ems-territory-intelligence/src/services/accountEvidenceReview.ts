import {sameProvider,type SourceContext,type ProviderRef} from './providerSourceContextCore';

/** Keep the reported account event outside any product assignment or balance. */
export function accountEvidenceReview(context:SourceContext|undefined,expected:ProviderRef){
 if(!context||!sameProvider(context.provider.ref,expected))return [];
 const seen=new Set<string>();
 return context.observations.flatMap(o=>{
  if(o.kind!=='observation'||o.scope!=='provider'||seen.has(o.observationId))return [];
  const label=o.category==='funding'?'Funding':o.category==='procurement'?'Purchasing':o.groupId==='equipment'?'Equipment':'';
  if(!label)return [];
  seen.add(o.observationId);
  const action=label==='Equipment'?'Confirm installed quantities, service dates, warranty and replacement plans.':
   label==='Funding'?'Confirm the recipient, eligible uses, remaining balance and spending deadline.':
   'Confirm the buyer, approval stage, delivery and actual end user.';
  const reference=[o.source.label,o.source.date,o.source.url,o.sourceRecordId].join(' · ');
  return [{observation:o,label,action,reference,draft:[label,o.detail,o.limitation,action,o.question,reference].join(' · ')}];
 });
}
