import {portfolioEquipmentCoverage,portfolioProviderKey,referenceOnlyFamilies,type PortfolioEquipmentPrioritySnapshot} from './portfolioEquipmentPriority';
import {departmentKey,departmentProfile,profileSourceKey} from './departmentIdentity';
import type {AuthorityLink} from './procurementAuthorityInventory';
import {qualifyProviderOpportunities,type Qualification} from './opportunityQualification';
import {commercialActionsForQualifications} from './commercialTerritoryPlanning';
type Counters={providers:number;equipmentEvidence:number;documentaryReferences:number;documentaryResearchGap:number;qualified:number;linkedProject:number;activeCompetitive:number;responseReady:number;quantified:number;futureCapital:number;replacementResearch:number;restricted:number;closed:number;reportedProjectContact:number;reportedAuthority:number;historicalAuthorityLink:number;historicalApprovalBody:number;currentDelegationVerified:number;currentFunding:number;currentRemainingQuantity:number;reportedAuthorizedQuantity:number;withoutLinkedProject:number;withoutHistoricalAuthority:number;activeWithoutResponseReadiness:number;unclassified:number};
const counts=():Counters=>({providers:0,equipmentEvidence:0,documentaryReferences:0,documentaryResearchGap:0,qualified:0,linkedProject:0,activeCompetitive:0,responseReady:0,quantified:0,futureCapital:0,replacementResearch:0,restricted:0,closed:0,reportedProjectContact:0,reportedAuthority:0,historicalAuthorityLink:0,historicalApprovalBody:0,currentDelegationVerified:0,currentFunding:0,currentRemainingQuantity:0,reportedAuthorizedQuantity:0,withoutLinkedProject:0,withoutHistoricalAuthority:0,activeWithoutResponseReadiness:0,unclassified:0});
export function qualificationCoverageFlags(items:readonly Qualification[],day:string,now:number,hasReviewedProject=false){
 const actions=commercialActionsForQualifications(items,day,now);
 items=actions.map(a=>a.q);
 const r=actions.map(a=>a.readiness);
 const active=r.some(x=>x.active),ready=r.some(x=>x.responseReady);
 const project=hasReviewedProject||items.some(q=>!!q.projectId);
 return {qualified:!!items.length,linkedProject:project,activeCompetitive:active,responseReady:ready,quantified:r.some(x=>x.quantified),futureCapital:items.some(q=>q.outcome==='future-capital'),replacementResearch:items.some(q=>q.outcome==='replacement-research'),restricted:items.some(q=>q.outcome==='restricted-purchasing'),closed:items.some(q=>q.outcome==='completed-cancelled'),reportedProjectContact:items.some(q=>!!q.projectContact),reportedAuthority:items.some(q=>!!q.authority),currentFunding:items.some(q=>q.funding?.current&&q.funding.asOf===day),currentRemainingQuantity:items.some(q=>q.remaining?.current&&q.remaining.asOf===day),reportedAuthorizedQuantity:items.some(q=>q.authorized!==undefined),withoutLinkedProject:!project,activeWithoutResponseReadiness:active&&!ready,unclassified:!items.length};
}
export function measureCommercialCoverage(snapshot:PortfolioEquipmentPrioritySnapshot,day:string,now:number,links:readonly AuthorityLink[]=[],scope:{state?:string;county?:string;clinical?:string;transport?:string;category?:string}={}){
 const population=portfolioEquipmentCoverage(snapshot,scope.state??'all',scope.county??'all',scope.clinical??'all',scope.transport??'all');
 if(!population)return undefined;
 const equipment=new Map(snapshot.providers.map(p=>[p.evidenceKey,p.equipment]));
 const authorities=new Map<string,AuthorityLink[]>();
 for(const l of links){
  if(scope.category&&scope.category!=='all'&&!l.categories.includes(scope.category))continue;
  const key=l.state+'/'+(departmentKey(l.state,l.providerKey)??l.providerKey);
  const list=authorities.get(key)??[];list.push(l);authorities.set(key,list);
 }
 const total=counts(),byState=new Map<string,Counters>(),gaps:{key:string;ref:typeof population.providers[number]['ref'];name:string;state:string;missing:string[]}[]=[];
 for(const p of population.providers){
  const key=portfolioProviderKey(p.ref),rows=(equipment.get(key)??[]).filter(r=>!scope.category||scope.category==='all'||r.category===scope.category);
  const items=qualifyProviderOpportunities(rows,day,now);
  const documentFamilies=(p.documentReferenceFamilies??[]).filter(f=>!scope.category||scope.category==='all'||scope.category===f);
  const referenceOnly=referenceOnlyFamilies(p,rows,scope.category??'all');
  const matched=authorities.get(p.ref.state+'/'+profileSourceKey(departmentProfile(p.ref)))??[];
  const flags={...qualificationCoverageFlags(items,day,now,matched.length>0),equipmentEvidence:!!rows.length,documentaryReferences:documentFamilies.length>0,documentaryResearchGap:referenceOnly.length>0,historicalAuthorityLink:!!matched.length,historicalApprovalBody:matched.some(l=>l.role==='approving-body'),currentDelegationVerified:matched.some(l=>l.currentDelegationVerified),withoutHistoricalAuthority:!matched.length};
  const missing=[...(referenceOnly.length?['Verify equipment document references ('+referenceOnly.join(', ')+'); ownership, delivery and current purchasing need are unconfirmed']:[]),...(!flags.linkedProject?['Exact capital or purchasing project']:[]),...(!flags.historicalAuthorityLink?['Reviewed provider/project purchasing authority']:[]),...(!flags.reportedProjectContact?['Reported project contact']:[]),...(!flags.currentDelegationVerified?['Current delegated purchasing authority']:[]),...(flags.activeWithoutResponseReadiness?['Active notice response prerequisites']:[])];
  if(missing.length)gaps.push({key,ref:p.ref,name:p.name,state:p.ref.state,missing});
  const state=byState.get(p.ref.state)??counts();byState.set(p.ref.state,state);
  for(const target of [total,state]){
   target.providers++;
   for(const [k,v] of Object.entries(flags))if(v)target[k as Exclude<keyof Counters,'providers'>]++;
  }
 }
 return {asOf:day,total,states:[...byState.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([state,counts])=>({state,...counts})),gaps,limitation:'Unique canonical directory profiles; outcomes overlap by category. Current response-ready is not a forecast or proof of internal bid approval. Documentary research gaps count profiles with at least one reference-only category, not installed devices or qualified projects. Missing evidence is unknown, not a negative finding.'};
}
