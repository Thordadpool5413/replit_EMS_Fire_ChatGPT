import {sameProvider,type SourceContext,type ProviderRef,type SourceObservation} from './providerSourceContextCore';

function reviewTopic(o:SourceObservation):[string,string]|undefined{
 if(o.scope==='billing-organization'){
  switch(o.groupId){
   case 'billingDenials':return ['Denials','Check the payer, adjudicated denominator, initial denials and final appeal outcomes before estimating any recoverable amount.'];
   case 'payerMix':return ['Payer mix','Confirm whether the shares describe patients, transports, charges or payments and which period they cover.'];
   case 'billing':return ['Billing','Separate charges, allowances, receipts and outstanding balances by payer and period.'];
   case 'medicaid':return ['Medicaid','Review paid amounts and claim lines with the named billing organization. Confirm the operator separately.'];
   case 'medicare':return ['Medicare','Confirm the billing entity and service codes. Separate mileage, intercept and transport units before discussing crew responsibilities.'];
   case 'billing-contacts':return ['Billing contact','Confirm the billing contact and ask who handles agency purchasing separately.'];
   case 'official-enrollments':return ['Enrollment','Check enrollment dates and the provider organization responsible for the service.'];
   case 'wa-rate-owner':case 'wa-contractor':return ['Rate schedule','Confirm the applicable contract, payer and effective period. Keep published rates separate from collected revenue.'];
  }
  return;
 }
 if(o.scope!=='provider')return;
 if(o.groupId==='quality'){
  const field=(name:string)=>o.fields.find(f=>f.field===name)?.value;
  const kind=field('clinicalObservation.kind');
  if(kind==='outcome')return ['Patient outcome','Ask clinical leadership for the cohort, eligible case count and reporting interval. Separate ROSC, discharge survival and neurological outcomes.'];
  if(kind==='process')return ['Care process','Verify eligible cases, completed interventions and exclusions. Ask how exceptions are reviewed.'];
  return ['Quality measure','Confirm the reported definition, population and period before comparing performance.'];
 }
 if(o.groupId==='medical-oversight')return ['Medical oversight','Confirm the current appointment, clinical review responsibilities and decision authority.'];
 if(o.groupId==='operating-contacts')return ['Agency contact','Confirm who manages clinical review, fleet operations and purchasing for this location.'];
 if(o.groupId==='service-capabilities')return ['Service capability','Verify staffing, crew level, transport agreements and equipment assignments independently.'];
 if(o.groupId==='equipment-document-references')return ['Equipment reference','Identify the buyer and end user. Verify receipt and deployment separately from the document wording.'];
 if(o.groupId==='equipment')return ['Equipment','Confirm installed quantities, service dates, warranty and replacement plans.'];
 if(o.category==='funding')return ['Funding','Confirm the recipient, eligible uses, remaining balance and spending deadline.'];
 if(o.category==='procurement')return ['Purchasing','Confirm the buyer, approval stage, delivery and actual end user.'];
 return undefined;
}

/** Review only. No product assignment, score, balance or automatic TPS write. */
export function accountEvidenceReview(context:SourceContext|undefined,expected:ProviderRef){
 if(!context||!sameProvider(context.provider.ref,expected))return [];
 const seen=new Set<string>();
 return context.observations.flatMap(o=>{
  if(o.kind!=='observation'||seen.has(o.observationId))return [];
  const topic=reviewTopic(o);
  if(!topic)return [];
  const [label,action]=topic;
  seen.add(o.observationId);
  const reference=[o.source.label,o.source.date,o.source.url,o.sourceRecordId].join(' · ');
  return [{observation:o,label,action,reference,draft:[label,o.detail,o.limitation,action,o.question,reference].join(' · ')}];
 });
}
