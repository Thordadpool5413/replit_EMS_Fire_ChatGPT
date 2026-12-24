import {grantQuestion} from './stateGrantReview';
import {operationalDimension,sameProvider,type SourceContext,type ProviderRef,type SourceObservation} from './providerSourceContextCore';

function reviewTopic(o:SourceObservation):[string,string]|undefined{
 if(o.scope==='station'&&o.groupId==='historical-station-details'&&o.identityBasis==='native'){
  return ['Historical station','Confirm the operator on the archive date, then check the current station roster, apparatus and device assignments separately.'];
 }
 if(o.scope==='billing-organization'){
  switch(o.groupId){
   case 'billing-link':return ['Billing relationship','Verify the named billing entity, operating agency and dates of the agreement before attributing any claims.'];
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
 // Prefer the shared operations projection over parallel native incident rows.
 if(o.groupId==='operations'||o.groupId==='usfa-native-metrics'){
  switch(operationalDimension(o)){
   case 'activity':return ['Incident activity','Confirm reporting participation and the incident period. Separate rescue responses, patient contacts and transports.'];
   case 'fleet':return ['Registered units','Which units are staffed, in reserve or shared? Check device assignments against the active roster.'];
   case 'stations':return ['Station count','Confirm active locations and shared sites before planning visits or estimating equipment needs.'];
   case 'staffing':return ['Staffing','Check shift coverage and current staffing. Personnel counts do not establish crew certification.'];
  }
  return;
 }
 if(o.groupId==='official-credentials'&&o.identityBasis==='native')return ['Credential','Check the credential holder, jurisdiction, effective dates and authorized services. Confirm transport authority separately.'];
 if(o.groupId==='quality'){
  const field=(name:string)=>o.fields.find(f=>f.field===name)?.value;
  const kind=field('clinicalObservation.kind');
  const measure=field('label');
  if(kind==null&&typeof measure==='string'){
   if(/^(Stroke|STEMI|Trauma) alerts$/i.test(measure))return ['Clinical alerts','Ask how many alerts met destination criteria, which facilities received patients and how many cases reached the appropriate destination. Keep alert volume separate from performance rates.'];
   if(/^(Monthly reported cardiac arrests|Cardiac arrests|Cardiac arrest resuscitation attempts)$/i.test(measure))return ['Cardiac arrest volume','Confirm treated arrests, exclusions and outcome follow-up. Do not use all arrests as the denominator for ROSC or survival.'];
   if(/\b(response|turnout)\b/i.test(measure))return ['Response timing','Verify the start and stop events, service area and reporting period. Compare means and percentiles separately.'];
  }
  const cohort=String(field('clinicalObservation.cohort')??'').trim();
  if((kind==='outcome'||kind==='process')&&/^(?:pa?ediatric|children|infants|neonates)\b/i.test(cohort)&&! /\b(?:adults?|mixed|all ages)\b/i.test(cohort))
    return [kind==='outcome'?'Pediatric outcome':'Pediatric process','Confirm age limits, eligible cases and reporting dates. Ask which children received the intervention and which outcomes were followed separately.'];
  if(kind==='outcome')return ['Patient outcome','Ask clinical leadership for the cohort, eligible case count and reporting interval. Separate ROSC, discharge survival and neurological outcomes.'];
  if(kind==='process')return ['Care process','Verify eligible cases, completed interventions and exclusions. Ask how exceptions are reviewed.'];
  return ['Quality measure','Confirm the reported definition, population and period before comparing performance.'];
 }
 if(o.groupId==='medical-oversight')return ['Medical oversight','Confirm the current appointment, clinical review responsibilities and decision authority.'];
 if(o.groupId==='operating-contacts')return ['Agency contact','Confirm who manages clinical review, fleet operations and purchasing for this location.'];
 if(o.groupId==='service-capabilities')return ['Service capability','Verify staffing, crew level, transport agreements and equipment assignments independently.'];
 if(o.groupId==='equipment-document-references')return ['Equipment reference','Identify the buyer and end user. Verify receipt and deployment separately from the document wording.'];
 if(o.groupId==='equipment'&&o.fields.some(f=>f.field==='assetContext.capitalProject.projectId')){
  return ['Equipment project','Which units were delivered to this department? Verify the incumbent, approval stage, funded share and receiving record before counting this project.'];
 }
 if(o.groupId==='equipment')return ['Equipment','Confirm installed quantities, service dates, warranty and replacement plans.'];
 if(o.category==='funding'&&['funding','retained-awards'].includes(o.groupId)){
  const field=(key:string)=>o.fields.find(f=>f.field===key)?.value;
  const purpose=field('equipmentSource.text');
  if(field('equipmentSource.role')==='grant-recipient'&&typeof purpose==='string'){
   if(/\bstryker\b/i.test(purpose))return ['Stryker grant reference',grantQuestion(purpose)+' The award names Stryker. Keep it separate from installed inventory and competitor share.'];
   if(/\bzoll\b/i.test(purpose))return ['ZOLL grant reference',grantQuestion(purpose)+' Confirm whether the final order followed the grant description.'];
   if(/\b(?:ambulances?|gurney|stretchers?|cot)\b/i.test(purpose))return ['Vehicle and transport equipment funding','Confirm which vehicles or transport equipment the award covered, what was delivered and who operates it. Check monitor and CPR equipment separately.'];
   if(/\bCPR\b.*\bkits?\b/i.test(purpose))return ['CPR training funding','Ask who received the training kits and how participation was tracked. Training supplies do not establish clinical outcomes or mechanical CPR ownership.'];
  }
 }
 if(o.category==='funding')return ['Funding','Confirm the recipient, eligible uses, remaining balance and spending deadline.'];
 if(o.category==='procurement')return ['Purchasing','Confirm the buyer, approval stage, delivery and actual end user.'];
 return undefined;
}

/** Check one row without borrowing values from another asset or period. */
export function reviewGaps(o:SourceObservation){
 if(o.kind!=='observation'||o.scope!=='provider')return [];
 const fields=new Map(o.fields.map(f=>[f.field,f.value]));
 const present=(key:string)=>String(fields.get(key)??'').trim().length>0;
 const count=(key:string,min:number)=>{
  const n=fields.get(key);
  return typeof n==='number'&&Number.isSafeInteger(n)&&n>=min?n:undefined;
 };
 const gaps:string[]=[];
 if(o.groupId==='quality'){
  if(!present('reportingPeriod'))gaps.push('reporting period');
  const kind=fields.get('clinicalObservation.kind');
  if(kind==='process'||kind==='outcome'){
   if(!present('clinicalObservation.cohort'))gaps.push('eligible population');
   if(fields.get('format')==='percent'||present('clinicalObservation.denominator')){
    const n=count('clinicalObservation.numerator',0),d=count('clinicalObservation.denominator',1);
    if(n===undefined)gaps.push('qualifying case count');
    if(d===undefined)gaps.push('positive denominator');
    if(n!==undefined&&d!==undefined&&n>d)gaps.push('case counts and denominator do not agree');
   }
  }
 }
 if(o.groupId==='equipment'){
  if(!present('model'))gaps.push('model');
  if(count('quantity',0)===undefined)gaps.push('quantity');
  if(!present('lastPurchasedOn')&&!present('acquiredOn'))gaps.push('purchase or acquisition date');
  if(!present('deployment'))gaps.push('deployment');
  if(!present('serviceEnds')&&!present('warrantyEnds'))gaps.push('service or warranty end date');
 }
 return gaps;
}

/** Review only. No product assignment, score, balance or automatic TPS write. */
export function accountEvidenceReview(context:SourceContext|undefined,expected:ProviderRef){
 if(!context||!sameProvider(context.provider.ref,expected))return [];
 const seen=new Set<string>();
 return context.observations.flatMap(o=>{
  if(o.kind!=='observation'||seen.has(o.observationId))return [];
  const topic=reviewTopic(o);
  if(!topic)return [];
  const [label,prompt]=topic;
  const gaps=reviewGaps(o);
  const action=gaps.length?prompt+' Check these fields for this record — '+gaps.join(', ')+'.':prompt;
  seen.add(o.observationId);
  const reference=[o.source.label,o.source.date,o.source.url,o.sourceRecordId].join(' · ');
  return [{observation:o,label,action,reference,draft:[label,o.detail,o.limitation,action,o.question,reference].join(' · ')}];
 });
}
