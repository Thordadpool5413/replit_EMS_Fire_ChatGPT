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
 registry:{npi:string;edition:string;codes:string[];deactivated?:string}[];
 billing:{npi:string;year:number;codes:string[]}[];
 rescue?:{fdid:string;year:number;count:number;total:number};
 roster:{key:string;source:string;edition:string;description:string}[];
};
export const reviewLabels={
 matched:'Multiple sources to check',single:'Other records to check',identity:'No EMS clues in this comparison',
 fireResponse:'Reported firefighting capability',emsStaff:'Reported EMS-only personnel',
 als:'ALS billing without a clinical level',bls:'BLS billing without a clinical level',
 transport:'Transport billing without a transport role',scope:'Reported nonmedical scope with other activity',
};
export type ReviewCount=Record<keyof typeof reviewLabels,number>;
export const reviewKeys=Object.keys(reviewLabels) as (keyof ReviewCount)[];
export const emptyReview=():ReviewCount=>({matched:0,single:0,identity:0,fireResponse:0,emsStaff:0,als:0,bls:0,transport:0,scope:0});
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
 return {fireResponse,emsStaff,matched:missing&&multiple,single:missing&&!multiple&&reason,identity:missing&&!reason,
  als:!s.clinical.length&&tier(tiers.als),bls:!s.clinical.length&&tier(tiers.bls),
  transport:!s.transport.length&&billed,scope:s.noMedicalReported&&(rescue||billed||emsStaff)};
}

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
 for(const x of t.registry)basis.push('NPPES '+x.edition+' · NPI '+x.npi+' · '+x.codes.map(code=>ambulanceCodes[code]+' ('+code+')').join(', ')+(x.deactivated?' · Deactivation reported '+x.deactivated:''));
 for(const x of t.billing)basis.push('Medicare '+x.year+' · Billing NPI '+x.npi+' · '+x.codes.map(code=>code+(tiers.als.includes(code)?' ALS':tiers.bls.includes(code)?' BLS':'')).join(', '));
 for(const x of t.roster)basis.push(x.source+' · '+x.edition+' · '+x.key+' · '+x.description);
 return {label,basis,flags:f};
}
export function checkTrace(t:ServiceTrace,ref:ProviderProfileRef){
 const validNpi=(s:string)=>typeof s==='string'&&/^\d{10}$/.test(s);
 const validCodes=(codes:string[],allowed:(c:string)=>boolean)=>Array.isArray(codes)&&codes.length>0&&codes.every(allowed)&&new Set(codes).size===codes.length;
 if(t?.route!==[ref.state,ref.source,ref.id].join('/')||
  !Array.isArray(t.neris)||!t.neris.every(x=>/^FD[0-9]{8}$/.test(x.id)&&typeof x.date==='string'&&
   Array.isArray(x.fire)&&x.fire.every(v=>typeof v==='string'&&/^[A-Z ]+ FIREFIGHTING$/.test(v))&&
   !!x.staff&&Object.entries(x.staff).every(([k,v])=>['ft','pt','volunteer'].includes(k)&&Number.isSafeInteger(v)&&Number(v)>0)&&
   (x.fire.length||Object.keys(x.staff).length))||
  !Array.isArray(t.registry)||!t.registry.every(x=>validNpi(x.npi)&&typeof x.edition==='string'&&validCodes(x.codes,c=>Object.hasOwn(ambulanceCodes,c))&&(!x.deactivated||typeof x.deactivated==='string'))||
  !Array.isArray(t.billing)||!t.billing.every(x=>validNpi(x.npi)&&x.year===2024&&validCodes(x.codes,c=>/^A04(2[6789]|3[0134])$/.test(c)))||
  !Array.isArray(t.roster)||!t.roster.every(x=>[x.key,x.source,x.edition,x.description].every(v=>typeof v==='string'&&v.length>0))||
  (t.rescue&&(t.rescue.year!==2024||ref.source!=='registry'||ref.id!=='usfa:'+ref.state+':'+t.rescue.fdid||
   !Number.isSafeInteger(t.rescue.count)||!Number.isSafeInteger(t.rescue.total)||t.rescue.count<=0||t.rescue.count>t.rescue.total)))
  throw Error('Invalid service review evidence for '+ref.state+'/'+ref.id);
 return t;
}
