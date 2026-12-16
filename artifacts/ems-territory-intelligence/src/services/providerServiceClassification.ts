import type { ProviderEvidence } from '../data/providerProfileEvidence';
import type { PublicProviderProfile } from './publicProviderProfile';
import type {CredentialRow} from './officialEligibilityEvidence';

/** Separate source-reported clinical and transport dimensions. Never infer
 * operating authority, inventory, or an absence from missing information. */
export const CLINICAL_SERVICE_LEVELS=['EMR','EMT','BLS','AEMT','ALS','ALS Advanced','Paramedic','Critical care'] as const;
export const TRANSPORT_SERVICE_LEVELS=['Transport','Nontransport','Air transport'] as const;
type Clinical=typeof CLINICAL_SERVICE_LEVELS[number];
type Transport=typeof TRANSPORT_SERVICE_LEVELS[number];
type Meaning={clinical?:Clinical[];transport?:Transport[];communityParamedicine?:boolean;noMedical?:boolean};
export type ServiceClassificationObservation=Meaning&{
  original:string;source:string;url:string;date:string|null;basis:'state-roster'|'neris-reported'|'mo-credential-directory';
  credentialId?:string;issued?:string;expires?:string;credentialStatus?:string;credentialScope?:'ground'|'emra';
};
export type ProviderServiceClassification={
  clinical:Clinical[];transport:Transport[];communityParamedicine:boolean;
  noMedicalReported:boolean;conflictingMedicalScope:boolean;observations:ServiceClassificationObservation[];
};
const florida:Record<string,Meaning>={
 'ALS/T':{clinical:['ALS'],transport:['Transport']},'ALS/N':{clinical:['ALS'],transport:['Nontransport']},
 'BLS/T':{clinical:['BLS'],transport:['Transport']},'BLS/N':{clinical:['BLS'],transport:['Nontransport']},
 'AIR/I':{transport:['Transport','Air transport']},'AIR/IR':{transport:['Transport','Air transport']},
 'AIR/IP':{transport:['Transport','Air transport']},'AIR/P':{transport:['Transport','Air transport']},
};
const massachusetts:Record<string,Meaning>={
 'ALS - PARAMEDIC':{clinical:['ALS','Paramedic']},'ALS - ADVANCED':{clinical:['ALS','ALS Advanced']},
 'BLS':{clinical:['BLS']},'CRITICAL CARE':{clinical:['Critical care']},
};
const ohio:Record<string,Meaning>={EMR:{clinical:['EMR']},EMT:{clinical:['EMT']},AEMT:{clinical:['AEMT']},PARAMEDIC:{clinical:['Paramedic']}};
const neris:Record<string,Meaning>={
 'ALS TRANSPORT':{clinical:['ALS'],transport:['Transport']},'ALS NO TRANSPORT':{clinical:['ALS'],transport:['Nontransport']},
 'BLS TRANSPORT':{clinical:['BLS'],transport:['Transport']},'BLS NO TRANSPORT':{clinical:['BLS'],transport:['Nontransport']},
 'AERO TRANSPORT':{transport:['Transport','Air transport']},'COMMUNITY MED':{communityParamedicine:true},
 'NO MEDICAL':{noMedical:true},
};
const norm=(s:string)=>s.trim().toUpperCase().replace(/\s+/g,' ');
export function classifyProviderServices(records:readonly PublicProviderProfile[],evidence?:ProviderEvidence):ProviderServiceClassification{
 const observations:ServiceClassificationObservation[]=[];
 for(const record of records){
  const identity=record.identity,original=identity?.serviceLevel?.trim();
  if(identity?.sourceName!=='State EMS'||!original)continue;
  const table=record.stateCode==='FL'?florida:record.stateCode==='MA'?massachusetts:record.stateCode==='OH'?ohio:undefined;
  const meaning=table?.[norm(original)];
  if(!meaning)continue;
  observations.push({...meaning,original,source:record.source.name,url:record.source.url,date:record.source.date??null,basis:'state-roster',
    credentialId:identity.identifier,...(identity.licenseIssuedAt?{issued:identity.licenseIssuedAt}:{}),
    ...(identity.licenseExpiresAt?{expires:identity.licenseExpiresAt}:{}),...(identity.licenseStatus?{credentialStatus:identity.licenseStatus}:{})});
 }
 for(const record of evidence?.serviceCapabilities??[]){
  if(record.label!=='NERIS reported EMS capabilities')continue;
  for(const token of record.value.split(',')){
   const original=token.trim(),meaning=neris[norm(original)];
   if(!meaning)continue;
   observations.push({...meaning,original,source:record.source.label,url:record.source.url,date:record.source.date,basis:'neris-reported'});
  }
 }
 return summarizeServiceObservations(observations);
}

function summarizeServiceObservations(observations:readonly ServiceClassificationObservation[]):ProviderServiceClassification{
 const unique=[...new Map(observations.map(o=>[JSON.stringify(o),o])).values()];
 const clinical=CLINICAL_SERVICE_LEVELS.filter(v=>unique.some(o=>o.clinical?.includes(v)));
 const transport=TRANSPORT_SERVICE_LEVELS.filter(v=>unique.some(o=>o.transport?.includes(v)));
 const communityParamedicine=unique.some(o=>o.communityParamedicine);
 const noMedicalReported=unique.some(o=>o.noMedical);
 return {clinical,transport,communityParamedicine,noMedicalReported,conflictingMedicalScope:noMedicalReported&&(clinical.length>0||transport.length>0||communityParamedicine),observations:unique};
}

/** A published summary must agree with the original designation rows. A
 * missing/corrupt classification cannot become a reported unknown or pair. */
export function validateProviderServiceClassification(value:unknown):ProviderServiceClassification{
 const s=value as ProviderServiceClassification;
 if(!s||!Array.isArray(s.observations)||s.observations.some(o=>!o||typeof o.original!=='string'||!o.original.trim()||
    typeof o.source!=='string'||!o.source.trim()||typeof o.url!=='string'||(o.date!==null&&typeof o.date!=='string')||
    !['state-roster','neris-reported','mo-credential-directory'].includes(o.basis)||
    (o.clinical!==undefined&&(!Array.isArray(o.clinical)||o.clinical.some(v=>!CLINICAL_SERVICE_LEVELS.includes(v))))||
    (o.transport!==undefined&&(!Array.isArray(o.transport)||o.transport.some(v=>!TRANSPORT_SERVICE_LEVELS.includes(v))))||
    (o.communityParamedicine!==undefined&&typeof o.communityParamedicine!=='boolean')||
    (o.noMedical!==undefined&&typeof o.noMedical!=='boolean')))throw Error('Unexpected service classification observation');
 const expected=summarizeServiceObservations(s.observations);
 if(JSON.stringify(s.clinical)!==JSON.stringify(expected.clinical)||JSON.stringify(s.transport)!==JSON.stringify(expected.transport)||
    s.communityParamedicine!==expected.communityParamedicine||s.noMedicalReported!==expected.noMedicalReported||
    s.conflictingMedicalScope!==expected.conflictingMedicalScope||s.observations.length!==expected.observations.length)throw Error('Unexpected service classification summary');
 return s;
}

/** Reuse only already linked Missouri credential rows, never search candidates.
 * Ground Ambulance supplies a reported transport designation, not active authority.
 * EMRA supplies the original credential classification without inferring clinical
 * level or transport/nontransport status. Air-base and non-MO records remain held. */
export function mergeReportedCredentialServices(base:ProviderServiceClassification,credentials:readonly CredentialRow[],observedOn:string):ProviderServiceClassification{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(observedOn)||!Number.isFinite(Date.parse(observedOn))||new Date(observedOn).toISOString().slice(0,10)!==observedOn)return base;
 const added:ServiceClassificationObservation[]=[];
 for(const row of credentials){
  if(row.reportedState!=='MO'||typeof row.credential!=='string'||!row.credential.trim())continue;
  const ground=row.scope==='ground'&&row.classification==='Ground Ambulance'&&/^https:\/\/data\.mo\.gov\/resource\/e7p8-a69d\.json(?:\?|$)/.test(row.sourceUrl);
  const emra=row.scope==='emra'&&row.classification==='EMRA'&&/^https:\/\/data\.mo\.gov\/resource\/48x6-nbth\.json(?:\?|$)/.test(row.sourceUrl);
  if(!ground&&!emra)continue;
  added.push({...(ground?{transport:['Transport']}:{}),original:row.classification,source:'Missouri Bureau of EMS directory',url:row.sourceUrl,date:observedOn,basis:'mo-credential-directory',credentialId:row.credential,credentialScope:ground?'ground':'emra'});
 }
 return added.length?summarizeServiceObservations([...base.observations,...added]):base;
}

/** Combined positive selections require a single observation establishing the
 * pairing; ALS nontransport plus BLS transport cannot become ALS transport. */
export function matchesProviderService(service:ProviderServiceClassification|undefined,clinical='all',transport='all'){
 if(!service)return clinical==='all'&&transport==='all';
 const clinicalMatch=clinical==='all'||(clinical==='unknown'?!service?.clinical.length:service?.clinical.some(x=>x===clinical));
 const transportMatch=transport==='all'||(transport==='unknown'?!service?.transport.length:service?.transport.some(x=>x===transport));
 if(!clinicalMatch||!transportMatch)return false;
 if(!['all','unknown'].includes(clinical)&&!['all','unknown'].includes(transport)){
  return Boolean(service?.observations.some(o=>o.clinical?.some(x=>x===clinical)&&o.transport?.some(x=>x===transport)));
 }
 return true;
}
