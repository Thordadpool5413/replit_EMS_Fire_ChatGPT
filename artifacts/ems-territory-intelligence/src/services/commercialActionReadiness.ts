import type {Qualification} from './opportunityQualification';
import {noticeDeadlineIsFuture,responseGaps} from './noticeVerification';
export function commercialReadiness(q:Qualification,asOf:string,now=Date.now()){
 const active=q.outcome==='active-competitive'&&q.asOf===asOf&&q.checkedOn===asOf&&noticeDeadlineIsFuture(q.noticeEvidence,q.deadline,asOf,now);
 if(!active)return {active:false,responseReady:false,quantified:false,gaps:[q.outcome==='active-competitive'?'Reverify current official notice and addenda':'No verified active competitive notice']};
 const gaps=responseGaps(q.noticeEvidence,q.deadline,asOf,now);
 if(q.funding?.current&&q.funding.asOf===asOf&&q.funding.value===0)gaps.push('Reported current available funding is zero');
 if(q.remaining?.current&&q.remaining.asOf===asOf&&q.remaining.value===0)gaps.push('Reported current remaining quantity is zero');
 const responseReady=gaps.length===0;
 const quantified=responseReady&&!!q.funding?.current&&q.funding.asOf===asOf&&q.funding.value>0&&!!q.remaining?.current&&q.remaining.asOf===asOf&&q.remaining.value>0;
 return {active,responseReady,quantified,gaps};
}
export function commercialReadinessText(q:Qualification,asOf:string,now=Date.now()){
 return describeCommercialReadiness(commercialReadiness(q,asOf,now));
}
export function describeCommercialReadiness(r:ReturnType<typeof commercialReadiness>){
 if(!r.active)return 'No current response-ready competitive notice.';
 return [r.responseReady?'Response prerequisites documented; verify internal bid decision before submission.':'Current notice; response readiness unverified.',r.quantified?'Current positive funding and remaining quantity reported.':'Current positive funding and remaining quantity are not both established.',...r.gaps.map(g=>'Verify: '+g)].join(' · ');
}
