import {checksFor} from './providerVerification';
import {accountEvidenceReview} from './accountEvidenceReview';
import type {Agency,FieldNote} from '../types';
import {savedDepartmentRef,matchedWorkspaceAgency} from './matchedWorkspaceFacts';
import {sharedAgencyKey} from './sharedEvidence';
import {buildLeadershipReview,type DeviceRead,type ReviewReason} from './leadershipReview';
import type {ReviewedSample} from './reviewedAccountPriorities';
import type {ResolveLocation} from './geographicResearch';
import {reviewedCallPoints} from './preCallPlanning';
import {PROVIDER_EQUIPMENT_KINDS,type ProviderEquipmentKind} from './providerCompetitiveProfile';
import {validIsoDay,DAY_MS} from './documentedIntelligence';
import {candidateResearchObservation,reportedServiceResearchObservations,sameProvider,type ProviderRef,type SourceContext} from './providerSourceContextCore';
import {productAccountPlans} from './productAccountQualification';

export type CoachingTopic=ReviewReason|'pre-call';
export const COACHING_LABELS:Record<CoachingTopic,string>={'pre-call':'Pre-call preparation',deadline:'Purchasing timeline', 'follow-up':'Follow-up accountability','pipeline-risk':'Opportunity advancement','contact-gap':'Account discovery','document-gap':'Evidence validation','location-gap':'Field visit readiness','working-record-gap':'Opportunity qualification'};
type Prompt={objective:string;questions:readonly [string,string,string];measure:string};
const prompts:Record<CoachingTopic,Prompt>={
 'pre-call':{objective:'Prepare a specific, permission-based discovery conversation.',questions:['What do we know from current sources, and what is still unknown?','Which operational problem and authorized decision role should we clarify?','What mutually agreed next step would demonstrate progress?'],measure:'Record one verified need or an explicit evidence gap, the decision role to confirm, and a dated next action.'},
 deadline:{objective:'Verify the published purchasing milestone before deciding a response.',questions:['Is the date still current after amendments, extensions or cancellations?','What scope, eligibility and communication rules apply?','Who owns the next permissible step and when is it due?'],measure:'Check the official record, document current date and restrictions, and agree an internal next action.'},
 'follow-up':{objective:'Resolve outstanding commitments without treating overdue tasks as customer failure.',questions:['What was actually agreed and what remains outstanding?','What is blocking completion or a realistic revised date?','Which action can we complete or renegotiate with the appropriate owner?'],measure:'Review due tasks; record actual completion or an explicitly agreed revised owner and date.'},
 'pipeline-risk':{objective:'Clarify the actual opportunity status and next milestone.',questions:['What evidence supports the current stage?','What changed since the last update and which decision role must be confirmed?','What measurable action, owner and date should be recorded?'],measure:'Revalidate the working stage and record a supported milestone plus a dated next action.'},
 'contact-gap':{objective:'Check the activity record before planning account discovery.',questions:['Was contact recorded elsewhere or is the relationship still unknown?','Which verified priority is relevant to an authorized contact?','What question or permitted next conversation would establish a useful next step?'],measure:'Reconcile recorded contact history and define a permission-based discovery objective.'},
 'document-gap':{objective:'Establish the missing evidence before making account-specific claims.',questions:['Which record or review could not be established?','What official source or authorized observation would resolve the gap?','How will we verify the identity, date and scope before use?'],measure:'Record a current source reference or an explicit unresolved gap; do not qualify on missing evidence.'},
 'location-gap':{objective:'Verify a physical provider location before planning a field visit.',questions:['Is the reported site a physical service location or a mailing address?','Which source confirms the specific provider and site?','What verification or permission is required before visiting?'],measure:'Record a source-matched physical location or mark the visit location unresolved.'},
 'working-record-gap':{objective:'Determine whether a reviewed signal warrants a working opportunity.',questions:['What actual need has the agency confirmed?','Which role owns evaluation and purchasing decisions?','What supporting reference and dated next action would justify qualification?'],measure:'Record a user-validated need, decision role and reference, or retain discovery status.'}
};
export function buildCoachingReview(agencies:Agency[],selected:string[],samples:ReviewedSample[],device:DeviceRead[],resolve:ResolveLocation,today:string,started:number,now=Date.now()){
 const review=buildLeadershipReview(agencies,selected,samples,device,resolve,today,30,started,now);
 return {...review,rows:review.rows.map(a=>{
  const topics:CoachingTopic[]=[...a.reasons,'pre-call'];
  return {...a,topics};
 })};
}
export type CoachingAccount=ReturnType<typeof buildCoachingReview>['rows'][number];
// Only an existing eligible selected account may load public preparation context.
export function coachingPublicContextRef(account:CoachingAccount|undefined,directory:Agency[]){
 if(!account?.identityKey||sharedAgencyKey(account.agency)!==account.identityKey)return;
 const ref=savedDepartmentRef(account.agency);
 return ref&&matchedWorkspaceAgency(ref,directory)?.id===account.agency.id?ref:undefined;
}
export function coachingPrompt(account:CoachingAccount,topic:CoachingTopic):Prompt|undefined{
 if(!account.topics.includes(topic))return;
 if(topic==='pre-call'&&account.priority){
  const s=account.priority.signal,kind=s.evidence.kind;
  const focus=PROVIDER_EQUIPMENT_KINDS.some(k=>k===kind)?kind as ProviderEquipmentKind:undefined;
  const p=reviewedCallPoints(s.kind,focus);
  return {objective:p.objective,questions:p.questions,measure:'Verify the source and current account scope; record a confirmed need or evidence gap and an agreed next action if appropriate.'};
 }
 return prompts[topic];
}
/** Build an optional internal commitment from the same verified, selected-account
 * workflow question. Never create a task or change an opportunity automatically. */
export function coachingWorkflowOptions(expected:ProviderRef|undefined,context:SourceContext|undefined,now=Date.now()){
 if(!expected||!context||!sameProvider(expected,context.provider.ref))return [];
 const product=productAccountPlans(context,now).flatMap(p=>p.workflowQuestions.map(q=>({
  id:q.id,label:p.label+' · '+q.role,question:q.question,limitations:q.limitations,sources:q.sources,
  action:'Verify '+p.label+' workflow with '+q.role+'. Review the dated source and confirm current scope and relevance.',
  measure:'Record a verified workflow requirement or an explicit evidence gap, responsible role and agreed review date. Reference '+q.sources[0].observationId+'.'
 })));
 const sites=context.observations.filter(o=>o.groupId==='historical-station-identity-only'&&o.scope==='station'&&o.kind==='observation'&&o.identityBasis==='native').map(o=>({
  id:'historical-site/'+o.observationId,label:'Historical site · '+String(o.fields.find(f=>f.field==='name')?.value??'Verify site'),question:o.question,limitations:o.limitation,sources:[o],
  action:'Verify historical site and current operating responsibility with operations leadership; request a current station and asset record.',
  measure:'Confirm site, apparatus and equipment assignment, responsible role and review date, or record an explicit gap. Reference '+o.observationId+'.'
 }));
 const candidates=(context.researchCandidates??[]).map(candidate=>{
  const o=candidateResearchObservation(expected,candidate);
  return {id:'research-candidate/'+o.observationId,label:'Research candidate · '+o.subject,question:o.question,limitations:o.limitation,sources:[o],
   action:'Ask the customer whether the reported source record relates to this account; establish its current scope.',
   measure:'Record the customer confirmation, correction or unresolved relationship and the next action. Reference '+o.sourceRecordId+'.'};
 });
 const service=reportedServiceResearchObservations(context).map(o=>({id:'reported-service/'+o.observationId,label:'Reported service · '+o.subject,question:o.question,limitations:o.limitation,sources:[o],action:'Discuss the reported service designation with the responsible clinical or operations leader; clarify current scope.',measure:'Record current service designation, applicable locations and follow-up. Reference '+o.sourceRecordId+'.'}));
 const billing=(context.billingReview??[]).map(o=>({id:'billing/'+o.observationId,label:o.subject,question:o.question,limitations:o.limitation,sources:[o],
  action:'Identify the billing party, actual operator and purchasing authority separately.',measure:'Record the operator and sites confirmed or still unresolved. Reference '+o.sourceRecordId+'.'}));
 const events=accountEvidenceReview(context,expected).map(({observation:o,label,action})=>({
  id:'account-event/'+o.observationId,label:label+' · '+o.source.date+' · '+o.detail.slice(0,110),
  question:o.question,limitations:o.groupId==='quality'?o.limitation+' This measure is not evidence of device effect.':o.limitation,sources:[o],action,
  measure:'Record the confirmed status, responsible party and next review date. Reference '+o.observationId+'.'
 }));
 const gaps=checksFor(context,expected).map(item=>({
  id:'verification/'+item.id,label:'Field check · '+item.label,question:item.question,limitations:item.request,sources:[],
  action:item.question,measure:'Document the answer, responsible role, effective date and source, or schedule follow-up for the open question.'
 }));
 const call=context.callPrep;
 const next=call&&call.review&&call.review.route===[expected.state,expected.source,expected.id].join('/')?[{
  id:'call-review/'+call.review.route,label:'Next call · '+call.title,question:call.ask,
  limitations:'For verification only. Separate historical and billing evidence from current operating responsibility.',
  sources:[],action:'Ask '+call.role+' · '+call.ask,
  measure:'Record the response, source and effective date. Request · '+call.request,
 }]:[];
 return [...next,...gaps,...product,...service,...billing,...events,...sites,...candidates];
}
export type CoachingDraft={agencyId:string;identityKey:string;topic:CoachingTopic;action:string;measure:string;owner:string;dueDate:string};
export function coachingDraftError(d:CoachingDraft,today:string):string|undefined{
 if(!validIsoDay(today)||!validIsoDay(d.dueDate)||d.dueDate<today||Date.parse(d.dueDate)-Date.parse(today)>365*DAY_MS)return 'Choose a review date from today through the next 365 days.';
 for(const [v,max] of [[d.action,240],[d.measure,240],[d.owner,100]] as const)if(typeof v!=='string'||!v.trim()||v.length>max)return 'Enter a specific action, success measure and responsible owner within the field limits.';
 return undefined;
}
/** Only a confirmed coaching commitment becomes an existing internal task, never a field contact or opportunity update. */
export function makeCoachingTask(account:CoachingAccount|undefined,draft:CoachingDraft,confirmed:boolean,id:string,today:string,started:number,now=Date.now()):FieldNote{
 if(!confirmed||!id.trim()||!Number.isFinite(started)||!Number.isFinite(now)||started>now||now-started>=300000||!account||account.agency.id!==draft.agencyId||account.identityKey!==draft.identityKey||!coachingPrompt(account,draft.topic))throw Error('Current selected account, coaching topic and explicit validation required.');
 const error=coachingDraftError(draft,today);if(error)throw Error(error);
 return {id,date:today,repName:'',meetingType:'Standalone task',notes:'',taskOnly:true,nextAction:'Coaching: '+draft.action.trim()+' | Success measure: '+draft.measure.trim(),owner:draft.owner.trim(),dueDate:draft.dueDate,priority:'normal',followUpStatus:'open'};
}
