import type {ProviderServiceClassification as Service} from './providerServiceClassification';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';

// Dated, source-specific clues. No item in this structure can become a service
// observation, operator link, score input, clinical designation or joined pair.
export const ambulanceCodes:Record<string,string>={
 '341600000X':'Ambulance','3416A0800X':'Air ambulance','3416L0300X':'Land ambulance','3416S0300X':'Water ambulance',
};
export type ServiceTrace={
 route:string;
 neris:{id:string;date:string;fire:string[];staff:{ft?:number;pt?:number;volunteer?:number}}[];
 registry:{npi:string;edition:string;codes:string[];deactivated?:string;reactivated?:string}[];
 billing:{npi:string;year:number;codes:string[];lines?:{code:string;place:string;units:number}[]}[];
 rescue?:{fdid:string;year:number;count:number;total:number};
 roster:{key:string;source:string;edition:string;description:string}[];
};
// One starting question per unreported profile. This ordering selects a conversation,
// never an operating classification. Preserve every contributing record below it.
export const followUpLabels={
 mixedTier:'2024 billing · ALS and BLS',
 alsTier:'2024 billing · ALS without BLS',
 blsTier:'2024 billing · BLS without ALS',
 otherTier:'2024 billing · air or specialty care without a reported billing tier',
 staffLead:'EMS-only personnel to check',
 rosterLead:'Agency roster to check',
 responseLead:'Rescue or EMS responses to check',
 registrationLead:'Ambulance registration to check',
};
export type FollowUp=keyof typeof followUpLabels;
export const followUpKeys=Object.keys(followUpLabels) as FollowUp[];
export const reviewLabels={
 matched:'Multiple sources to check',single:'Other records to check',identity:'No EMS clues in this comparison',
 fireResponse:'Reported firefighting capability',emsStaff:'Reported EMS-only personnel',
 als:'ALS billing without a clinical level',bls:'BLS billing without a clinical level',
 transport:'Transport billing without a transport role',scope:'Reported nonmedical scope with other activity',
 pending:'Any EMS clue without a service designation',
 ...followUpLabels,
};
export type ReviewCount=Record<keyof typeof reviewLabels,number>;
export const reviewKeys=Object.keys(reviewLabels) as (keyof ReviewCount)[];
export const emptyReview=():ReviewCount=>Object.fromEntries(reviewKeys.map(key=>[key,0])) as ReviewCount;
const tiers={als:['A0426','A0427','A0433'],bls:['A0428','A0429']};

export function serviceReview(s:Service,trace:ServiceTrace){
 const registry=trace.registry.filter(x=>!x.deactivated);
 const billed=trace.billing.length>0;
 const sameNpi=registry.some(x=>trace.billing.some(b=>b.npi===x.npi));
 const emsStaff=trace.neris.some(row=>Object.keys(row.staff).length>0);
 const fireResponse=trace.neris.some(row=>row.fire.length>0);
 const rescue=!!trace.rescue;
 const multiple=sameNpi||(rescue&&(registry.length>0||billed||emsStaff))||(emsStaff&&(registry.length>0||billed));
 const reason=emsStaff||rescue||billed||trace.registry.length>0||trace.roster.length>0;
 const missing=!s.observations.length;
 const tier=(codes:string[])=>trace.billing.some(b=>b.codes.some(c=>codes.includes(c)));
 const pending=missing&&reason;
 const als=!s.clinical.length&&tier(tiers.als),bls=!s.clinical.length&&tier(tiers.bls);
 const lead:FollowUp|undefined=!pending?undefined:billed?
  (als&&bls?'mixedTier':als?'alsTier':bls?'blsTier':'otherTier'):
  emsStaff?'staffLead':trace.roster.length?'rosterLead':rescue?'responseLead':'registrationLead';
 return {pending,mixedTier:lead==='mixedTier',alsTier:lead==='alsTier',blsTier:lead==='blsTier',
  otherTier:lead==='otherTier',staffLead:lead==='staffLead',rosterLead:lead==='rosterLead',
  responseLead:lead==='responseLead',registrationLead:lead==='registrationLead',
  fireResponse,emsStaff,matched:missing&&multiple,single:missing&&!multiple&&reason,identity:missing&&!reason,
  als,bls,
  transport:!s.transport.length&&billed,scope:s.noMedicalReported&&(rescue||billed||emsStaff)};
}

export function firstFollowUp(flags:ReturnType<typeof serviceReview>){
 return followUpKeys.find(key=>flags[key]);
}

const questions:Record<FollowUp,string>={
 mixedTier:'Which crews delivered the ALS and BLS services billed in 2024? Do the same operators cover both levels today?',
 alsTier:'Who supplied the ALS crew behind the 2024 claims? Which units provide that care today?',
 blsTier:'Who provided the BLS service billed in 2024? Is there a separate ALS intercept partner?',
 otherTier:'Which operator and crew handled these air or specialty transports? Which service agreement covers them today?',
 staffLead:'Which units do the reported EMS-only personnel staff, and who handles any transport?',
 rosterLead:'What role does this roster entry represent? Which organization holds the current operating authorization?',
 responseLead:'Of the rescue and EMS responses, which involved medical care? Who staffed the ambulance?',
 registrationLead:'Does the registered organization operate ambulances, bill for another agency or perform both roles?',
};
const planning:Record<FollowUp,string>={
 mixedTier:'Compare monitor and AED assignments by crew. Check whether the teams share equipment or purchasing authority.',
 alsTier:'Ask which monitors crews use for 12-lead acquisition and who manages the replacement schedule.',
 blsTier:'Ask where AEDs are carried and how crews transfer rhythm data to the responding ALS team.',
 otherTier:'Check transport equipment requirements and who approves monitor and ventilator configurations.',
 staffLead:'Check which crew carries the AED or monitor and who manages training and maintenance.',
 rosterLead:'Identify the roster owner and receiving station before discussing equipment or procurement.',
 responseLead:'Ask what equipment travels with the first response unit and what arrives with the ambulance.',
 registrationLead:'Identify the clinical operator and purchasing contact before discussing equipment.',
};
export function serviceReviewNote(s:Service,t:ServiceTrace){
 const f=serviceReview(s,t);
 const label=s.conflictingMedicalScope?'Conflicting reports':s.noMedicalReported?'Nonmedical scope reported':
  s.observations.length?'Source reported':f.matched?'Corroborating records':f.single?'EMS follow-up':f.fireResponse?'Firefighting reported, EMS scope unknown':'Organization only';
 const basis:string[]=[];
 for(const row of t.neris){
  const detail=[...row.fire.map(x=>x.toLowerCase()),...Object.entries(row.staff).map(([key,n])=>n+' EMS-only '+(key==='ft'?'full-time':key==='pt'?'part-time':'volunteer'))];
  basis.push('NERIS '+row.date+' · '+row.id+' · '+detail.join(', '));
 }
 if(t.rescue)basis.push('NFIRS 2024 · FDID '+t.rescue.fdid+' · '+t.rescue.count.toLocaleString('en-US')+' rescue/EMS incidents of '+t.rescue.total.toLocaleString('en-US')+' primary incidents');
 for(const x of t.registry)basis.push('NPPES '+x.edition+' · NPI '+x.npi+' · '+x.codes.map(code=>ambulanceCodes[code]+' ('+code+')').join(', ')+(x.deactivated?' · Deactivation reported '+x.deactivated:'')+(x.reactivated?' · Reactivation reported '+x.reactivated:''));
 for(const x of t.billing)basis.push('Medicare '+x.year+' · Billing NPI '+x.npi+' · '+x.codes.map(code=>code+(tiers.als.includes(code)?' ALS':tiers.bls.includes(code)?' BLS':'')).join(', ')+
  (x.lines?.length?' · Published service units by code and place of service: '+x.lines.map(r=>r.code+' ('+r.place+') '+r.units).join(', '):''));
 for(const x of t.roster)basis.push(x.source+' · '+x.edition+' · '+x.key+' · '+x.description);
 const lead=firstFollowUp(f);
 const followUp=lead?{key:lead,title:followUpLabels[lead],question:questions[lead],planning:planning[lead]}:undefined;
 return {label,basis,flags:f,followUp};
}
export function traceSearchTerms(trace?:ServiceTrace){
 return trace?[
  ...trace.billing.flatMap(r=>[r.npi,...r.codes]),...trace.registry.flatMap(r=>[r.npi,...r.codes]),
  ...trace.roster.map(r=>r.key),...trace.neris.map(r=>r.id),...(trace.rescue?[trace.rescue.fdid]:[]),
 ]:[];
}
export function checkTrace(t:ServiceTrace,ref:ProviderProfileRef){
 const validNpi=(s:string)=>typeof s==='string'&&/^\d{10}$/.test(s);
 const validCodes=(codes:string[],allowed:(c:string)=>boolean)=>Array.isArray(codes)&&codes.length>0&&codes.every(allowed)&&new Set(codes).size===codes.length;
 if(t?.route!==[ref.state,ref.source,ref.id].join('/')||
  !Array.isArray(t.neris)||!t.neris.every(x=>/^FD[0-9]{8}$/.test(x.id)&&typeof x.date==='string'&&
   Array.isArray(x.fire)&&x.fire.every(v=>typeof v==='string'&&/^[A-Z ]+ FIREFIGHTING$/.test(v))&&
   !!x.staff&&Object.entries(x.staff).every(([k,v])=>['ft','pt','volunteer'].includes(k)&&Number.isSafeInteger(v)&&Number(v)>0)&&
   (x.fire.length||Object.keys(x.staff).length))||
  !Array.isArray(t.registry)||!t.registry.every(x=>validNpi(x.npi)&&typeof x.edition==='string'&&validCodes(x.codes,c=>Object.hasOwn(ambulanceCodes,c))&&(!x.deactivated||typeof x.deactivated==='string')&&(!x.reactivated||typeof x.reactivated==='string'))||
  !Array.isArray(t.billing)||!t.billing.every(x=>validNpi(x.npi)&&x.year===2024&&validCodes(x.codes,c=>/^A04(2[6789]|3[0134])$/.test(c))&&
    (x.lines===undefined||(Array.isArray(x.lines)&&x.lines.every(l=>x.codes.includes(l.code)&&['F','O'].includes(l.place)&&Number.isFinite(l.units)&&l.units>0)&&
     x.codes.every(code=>x.lines!.some(l=>l.code===code))&&new Set(x.lines.map(l=>l.code+'/'+l.place)).size===x.lines.length)))||
  !Array.isArray(t.roster)||!t.roster.every(x=>[x.key,x.source,x.edition,x.description].every(v=>typeof v==='string'&&v.length>0))||
  (t.rescue&&(t.rescue.year!==2024||ref.source!=='registry'||ref.id!=='usfa:'+ref.state+':'+t.rescue.fdid||
   !Number.isSafeInteger(t.rescue.count)||!Number.isSafeInteger(t.rescue.total)||t.rescue.count<=0||t.rescue.count>t.rescue.total)))
  throw Error('Invalid service review evidence for '+ref.state+'/'+ref.id);
 return t;
}
