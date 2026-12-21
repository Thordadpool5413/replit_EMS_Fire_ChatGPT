import {serviceReviewNote} from './serviceReviewEvidence';
import type {DirectoryProvider} from './providerCatalog';
import type {ProviderRef,SourceContext} from './providerSourceContextCore';
import {countyInState} from './retainedGeographicScope';

export type FieldCheck={id:'conflict'|'designation'|'medical'|'clinical'|'transport'|'county'|'location';label:string;question:string;request:string};
export type DirectoryChecks={ref:ProviderRef;items:FieldCheck[];review?:ReturnType<typeof serviceReviewNote>};

// These are questions about the current edition. They are never observations,
// answers, evidence of absence, buying signals or scoring inputs.
export function directoryChecks(row:DirectoryProvider):DirectoryChecks{
 const s=row.serviceClassification;
 const items:FieldCheck[]=[];
 if(s?.conflictingMedicalScope){
  items.push({id:'conflict',label:'Conflicting reports',question:'Which stations and dates do the conflicting medical service reports cover?',request:'Resolve the operator and current authorization before using any level or transport label.'});
 }else if(s?.noMedicalReported){
  items.push({id:'medical',label:'No medical service reported',question:'Does the reported nonmedical scope still apply at every location? Who responds to EMS calls?',request:'Check the current service agreement and identify any separate EMS operator.'});
 }else if(s){
  if(!s.observations.length)items.push({id:'designation',label:'Service designation',question:'Does this department provide fire response, EMS, both, or another service?',request:'Confirm the operating organization and request its current service roster.'});
  if(!s.clinical.length)items.push({id:'clinical',label:'Clinical level',question:'If medical care is provided, which units operate at ALS, BLS or another level?',request:'Record the authorized level by unit, effective date and source. Keep billing codes separate.'});
  if(!s.transport.length)items.push({id:'transport',label:'Transport role',question:'Who transports patients from each site, and which units provide response only?',request:'Confirm ground, air or nontransport responsibilities from a current agreement or license.'});
 }
 if(![row.county,...(row.otherPlaces??[]).map(p=>p.county)].some(c=>countyInState(c,row.ref.state))){
  const conflict=row.countyConflict;
  items.push({id:'county',label:conflict?'County conflict':'County unresolved',
   question:conflict?'Which physical site explains the difference between registry county '+conflict.registry+' and address county '+conflict.streetMatch+'?':'What is the physical operating address and county for this location?',
   request:(row.address?.trim()?'Compare the retained address '+row.address.trim()+' with the operating site. ':'Request the physical street address first. ')+
    'Verify the street, city and county together. Separate mailing, billing and service areas.'});
 }else if(row.countyReviewNote){
  items.push({id:'location',label:'Directory placement only',question:'Does the reported address represent an active operating site?',request:row.countyReviewNote});
 }
 const review=s&&row.serviceTrace?serviceReviewNote(s,row.serviceTrace):undefined;
 if(review){
  const {flags}=review;
  for(const item of items){
   if(item.id==='clinical'&&(flags.als||flags.bls)){
    const levels=[flags.als?'ALS':'',flags.bls?'BLS':''].filter(Boolean).join(' and ');
    item.question='The linked billing records include '+levels+' in 2024. Which organization staffed those units, and what levels are authorized today?';
   }
   if(item.id==='transport'&&flags.transport)item.question='Who operated the vehicles behind the 2024 billed transports, and who handles transport today?';
   if(item.id==='designation'&&review.followUp){
    item.question=review.followUp.question;
    item.request+=' '+review.followUp.planning;
   }
   if(item.id==='medical'&&flags.scope)item.question='Do the nonmedical report and historical activity describe different operators, dates or response roles?';
   if(item.id==='county'||item.id==='location')continue;
   const detail=review.basis.filter(b=>item.id==='clinical'||item.id==='transport'?b.startsWith('Medicare'):true);
   if(item.id==='designation'&&review.followUp){
    const key=review.followUp.key;
    const first=key==='responseLead'?'NFIRS':key==='registrationLead'?'NPPES':key==='staffLead'?'NERIS':
      key==='rosterLead'?row.serviceTrace?.roster[0]?.source:'Medicare';
    if(first)detail.sort((a,b)=>Number(b.startsWith(first))-Number(a.startsWith(first)));
   }
   if(detail.length)item.request+=' Check '+detail.slice(0,2).join(' / ')+(detail.length>2?' and '+(detail.length-2)+' more records in Sources.':'.');
  }
 }
 return {ref:row.ref,items,review};
}

export function checksFor(context:SourceContext|undefined,ref:ProviderRef|undefined):FieldCheck[]{
 const c=context?.directoryChecks;
 if(!context||!c||!ref)return [];
 return [context.provider.ref,c.ref].every(r=>r.state===ref.state&&r.source===ref.source&&r.id===ref.id)?c.items:[];
}
export const fieldCheckText=(item:FieldCheck)=>[item.label+' to verify',item.question,item.request].join(' · ');

// Keep notes separate from imported service observations. The full route is
// part of the field key so relinking an account never reuses another site's notes.
export function directoryReviewFacts(context:SourceContext|undefined,ref:ProviderRef|undefined){
 if(!ref)return [];
 const identity=[ref.state,ref.source,ref.id].join('/');
 return checksFor(context,ref).map(check=>({
  id:'directory-check/'+identity+'/'+check.id,
  label:'Field check · '+check.label,
  value:['conflict','medical','location'].includes(check.id)?'Review required':'Not reported',
  check,
  candidateSource:{sourceRecordId:identity,sourceName:'Provider directory follow-up',sourceKind:'directory'},
 }));
}
