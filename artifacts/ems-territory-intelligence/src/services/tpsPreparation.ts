import {commercialPartyText} from './commercialPartyEvidence';
import {authorityLinkText} from './procurementAuthorityInventory';
import {commercialActionText} from './commercialTerritoryPlanning';
import {reportedServiceResearchObservations,sameProvider,type ProviderRef,type SourceContext} from './providerSourceContextCore';
import {productAccountPlans} from './productAccountQualification';

export type TpsField='hypothesis'|'stakeholders'|'nextAction';
export function tpsPreparation(context:SourceContext|undefined,expected:ProviderRef,now:number){
 if(!context||!sameProvider(context.provider.ref,expected))return [];
 return productAccountPlans(context,now).map(plan=>{
  const questions=[
   ...plan.workflowQuestions.map(q=>({role:q.role,question:q.question,limitation:q.limitations,
    references:q.sources.map(o=>o.source.label+' · '+o.source.date+' · '+o.sourceRecordId)})),
   ...plan.evidenceGaps.map(q=>({role:q.role,question:q.question,limitation:'Evidence gap. Confirm before relying on this information.',references:q.sourceRecords})),
  ];
  const stakeholderEvidence=(text:string,source:{label:string;date:string;url:string})=>
   [text,source.label,source.date,source.url].join(' · ');
  const historical=[...new Set([
   ...plan.historicalParties.map(p=>stakeholderEvidence(commercialPartyText(p),p.source)),
   ...plan.independentAuthorities.map(a=>stakeholderEvidence(authorityLinkText(a),a.source))
  ])];
  const projects=plan.projects.map(({action,gaps,parties,authorities,lifecycle})=>({
   stakeholders:[...new Set([
    ...parties.map(p=>stakeholderEvidence(commercialPartyText(p),p.source)),
    ...authorities.map(a=>stakeholderEvidence(authorityLinkText(a),a.source))
   ])],
   stages:[...new Set(lifecycle?.scopes.filter(s=>s.category===plan.family).flatMap(s=>s.documentedStages)??[])],
   detail:commercialActionText(action,now),
   limitations:[...action.q.limitations,...gaps],
   references:action.q.sources.map(s=>[s.label,s.date,s.url].join(' · ')),
  }));
  const records=[...plan.evidence.equipment,...plan.evidence.documents].map(o=>({
   id:o.observationId,detail:o.detail,limitation:o.limitation,
   reference:[o.source.label,o.source.date,o.source.url].join(' · ')
  }));
  return {projects,records,historical,family:plan.family,label:plan.label,why:plan.why,questions,
   roles:plan.label+' · Roles to verify: '+plan.roles,
   action:plan.label+' · Proposed '+plan.asOf+': '+plan.nextAction};
 });
}
export function appendTpsItem(current:string,item:string){
 const line=item.replace(/\s+/g,' ').trim();
 if(!line||current.split(/\r?\n/).some(row=>row.trim()===line))return current;
 return current+(current&&!current.endsWith('\n')?'\n':'')+line;
}

export function tpsServicePreparation(context:SourceContext|undefined,expected:ProviderRef){
 if(!context||!sameProvider(context.provider.ref,expected)||(!context.serviceClassification&&!context.billingReview?.length))return undefined;
 return [...reportedServiceResearchObservations(context),...(context.billingReview??[])].map(o=>{
  const reference=[o.source.label,o.source.date,o.source.url].join(' · ');
  return {id:o.observationId,detail:o.detail,reference,question:o.question,limitation:o.limitation,
   draft:[o.question,o.detail,o.limitation,reference].join(' · ')};
 });
}

/** Identity-only records support questions, never claim amounts or commercial scoring. */
export function missingPaymentHistory(context:SourceContext|undefined,expected:ProviderRef){
 if(!context||!sameProvider(context.provider.ref,expected)||context.unavailable?.length)return [];
 const ids=new Set<string>(),reported=new Set<string>();
 for(const o of context.observations){
  if(o.scope!=='billing-organization')continue;
  const npi=o.fields.find(f=>f.field==='npi')?.value;
  if(typeof npi!=='string'||!/^\d{10}$/.test(npi))continue;
  if(o.groupId==='medicaid'||(o.groupId==='payment-identity'&&o.fields.some(f=>f.field==='hasRetainedYears'&&f.value===true)))reported.add(npi);
  if(o.kind==='metadata'&&o.groupId==='payment-identity'&&o.fields.some(f=>f.field==='hasRetainedYears'&&f.value===false))ids.add(npi);
 }
 return [...ids].filter(npi=>!reported.has(npi)).sort().map(npi=>({npi,question:'Which payer and reporting years does billing NPI '+npi+' cover for this department? No retained annual Medicaid figures. Confirm the operating agency separately.'}));
}
