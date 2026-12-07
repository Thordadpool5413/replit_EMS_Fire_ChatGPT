import type {EquipmentCapitalProject} from '../data/providerProfileEvidence';
const nonblank=(x:unknown):x is string=>typeof x==='string'&&!!x.trim();
export function isEvidenceUrl(x:unknown):x is string{
 if(!nonblank(x))return false;
 try{const u=new URL(x);return u.protocol==='https:'&&!!u.hostname&&!u.username&&!u.password&&!u.port;}catch{return false;}
}
export function noticeHasCurrentSourceProof(p:EquipmentCapitalProject,day:string){
 return p.officialStatusCheckedOn===day&&p.addendaCheckedOn===day&&isEvidenceUrl(p.noticeStatusSourceUrl)&&isEvidenceUrl(p.noticeAddendaSourceUrl)&&nonblank(p.noticeAddendaBasis);
}
export type NoticeResponseEvidence={statusUrl:string;addendaUrl:string;addendaBasis:string;deadlineAt?:string;timeZone?:string;channel?:string;eligibility?:EquipmentCapitalProject['supplierEligibility'];eligibilityOn?:string;eligibilityUrl?:string;eligibilityBasis?:string;restriction?:EquipmentCapitalProject['restrictionDisposition'];restrictionOn?:string;restrictionUrl?:string;restrictionBasis?:string};
export function noticeResponseEvidence(p:EquipmentCapitalProject,day:string):NoticeResponseEvidence|undefined{
 if(!noticeHasCurrentSourceProof(p,day))return undefined;
 return {statusUrl:p.noticeStatusSourceUrl!,addendaUrl:p.noticeAddendaSourceUrl!,addendaBasis:p.noticeAddendaBasis!,deadlineAt:p.noticeDeadlineAt,timeZone:p.noticeTimeZone,channel:p.noticeSubmissionChannel,eligibility:p.supplierEligibility,eligibilityOn:p.eligibilityCheckedOn,eligibilityUrl:p.eligibilitySourceUrl,eligibilityBasis:p.eligibilityBasis,restriction:p.restrictionDisposition,restrictionOn:p.restrictionsCheckedOn,restrictionUrl:p.restrictionsSourceUrl,restrictionBasis:p.restrictionsBasis};
}
type DeadlineEvidence=Pick<NoticeResponseEvidence,'deadlineAt'|'timeZone'>;
function exactDeadlineTimestamp(e:DeadlineEvidence|undefined,localDay:string|undefined){
 if(!e?.deadlineAt||!e.timeZone||!localDay||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(e.deadlineAt))return undefined;
 const ms=Date.parse(e.deadlineAt);
 if(!Number.isFinite(ms)||new Date(ms).toISOString()!==(e.deadlineAt.includes('.')?e.deadlineAt:e.deadlineAt.slice(0,-1)+'.000Z'))return undefined;
 try{
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:e.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(ms),get=(k:string)=>parts.find(p=>p.type===k)?.value;
  return [get('year'),get('month'),get('day')].join('-')===localDay?ms:undefined;
 }catch{return undefined;}
}
export function exactDeadlineMatches(e:DeadlineEvidence|undefined,localDay:string|undefined,now:number){
 const timestamp=exactDeadlineTimestamp(e,localDay);
 return timestamp!==undefined&&timestamp>now;
}
export function noticeDeadlineIsFuture(e:DeadlineEvidence|undefined,localDay:string|undefined,asOf:string,now:number){
 if(!localDay)return false;
 const timestamp=exactDeadlineTimestamp(e,localDay),evaluatedAt=new Date(now);
 if(timestamp!==undefined&&Number.isFinite(+evaluatedAt)&&evaluatedAt.toISOString().slice(0,10)===asOf)return timestamp>now;
 // A date alone cannot establish that bidding is still open on the deadline day.
 return localDay>asOf;
}
export function responseGaps(e:NoticeResponseEvidence|undefined,deadline:string|undefined,day:string,now:number){
 const gaps:string[]=[];
 if(!e||!isEvidenceUrl(e.statusUrl)||!isEvidenceUrl(e.addendaUrl)||!nonblank(e.addendaBasis))gaps.push('Official notice and complete addenda evidence');
 if(!exactDeadlineMatches(e,deadline,now))gaps.push('Exact future deadline time and source time zone');
 if(!nonblank(e?.channel))gaps.push('Designated submission / clarification channel');
 if(e?.eligibility!=='eligible'||e.eligibilityOn!==day||!isEvidenceUrl(e.eligibilityUrl)||!nonblank(e.eligibilityBasis))gaps.push('Supplier-specific current eligibility and evidence');
 if(e?.restriction!=='no-blocking-restriction'||e.restrictionOn!==day||!isEvidenceUrl(e.restrictionUrl)||!nonblank(e.restrictionBasis))gaps.push('Current contractual and purchasing restrictions review');
 return gaps;
}
