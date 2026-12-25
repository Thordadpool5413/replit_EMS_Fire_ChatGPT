import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import type {ProviderServiceClassification} from './providerServiceClassification';
import {retainedAccountReview,type CallInputs,type CallBrief} from './retainedAccountReview';
import {departmentAliases,profileSourceKey} from './departmentIdentity';
import {retainedMedicaidRows} from './retainedOrganizationBilling';
import {tierReview} from './fieldReview';
import {billedTier,transportBillingRows} from './cmsAmbulanceEvidence';
import {deviceReview,measureGaps,payerPeriods} from './providerFollowUp';
import {formatProviderMetric} from './providerCardIntelligence';
import {providerDocumentPurchaseReview} from './documentaryPurchaseReview';

type Brief=CallBrief;
type Lead={title:string;role:string;reason:string;ask:string;request:string};
const units=(n:number)=>n.toLocaleString('en-US');
const join=(parts:(string|undefined|false)[])=>parts.filter(Boolean).join(' · ');

function directoryEntry(ref:ProviderProfileRef,b:Brief,keys:Set<string>){
 const c=b.contacts.find(row=>!row.billingOnly&&row.state===ref.state&&keys.has(row.key)&&row.phone?.trim());
 if(c)return {name:c.agency,role:c.key.startsWith('FDID:')?'Headquarters':'Practice location',phone:c.phone,
  label:c.label,date:c.date,url:c.sourceUrl};
 const person=b.evidence?.contacts?.find(p=>p.name&&p.phone);
 if(person)return {name:person.name!,role:person.role,phone:person.phone,label:person.source.label,date:person.source.date,url:person.source.url};
 return undefined;
}

/** Called only after canonical route and brief binding. No matching by name,
 * aggregation across organizations, additional network reads or write-back. */
export function providerCallPrep(ref:ProviderProfileRef,s:ProviderServiceClassification|undefined,b:Brief,input?:CallInputs){
 const key=profileSourceKey(ref);
 const keys=new Set([key,...departmentAliases(ref.state,key)]);
 const e=b.evidence;
 const editions=b.medicare.flatMap(m=>m?.status==='published-rows'?[m]:[]);
 const tier=tierReview(s,editions.flatMap(transportBillingRows));
 const periods=tier?payerPeriods(editions,b.payments):[];
 const billing=(tier?.evidence??[]).map(g=>{
  const m=editions.find(x=>x.npi===g.npi&&x.reportingYear===g.year)!;
  const names=[...new Set(m.rows.filter(row=>row.npi===g.npi).map(row=>row.organizationName).filter(Boolean))];
  const org=[...b.contacts,...b.billingContacts].find(c=>c.key==='NPI:'+g.npi);
  const payments=b.payments.find(p=>p.npi===g.npi)?.years;
  const paid=payments?retainedMedicaidRows(payments).find(row=>row.year===String(g.year)):undefined;
  const other=transportBillingRows(m).filter(r=>!billedTier(r.code));
  return {...g,other,paid:paid&&{year:paid.year,lines:paid.claimLines,cents:paid.paidCents},name:names.length===1?names[0]:'NPI '+g.npi,alternate:org?.reportedOtherName,
   linked:!keys.has('NPI:'+g.npi),medicaid:periods.find(p=>p.npi===g.npi)?.medicaid??[],url:m.sourceUrl};
 }).sort((a,b)=>b.year-a.year||a.npi.localeCompare(b.npi));
 const documents=providerDocumentPurchaseReview(e);
 const document=documents[0];
 const asset=e?.equipment?.find(row=>row.assetContext?.capitalProject?.relationship==='exact-project')??e?.equipment?.[0];
 const q=e?.quality?.find(m=>m.clinicalObservation?.kind==='outcome')??e?.quality?.find(m=>m.clinicalObservation);
 const clinical=q&&q.clinicalObservation?{
  measure:q.label,value:formatProviderMetric(q),period:q.reportingPeriod,kind:q.clinicalObservation.kind,
  cohort:q.clinicalObservation.cohort,missing:measureGaps(q),source:q.source,
 }:undefined;
 const incident=b.publicActivity.find(m=>m.label==='NFIRS rescue and EMS incident reports'&&m.value>0&&m.reportingPeriod);
 const rescue=incident?{count:incident.value,period:incident.reportingPeriod,source:incident.source}:undefined;
 // Use only attached, active source records. Contracts can identify vendors, not buyers.
 const a=b.awards.filter(r=>r.evidenceType==='fema-afg'&&!r.supersededBy?.length&&r.status==='Awarded')
  .sort((x,y)=>(y.fiscalYear??0)-(x.fiscalYear??0)||(y.awardedOn??'').localeCompare(x.awardedOn??''))[0];
 const award=a?{title:a.title,status:a.status,recipient:a.recipient,id:a.awardCode??a.evidenceId,amount:a.amount,
  date:a.awardedOn||(a.fiscalYear?'FY '+a.fiscalYear:a.source.date),basis:a.amountBasis||a.basis,source:a.source}:undefined;
 const report=s?.observations.find(o=>o.noMedical)??s?.observations[0];
 let lead:Lead|undefined;
 if(tier){
  const g=billing[0];
  const billed=[g.ALS&&units(g.ALS)+' ALS',g.BLS&&units(g.BLS)+' BLS'].filter(Boolean).join(' and ');
  const reason=join([report&&join([report.original,report.credentialId,report.date??undefined]),
   g.name+' billed '+billed+' Medicare service units in '+g.year]);
  const linked=billing.find(r=>r.linked);
  const ask=linked?'Which agency staffed the transports billed by '+linked.name+' in '+linked.year+'? ':undefined;
  const specialty=billing.find(g=>g.other.some(r=>r.code==='A0434'));
  const extra=specialty?' Who staffed the separately billed specialty care transports?':'';
  lead={title:tier.title,role:tier.issue==='level'?'EMS training or clinical lead':'EMS operations lead',reason,
   ask:ask?(ask+(tier.issue==='conflict'?'Who holds the response agreement today?':tier.question)):tier.question,
   request:tier.request};
  lead.ask+=extra;
 }else if(asset){
  const prompts=deviceReview(asset);
  lead={title:'Check the equipment plan',role:'Equipment or fleet lead',
   reason:join([asset.status,[asset.manufacturer??asset.brand,asset.model].filter(Boolean).join(' ')||asset.category,
    asset.source.date,asset.serviceEnds&&'Service end '+asset.serviceEnds]),
   ask:prompts.timing+' '+prompts.authority,request:prompts.requests.join(', ')||'Current inventory and capital plan'};
 }else if(document){
  lead={title:'Trace the purchase',role:'Purchasing or grants office',
   reason:join([document.title,document.date,document.status]),ask:document.question,request:document.request};
 }else if(clinical){
  lead={title:'Review the reported '+clinical.kind,role:'Medical director or quality lead',
   reason:join([clinical.measure,clinical.value,clinical.period,clinical.cohort]),
   ask:'How do you define eligible cases for this measure? Do you track children separately?',
   request:clinical.missing.length?'Aggregate report with '+clinical.missing.join(', '):'Latest aggregate report for the same cohort'};
 }else if(award){
  lead={title:'Follow up on the fire grant',role:'Grant administrator',
   reason:join([award.title,award.id,award.date,award.recipient]),
   ask:'What did the award cover, and which department received the items or services?',
   request:'Approved scope and final spending report'};
 }else if(rescue&&!s?.noMedicalReported){
  lead={title:'Identify the response partner',role:'Operations lead',
   reason:units(rescue.count)+' NFIRS rescue and EMS reports in '+rescue.period+'. Participation varies.',
   ask:'Which of those responses involved medical care, and who handled patient transport?',
   request:'Current response agreement and separate EMS incident totals'};
 }
 const review=input?retainedAccountReview(ref,b,input):undefined;
 const existing=!!lead;
 const selected=lead??review?.lead;
 if(!selected)return undefined;
 const physician=e?.medicalOversight?.[0];
 const oversight=physician?{name:physician.person.name,role:physician.role,date:physician.observedOn,url:physician.source.url}:undefined;
 return {...selected,existing,review,contact:directoryEntry(ref,b,keys),oversight,billing,documents,award,rescue,clinical,
  issue:tier?.issue,reports:tier?s?.observations??[]:[],assetSource:asset?.source};
}
export type ProviderCallPlan=NonNullable<ReturnType<typeof providerCallPrep>>;
