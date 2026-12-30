import {awardReviewDepth} from './awardReviewDepth';
import {stationReviewDepth} from './stationReviewDepth';
import type {LedgerRecord} from './reconciliationRecord';
import {archiveLegalName} from './retainedFederalGrantArchive';
import {stationGapLabels,stationGapQuestions} from './stationHistory';
const open=new Set(['identity_unresolved','identity_conflict','ambiguous','geography_unresolved','review_required']);
export const reviewLabels={
 recipient:'Verify who benefited from the award',
 conflict:'Reconcile recipient identifiers',
 grantMultiple:'Separate competing grant recipients',
 grantNone:'Identify the legal recipient',
 ...stationGapLabels,
 stationOne:'Check the candidate against the original roster',
 stationMultiple:'Separate competing station operators',
 stationNone:'Find a dated operator record',
};
type Task=keyof typeof reviewLabels;
export const reviewQuestions:Record<Task,string>={
 recipient:'Which signed award document connects this recipient and award number to the named operating department?',
 conflict:'Check the original award number, recipient, state and federal identifier across editions before assigning a recipient.',
 grantMultiple:'Which applicant appears on the signed award? Verify the grant administrator and operating department separately.',
 grantNone:'Obtain the recipient identifier and subaward or beneficiary schedule for this award.',
 ...stationGapQuestions,
 stationOne:'Compare the archived FDID, operator and address with a dated station roster. Resolve any operator change.',
 stationMultiple:'Which department staffed the site on the listed date? Check co-location, consolidation and changes of operator.',
 stationNone:'Find the department and station identifiers on a dated roster. Verify the site independently of its mailing address.',
};
type ReviewDetail={summary:string;check:string;category:string;lead?:string;links?:string[]};
// A lead is text for source review only. It cannot enter the ledger's
// candidates, routes, equipment, field totals or funding opportunities.
export function heldSourceReview(r:LedgerRecord){
 if(!open.has(r.status)||r.routes?.length)return;
 const count=r.candidates?.length??0;
 const item=(task:Task,uei='')=>{
  const detail:ReviewDetail|undefined=r.fundingObservation?awardReviewDepth(r,{task,uei}):stationReviewDepth(r);
  return {task,uei,question:detail?.check??reviewQuestions[task],count,detail};
 };
 const o=r.fundingObservation;
 if(o){
  const a=o.federalGrantArchive,d=o.federalGrantDetail;
  if(!a&&!d)return item(count?'grantMultiple':'grantNone');
  const match=(v:NonNullable<typeof a>|NonNullable<typeof d>)=>
   v.femaSourceUrl===o.sourceUrl&&v.awardNumber===o.awardNumber&&v.state===r.sourceState&&
   !!r.label&&archiveLegalName(v.recipient)===archiveLegalName(r.label);
  if(!r.id.startsWith(r.sourceState+'/')||!o.sourceUrl.endsWith('/'+r.id.split('/').at(-1))||
    d&&!match(d)||a&&(!match(a)||!a.rows.length||a.rows.some(t=>t.sourceId!==r.id||
    t.femaSourceUrl!==o.sourceUrl||t.recipientState!==r.sourceState||t.values.award_id_fain!==o.awardNumber||
    archiveLegalName(t.values.recipient_name??'')!==archiveLegalName(a.recipient))))return item('conflict');
  const ids=new Set([...(a?.rows??[]).map(t=>t.values.recipient_uei),...(d?[d.recipientUei]:[])]);
  const [id]=ids;
  return ids.size===1&&id&&/^[A-Z0-9]{12}$/.test(id)?item('recipient',id):item('conflict');
 }
 if(r.stationObservation)return item(count===1?r.stationReviewGap??'stationOne':count?'stationMultiple':'stationNone');
 return undefined;
}
export function reviewSearch(r:LedgerRecord){
 const t=heldSourceReview(r);
 return [t?.uei,t?.detail?.category,t?.detail?.summary,t?.detail?.lead,t?.detail?.check].filter(Boolean).join(' ');
}
export function reviewCsv(records:LedgerRecord[]){
 const row=(cells:unknown[])=>cells.map(v=>{
  const s=String(v??'');
  return '"'+(/^[\s\u0000-\u001f]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
 }).join(',');
 const lines=[row(['Original ID','Status','State','Source county','Label','Award or FDID','FY','Award USD','Recipient UEI','Observed or archived','Reason','Candidates only','Next check','Question','Source','Review category','Source evidence','Unconfirmed lead only','Additional sources'])];
 for(const r of records){
  const t=heldSourceReview(r);
  if(!t)continue;
  const g=r.fundingObservation,s=r.stationObservation;
  lines.push(row([r.id,r.status,r.sourceState,r.sourceCounty,r.label,g?.awardNumber??s?.reportedFdid,g?.fiscalYear,g?.awardAmount,t.uei,
    g?.observedOn??s?.archiveCollectionDate,r.reason,r.candidates?.map(c=>c.state+'/'+c.route).join(' | '),reviewLabels[t.task],t.question,g?.sourceUrl??s?.sourceUrl,
    t.detail?.category,t.detail?.summary,t.detail?.lead,t.detail?.links?.join(' | ')]));
 }
 return lines.join('\r\n');
}
