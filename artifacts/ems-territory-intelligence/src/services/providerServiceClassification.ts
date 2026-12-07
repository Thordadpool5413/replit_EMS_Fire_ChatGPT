import type { ProviderEvidence } from '../data/providerProfileEvidence';
import type { PublicProviderProfile } from './publicProviderProfile';

/** Separate source-reported clinical and transport dimensions. Never infer
 * operating authority, inventory, or an absence from missing information. */
export const CLINICAL_SERVICE_LEVELS=['EMR','EMT','BLS','AEMT','ALS','ALS Advanced','Paramedic','Critical care'] as const;
export const TRANSPORT_SERVICE_LEVELS=['Transport','Nontransport','Air transport'] as const;
type Clinical=typeof CLINICAL_SERVICE_LEVELS[number];
type Transport=typeof TRANSPORT_SERVICE_LEVELS[number];
type Meaning={clinical?:Clinical[];transport?:Transport[];communityParamedicine?:boolean;noMedical?:boolean};
export type ServiceClassificationObservation=Meaning&{
  original:string;source:string;url:string;date:string|null;basis:'state-roster'|'neris-reported';
  credentialId?:string;issued?:string;expires?:string;credentialStatus?:string;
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
 const unique=[...new Map(observations.map(o=>[JSON.stringify(o),o])).values()];
 const clinical=CLINICAL_SERVICE_LEVELS.filter(v=>unique.some(o=>o.clinical?.includes(v)));
 const transport=TRANSPORT_SERVICE_LEVELS.filter(v=>unique.some(o=>o.transport?.includes(v)));
 const communityParamedicine=unique.some(o=>o.communityParamedicine);
 const noMedicalReported=unique.some(o=>o.noMedical);
 return {clinical,transport,communityParamedicine,noMedicalReported,conflictingMedicalScope:noMedicalReported&&(clinical.length>0||transport.length>0||communityParamedicine),observations:unique};
}

/** Combined positive selections require a single observation establishing the
 * pairing; ALS nontransport plus BLS transport cannot become ALS transport. */
export function matchesProviderService(service:ProviderServiceClassification|undefined,clinical='all',transport='all'){
 const clinicalMatch=clinical==='all'||(clinical==='unknown'?!service?.clinical.length:service?.clinical.some(x=>x===clinical));
 const transportMatch=transport==='all'||(transport==='unknown'?!service?.transport.length:service?.transport.some(x=>x===transport));
 if(!clinicalMatch||!transportMatch)return false;
 if(!['all','unknown'].includes(clinical)&&!['all','unknown'].includes(transport)){
  return Boolean(service?.observations.some(o=>o.clinical?.some(x=>x===clinical)&&o.transport?.some(x=>x===transport)));
 }
 return true;
}
