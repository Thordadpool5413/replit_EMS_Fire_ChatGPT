import type { ProviderEvidence } from '../data/providerProfileEvidence';
import type { PublicProviderProfile } from './publicProviderProfile';
import type {CredentialRow} from './officialEligibilityEvidence';
import kentuckyRoster from '../data/kentuckyEmsLicenses.json';
import stateNativeRosters from '../data/stateNativeEmsRosters.json';

/** Separate source-reported clinical and transport dimensions. Never infer
 * operating authority, inventory, or an absence from missing information. */
export const CLINICAL_SERVICE_LEVELS=['EMR','EMT','BLS','AEMT','ALS','ALS Advanced','Paramedic','Critical care'] as const;
export const TRANSPORT_SERVICE_LEVELS=['Transport','Nontransport','Air transport'] as const;
type Clinical=typeof CLINICAL_SERVICE_LEVELS[number];
type Transport=typeof TRANSPORT_SERVICE_LEVELS[number];
type Meaning={clinical?:Clinical[];transport?:Transport[];communityParamedicine?:boolean;noMedical?:boolean};
export type ServiceClassificationObservation=Meaning&{
  original:string;source:string;url:string;date:string|null;basis:'state-roster'|'neris-reported'|'mo-credential-directory'|'tx-first-responder-registration'|'oh-roster-clinical-scope'|'ma-ambulance-license-scope'|'ky-native-license'|'mt-dphhs-license'|'wa-gaso-schedule'|'or-gaso-schedule'|'me-ems-license'|'ct-dph-psa'|'nd-hhs-license'|'vt-doh-license'|'in-dhs-provider';
  credentialId?:string;issued?:string;expires?:string;credentialStatus?:string;credentialScope?:'ground'|'emra'|'first-responder';scopeSourceUrl?:string;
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
// A Texas FRO registration establishes the nontransport scope of that
// registration, not an exclusive agency service model, present authority or
// an ALS/BLS level. The official rule is linked by DSHS; its own report
// explicitly describes the nontransport scope (25 TAC 157.14(a)(3)).
const TX_FRO_ROSTER='https://www.dshs.texas.gov/sites/default/files/CP-EMSTraumaSystems/compliance/docs/emsfirstresponderroster.xlsx';
const TX_FRO_SCOPE='https://www.dshs.texas.gov/sites/default/files/legislative/2021-Reports/EMS-Complaints-and-Investigations-Report-FY2021.pdf#page=18';
const validDay=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
function texasFirstResponderRegistration(record:PublicProviderProfile):ServiceClassificationObservation|undefined{
 if(record.stateCode!=='TX'||record.source.name!=='Texas DSHS source roster'||record.source.url!==TX_FRO_ROSTER)return;
 const credential=/^TX-DSHS:registration:(\d{6,7})$/.exec(record.registryKey??'')?.[1];
 if(!credential||record.identifier!=='First responder registration '+credential)return;
 const fields=new Map<string,string>();
 for(const f of record.registryFields??[]){if(fields.has(f.label))return;fields.set(f.label,f.value);}
 const date=record.source.date?.replace(/^Retrieved /,''),issued=fields.get('Issued'),expires=fields.get('Expires');
 if(fields.get('License type')!=='First Responder Organization'||fields.get('License rank')!=='First Responder'||
    fields.get('Roster status')!=='Current'||fields.has('Secondary status')||fields.has('Date review')||
    !validDay(date)||!validDay(issued)||!validDay(expires)||issued>date||expires<date)return;
 return {transport:['Nontransport'],original:'First Responder Organization',source:record.source.name,url:TX_FRO_ROSTER,date,
   basis:'tx-first-responder-registration',credentialId:credential,credentialScope:'first-responder',credentialStatus:'Current',issued,expires,scopeSourceUrl:TX_FRO_SCOPE};
}
function validTexasFirstResponderObservation(o:ServiceClassificationObservation){
 return o.original==='First Responder Organization'&&o.source==='Texas DSHS source roster'&&o.url===TX_FRO_ROSTER&&o.scopeSourceUrl===TX_FRO_SCOPE&&
  o.credentialScope==='first-responder'&&o.credentialStatus==='Current'&&typeof o.credentialId==='string'&&/^\d{6,7}$/.test(o.credentialId)&&
  validDay(o.date)&&validDay(o.issued)&&validDay(o.expires)&&o.issued<=o.date&&o.date<=o.expires&&
  o.clinical===undefined&&o.communityParamedicine===undefined&&o.noMedical===undefined&&JSON.stringify(o.transport)==='["Nontransport"]';
}

// Ohio's agency directory explicitly reports the EMS Service Level, rather
// than an individual certificate or a transport license. ORC 4766.01(A),(F)
// defines ALS at the paramedic treatment scope and BLS at the basic EMT
// treatment scope. Preserve the original level, and never infer transport,
// a lower tier, active authority or equipment from this normalization.
const OH_AGENCY_ROSTER='https://ems.ohio.gov/ems-trauma-data/data-center-resources/ohio-ems-agency-list';
const OH_AGENCY_SOURCE='Ohio Department of Public Safety Division of EMS';
const OH_SCOPE_DEFINITION='https://codes.ohio.gov/ohio-revised-code/section-4766.01';
function ohioReportedClinicalScope(record:PublicProviderProfile):ServiceClassificationObservation|undefined{
 const identity=record.identity,original=identity?.serviceLevel;
 if(record.stateCode!=='OH'||identity?.stateCode!=='OH'||identity.sourceName!=='State EMS'||identity.identifierKind!=='agency-code'||
   record.source.name!==OH_AGENCY_SOURCE||identity.sourceAuthority!==OH_AGENCY_SOURCE||
   record.source.url!==OH_AGENCY_ROSTER||identity.sourceUrl!==OH_AGENCY_ROSTER||
   !/^[0-9]{2}-[A-Z0-9]+$/.test(identity.identifier)||record.registryKey!=='STATE-EMS:OH:agency-code:'+identity.identifier||
   record.identifier!=='State agency code '+identity.identifier||
   !validDay(record.source.date)||record.source.date<'2023-04-06'||record.source.date!==identity.sourceDate)return;
 const clinical:Clinical[]|undefined=original==='Paramedic'?['Paramedic','ALS']:original==='EMT'?['EMT','BLS']:undefined;
 if(!clinical||!original)return;
 return {original,clinical,source:OH_AGENCY_SOURCE,url:OH_AGENCY_ROSTER,date:record.source.date,
  basis:'oh-roster-clinical-scope',credentialId:identity.identifier,scopeSourceUrl:OH_SCOPE_DEFINITION};
}
function validOhioReportedClinicalScope(o:ServiceClassificationObservation){
 return o.source===OH_AGENCY_SOURCE&&o.url===OH_AGENCY_ROSTER&&o.scopeSourceUrl===OH_SCOPE_DEFINITION&&
  typeof o.credentialId==='string'&&/^[0-9]{2}-[A-Z0-9]+$/.test(o.credentialId)&&validDay(o.date)&&o.date>='2023-04-06'&&
  ((o.original==='Paramedic'&&JSON.stringify(o.clinical)==='["Paramedic","ALS"]')||
   (o.original==='EMT'&&JSON.stringify(o.clinical)==='["EMT","BLS"]'))&&
  o.transport===undefined&&o.noMedical===undefined&&o.communityParamedicine===undefined&&
  o.issued===undefined&&o.expires===undefined&&o.credentialStatus===undefined&&o.credentialScope===undefined;
}

// The retained Massachusetts export is specifically Ambulance Service License,
// not the separately available Emergency First Responder license export.
// M.G.L. c.111C s.1 defines an ambulance as a response/transport vehicle;
// a reported ambulance license establishes the license's transport capability,
// not actual patient transport, ground/air mode or current operation. Require
// a consistent reported term at the original dated roster snapshot.
const MA_AMBULANCE_ROSTER='https://www.mass.gov/info-details/find-an-ambulance-service-in-massachusetts';
const MA_AMBULANCE_SOURCE='Massachusetts Department of Public Health, Office of Emergency Medical Services';
const MA_AMBULANCE_SCOPE='https://malegislature.gov/Laws/GeneralLaws/PartI/TitleXVI/Chapter111C/Section1';
function massachusettsAmbulanceScope(record:PublicProviderProfile):ServiceClassificationObservation|undefined{
 const identity=record.identity,original=identity?.serviceLevel;
 if(record.stateCode!=='MA'||identity?.stateCode!=='MA'||identity.sourceName!=='State EMS'||identity.identifierKind!=='license'||
    identity.headquartersState!=='MA'||identity.sourceAuthority!==MA_AMBULANCE_SOURCE||record.source.name!==MA_AMBULANCE_SOURCE||
    identity.sourceUrl!==MA_AMBULANCE_ROSTER||record.source.url!==MA_AMBULANCE_ROSTER||
    !/^AMB-\d{4}$/.test(identity.identifier)||record.registryKey!=='STATE-EMS:MA:license:'+identity.identifier||
    record.identifier!=='State EMS license '+identity.identifier||identity.licenseStatus!=='Current'||
    !validDay(record.source.date)||record.source.date!==identity.sourceDate||
    !validDay(identity.licenseIssuedAt)||!validDay(identity.licenseExpiresAt)||
    identity.licenseIssuedAt>record.source.date||identity.licenseExpiresAt<record.source.date||!original)return;
 const meaning=massachusetts[norm(original)];if(!meaning?.clinical)return;
 return {original,clinical:meaning.clinical,transport:['Transport'],source:MA_AMBULANCE_SOURCE,url:MA_AMBULANCE_ROSTER,date:record.source.date,
   basis:'ma-ambulance-license-scope',credentialId:identity.identifier,credentialStatus:identity.licenseStatus,
   issued:identity.licenseIssuedAt,expires:identity.licenseExpiresAt,scopeSourceUrl:MA_AMBULANCE_SCOPE};
}
function validMassachusettsAmbulanceScope(o:ServiceClassificationObservation){
 const expected=massachusetts[norm(o.original)]?.clinical;
 return Boolean(expected)&&o.source===MA_AMBULANCE_SOURCE&&o.url===MA_AMBULANCE_ROSTER&&o.scopeSourceUrl===MA_AMBULANCE_SCOPE&&
   typeof o.credentialId==='string'&&/^AMB-\d{4}$/.test(o.credentialId)&&o.credentialStatus==='Current'&&
   validDay(o.date)&&validDay(o.issued)&&validDay(o.expires)&&o.issued<=o.date&&o.date<=o.expires&&
   JSON.stringify(o.clinical)===JSON.stringify(expected)&&JSON.stringify(o.transport)==='["Transport"]'&&
   o.noMedical===undefined&&o.communityParamedicine===undefined&&o.credentialScope===undefined;
}

// Source-native Kentucky license records retain the permit and service type as
// separate original values. Only exact name/address crosswalks to accepted
// canonical source identities are admitted; no name-only matching in runtime.
const KY_LINKS=new Map(kentuckyRoster.exactNativeLinks.map(l=>[l.key,l.licenseId]));
const KY_ROWS=new Map(kentuckyRoster.rows.map(r=>[r[1],r]));
const KY_PERMITS:Record<string,Clinical[]>={
 'ALS/BLS 911 & Non-911 Response':['BLS','ALS'],
 'ALS/BLS 911 Scene Response Only':['BLS','ALS'],
 'BLS 911 & Non-911 Response':['BLS'],
};
const KY_PRIMARY:Record<string,Transport[]>={
 '911 Response (Scene) with Transport Capability':['Transport'],
 '911 Response (Scene) without Transport Capability':['Nontransport'],
};
function kentuckyLicenseObservation(id:string):ServiceClassificationObservation|undefined{
 const r=KY_ROWS.get(id);
 if(!r||r[11]!=='KY'||!/^\d+$/.test(id)||!KY_PERMITS[r[5]]||!KY_PRIMARY[r[6]])return;
 return {original:r[5]+' · '+r[6],clinical:KY_PERMITS[r[5]],transport:KY_PRIMARY[r[6]],
  source:kentuckyRoster.source.authority,url:kentuckyRoster.source.workbookUrl,date:kentuckyRoster.source.observedOn,
  basis:'ky-native-license',credentialId:id};
}
function kentuckyReportedLicense(record:PublicProviderProfile):ServiceClassificationObservation|undefined{
 if(record.stateCode!=='KY'||!record.registryKey||
   !(record.registryKey.startsWith('NPI:')&&record.source.name==='CMS NPPES'||
     record.registryKey.startsWith('FDID:KY:')&&record.source.name==='USFA Fire Department Registry'))return;
 const id=KY_LINKS.get(record.registryKey);return id?kentuckyLicenseObservation(id):undefined;
}
function validKentuckyLicenseObservation(o:ServiceClassificationObservation){
 const expected=o.credentialId&&kentuckyRoster.exactNativeLinks.some(l=>l.licenseId===o.credentialId)
  ?kentuckyLicenseObservation(o.credentialId):undefined;
 return Boolean(expected)&&Object.keys(o).length===Object.keys(expected!).length&&
  Object.entries(expected!).every(([k,v])=>JSON.stringify(o[k as keyof ServiceClassificationObservation])===JSON.stringify(v));
}

// Montana DPHHS active EMS agency licenses (exact unique name+city crosswalks).
const MT_LINKS=new Map(stateNativeRosters.states.MT.exactNativeLinks.map(l=>[l.key,l.licenseId]));
const MT_ROWS=new Map(stateNativeRosters.states.MT.rows.map(r=>[String(r[0]),r]));
const MT_LEVELS:Record<string,Clinical[]>={
 'Basic w/ALS Authorization':['BLS','ALS'],
 'Advanced Life Support':['ALS'],
 'Basic Life Support':['BLS'],
};
const MT_CLASSES:Record<string,Transport[]>={
 'Ground Ambulance Service':['Transport'],
 'Non-Transporting Unit':['Nontransport'],
 'Air Medical Service - Fixed Wing':['Transport','Air transport'],
 'Air Medical Service - Rotor Wing':['Transport','Air transport'],
};
function montanaDphhsObservation(id:string):ServiceClassificationObservation|undefined{
 const r=MT_ROWS.get(id);
 if(!r)return;
 const classification=String(r[2]),level=String(r[3]);
 if(!MT_LEVELS[level]||!MT_CLASSES[classification])return;
 return {
  original:level+' · '+classification,
  clinical:MT_LEVELS[level],
  transport:MT_CLASSES[classification],
  source:stateNativeRosters.states.MT.source.authority,
  url:stateNativeRosters.states.MT.source.directoryUrl,
  date:stateNativeRosters.states.MT.source.observedOn,
  basis:'mt-dphhs-license',
  credentialId:id,
 };
}
function montanaReportedLicense(record:PublicProviderProfile):ServiceClassificationObservation|undefined{
 if(record.stateCode!=='MT'||!record.registryKey)return;
 const id=MT_LINKS.get(record.registryKey);
 return id?montanaDphhsObservation(id):undefined;
}
function validMontanaDphhsObservation(o:ServiceClassificationObservation){
 const expected=o.credentialId&&stateNativeRosters.states.MT.exactNativeLinks.some(l=>l.licenseId===o.credentialId)
  ?montanaDphhsObservation(o.credentialId):undefined;
 return Boolean(expected)&&Object.keys(o).length===Object.keys(expected!).length&&
  Object.entries(expected!).every(([k,v])=>JSON.stringify(o[k as keyof ServiceClassificationObservation])===JSON.stringify(v));
}

// Washington & Oregon official Ground Ambulance Service Organization (GASO) rate
// schedules indexed by exact 10-digit NPI. Published HCPCS service codes establish
// reported ground ambulance service tiers only, never current inventory or authority.
type GasoRow={npi:string;credentialId:string;codes:readonly string[]};
const WA_GASO=new Map<string,GasoRow>(stateNativeRosters.states.WA.rows.map(r=>[String(r[0]),{npi:String(r[0]),credentialId:String(r[0]),codes:r[2] as string[]}]));
const OR_GASO=new Map<string,GasoRow>(stateNativeRosters.states.OR.rows.map(r=>[String(r[0]),{npi:String(r[0]),credentialId:String(r[1])||String(r[0]),codes:r[3] as string[]}]));
function gasoClinicalLevels(codes:readonly string[]):Clinical[]{
 const out:Clinical[]=[];
 if(codes.some(c=>c==='A0428'||c==='A0429'))out.push('BLS');
 if(codes.some(c=>c==='A0426'||c==='A0427'||c==='A0433'))out.push('ALS');
 if(codes.includes('A0434'))out.push('Critical care');
 return out;
}
function gasoScheduleObservation(state:'WA'|'OR',npi:string):ServiceClassificationObservation|undefined{
 const row=(state==='WA'?WA_GASO:OR_GASO).get(npi);
 if(!row||!row.codes.length)return;
 const clinical=gasoClinicalLevels(row.codes);
 if(!clinical.length)return;
 const src=stateNativeRosters.states[state].source;
 return {
  original:'Ground Ambulance ('+row.codes.join(', ')+')',
  clinical,
  transport:['Transport'],
  source:src.authority,
  url:src.directoryUrl,
  date:src.observedOn,
  basis:state==='WA'?'wa-gaso-schedule':'or-gaso-schedule',
  credentialId:row.credentialId,
 };
}
function gasoReportedSchedule(record:PublicProviderProfile):ServiceClassificationObservation|undefined{
 if((record.stateCode!=='WA'&&record.stateCode!=='OR')||!record.registryKey?.startsWith('NPI:')||record.source.name!=='CMS NPPES')return;
 return gasoScheduleObservation(record.stateCode,record.registryKey.slice(4));
}
function validGasoScheduleObservation(o:ServiceClassificationObservation){
 const state=o.basis==='wa-gaso-schedule'?'WA':'OR';
 const map=state==='WA'?WA_GASO:OR_GASO;
 const match=[...map.values()].find(r=>r.credentialId===o.credentialId);
 const expected=match?gasoScheduleObservation(state,match.npi):undefined;
 return Boolean(expected)&&Object.keys(o).length===Object.keys(expected!).length&&
  Object.entries(expected!).every(([k,v])=>JSON.stringify(o[k as keyof ServiceClassificationObservation])===JSON.stringify(v));
}

// Maine EMS Statewide Licensed Agencies (exact unique name+city crosswalks).
const ME_LINKS=new Map(stateNativeRosters.states.ME.exactNativeLinks.map(l=>[l.key,l.licenseId]));
const ME_ROWS=new Map(stateNativeRosters.states.ME.rows.map(r=>[String(r[0]),r]));
const ME_TYPES:Record<string,Transport[]>={
 'Ground Ambulance Service':['Transport'],
 'Non-Transporting Service':['Nontransport'],
 'Scene Response Air Ambulance Service':['Transport','Air transport'],
};
function maineClinicalLevels(licLvl:string,permLvl:string):Clinical[]{
 const out:Clinical[]=[];
 const add=(v:Clinical)=>{if(!out.includes(v))out.push(v);};
 for(const tok of [licLvl,permLvl]){
  if(tok==='Emergency Medical Responder')add('EMR');
  else if(tok==='Emergency Medical Technician'){add('EMT');add('BLS');}
  else if(tok==='Advanced EMT')add('AEMT');
  else if(tok==='Paramedic'){add('Paramedic');add('ALS');}
 }
 return CLINICAL_SERVICE_LEVELS.filter(v=>out.includes(v));
}
function maineEmsObservation(id:string):ServiceClassificationObservation|undefined{
 const r=ME_ROWS.get(id);
 if(!r)return;
 const stype=String(r[2]),licLvl=String(r[3]),permLvl=String(r[4]),cp=Boolean(r[5]);
 const transport=ME_TYPES[stype];
 if(!transport)return;
 const clinical=maineClinicalLevels(licLvl,permLvl);
 const levelLabel=permLvl&&permLvl!==licLvl?licLvl+' (Permit: '+permLvl+')':(licLvl||permLvl);
 return {
  original:(levelLabel?levelLabel+' · ':'')+stype,
  ...(clinical.length?{clinical}:{}),
  transport,
  ...(cp?{communityParamedicine:true}:{}),
  source:stateNativeRosters.states.ME.source.authority,
  url:stateNativeRosters.states.ME.source.directoryUrl,
  date:stateNativeRosters.states.ME.source.observedOn,
  basis:'me-ems-license',
  credentialId:id,
 };
}
function maineReportedLicense(record:PublicProviderProfile):ServiceClassificationObservation|undefined{
 if(record.stateCode!=='ME'||!record.registryKey)return;
 const id=ME_LINKS.get(record.registryKey);
 return id?maineEmsObservation(id):undefined;
}
function validMaineEmsObservation(o:ServiceClassificationObservation){
 const expected=o.credentialId&&stateNativeRosters.states.ME.exactNativeLinks.some(l=>l.licenseId===o.credentialId)
  ?maineEmsObservation(o.credentialId):undefined;
 return Boolean(expected)&&Object.keys(o).length===Object.keys(expected!).length&&
  Object.entries(expected!).every(([k,v])=>JSON.stringify(o[k as keyof ServiceClassificationObservation])===JSON.stringify(v));
}

// Connecticut DPH EMS Primary Service Areas (exact unique name+city crosswalks).
const CT_LINKS=new Map(stateNativeRosters.states.CT.exactNativeLinks.map(l=>[l.key,l.licenseId]));
const CT_ROWS=new Map(stateNativeRosters.states.CT.rows.map(r=>[String(r[0]),r]));
function ctClinicalLevels(levels:readonly string[]):Clinical[]{
 const out:Clinical[]=[];
 const add=(v:Clinical)=>{if(!out.includes(v))out.push(v);};
 for(const tok of levels){
  if(tok==='First Responder'||tok==='Supplemental First Responder')add('EMR');
  else if(tok==='Basic')add('BLS');
  else if(tok==='Intermediate')add('AEMT');
  else if(tok==='Paramedic'){add('Paramedic');add('ALS');}
 }
 return CLINICAL_SERVICE_LEVELS.filter(v=>out.includes(v));
}
function connecticutPsaObservation(id:string):ServiceClassificationObservation|undefined{
 const r=CT_ROWS.get(id);
 if(!r)return;
 const levels=r[2] as string[];
 const clinical=ctClinicalLevels(levels);
 if(!clinical.length)return;
 return {
  original:levels.join(', '),
  clinical,
  source:stateNativeRosters.states.CT.source.authority,
  url:stateNativeRosters.states.CT.source.directoryUrl,
  date:stateNativeRosters.states.CT.source.observedOn,
  basis:'ct-dph-psa',
  credentialId:id,
 };
}
function connecticutReportedPsa(record:PublicProviderProfile):ServiceClassificationObservation|undefined{
 if(record.stateCode!=='CT'||!record.registryKey)return;
 const id=CT_LINKS.get(record.registryKey);
 return id?connecticutPsaObservation(id):undefined;
}
function validConnecticutPsaObservation(o:ServiceClassificationObservation){
 const expected=o.credentialId&&stateNativeRosters.states.CT.exactNativeLinks.some(l=>l.licenseId===o.credentialId)
  ?connecticutPsaObservation(o.credentialId):undefined;
 return Boolean(expected)&&Object.keys(o).length===Object.keys(expected!).length&&
  Object.entries(expected!).every(([k,v])=>JSON.stringify(o[k as keyof ServiceClassificationObservation])===JSON.stringify(v));
}

// North Dakota HHS EMS Agency Licensure (exact unique name+city crosswalks).
const ND_LINKS=new Map(stateNativeRosters.states.ND.exactNativeLinks.map(l=>[l.key,l.licenseId]));
const ND_ROWS=new Map(stateNativeRosters.states.ND.rows.map(r=>[String(r[0]),r]));
const ND_LEVELS:Record<string,Meaning>={
 'Advanced Life Support Ground Ambulance':{clinical:['ALS'],transport:['Transport']},
 'Basic Life Support Ground Ambulance':{clinical:['BLS'],transport:['Transport']},
 'Substation (BLS)':{clinical:['BLS'],transport:['Transport']},
 'Critical Care Air Ambulance':{clinical:['Critical care'],transport:['Transport','Air transport']},
 'Industrial Ambulance Service':{transport:['Transport']},
 'Quick Response Unit':{transport:['Nontransport']},
 'Industrial Quick Response Unit':{transport:['Nontransport']},
};
function northDakotaLicenseObservation(id:string):ServiceClassificationObservation|undefined{
 const r=ND_ROWS.get(id);
 if(!r)return;
 const level=String(r[2]);
 const meaning=ND_LEVELS[level];
 if(!meaning)return;
 return {
  ...meaning,
  original:level,
  source:stateNativeRosters.states.ND.source.authority,
  url:stateNativeRosters.states.ND.source.directoryUrl,
  date:stateNativeRosters.states.ND.source.observedOn,
  basis:'nd-hhs-license',
  credentialId:id,
 };
}
function northDakotaReportedLicense(record:PublicProviderProfile):ServiceClassificationObservation|undefined{
 if(record.stateCode!=='ND'||!record.registryKey)return;
 const id=ND_LINKS.get(record.registryKey);
 return id?northDakotaLicenseObservation(id):undefined;
}
function validNorthDakotaLicenseObservation(o:ServiceClassificationObservation){
 const expected=o.credentialId&&stateNativeRosters.states.ND.exactNativeLinks.some(l=>l.licenseId===o.credentialId)
  ?northDakotaLicenseObservation(o.credentialId):undefined;
 return Boolean(expected)&&Object.keys(o).length===Object.keys(expected!).length&&
  Object.entries(expected!).every(([k,v])=>JSON.stringify(o[k as keyof ServiceClassificationObservation])===JSON.stringify(v));
}

// Vermont DOH EMS Agency Licensure (exact unique name+city crosswalks; transport scope only).
const VT_LINKS=new Map(stateNativeRosters.states.VT.exactNativeLinks.map(l=>[l.key,l.licenseId]));
const VT_ROWS=new Map(stateNativeRosters.states.VT.rows.map(r=>[String(r[0]),r]));
const VT_TYPES:Record<string,Transport[]>={
 'Ambulance':['Transport'],
 'Air Ambulance':['Transport','Air transport'],
 'First Responder':['Nontransport'],
};
function vermontLicenseObservation(id:string):ServiceClassificationObservation|undefined{
 const r=VT_ROWS.get(id);
 if(!r)return;
 const stype=String(r[2]);
 const transport=VT_TYPES[stype];
 if(!transport)return;
 return {
  original:stype,
  transport,
  source:stateNativeRosters.states.VT.source.authority,
  url:stateNativeRosters.states.VT.source.directoryUrl,
  date:stateNativeRosters.states.VT.source.observedOn,
  basis:'vt-doh-license',
  credentialId:id,
 };
}
function vermontReportedLicense(record:PublicProviderProfile):ServiceClassificationObservation|undefined{
 if(record.stateCode!=='VT'||!record.registryKey)return;
 const id=VT_LINKS.get(record.registryKey);
 return id?vermontLicenseObservation(id):undefined;
}
function validVermontLicenseObservation(o:ServiceClassificationObservation){
 const expected=o.credentialId&&stateNativeRosters.states.VT.exactNativeLinks.some(l=>l.licenseId===o.credentialId)
  ?vermontLicenseObservation(o.credentialId):undefined;
 return Boolean(expected)&&Object.keys(o).length===Object.keys(expected!).length&&
  Object.entries(expected!).every(([k,v])=>JSON.stringify(o[k as keyof ServiceClassificationObservation])===JSON.stringify(v));
}

// Indiana DHS Certified Ambulance Service Providers (exact unique name+city crosswalks; transport scope only).
const IN_LINKS=new Map(stateNativeRosters.states.IN.exactNativeLinks.map(l=>[l.key,l.licenseId]));
const IN_ROWS=new Map(stateNativeRosters.states.IN.rows.map(r=>[String(r[0]),r]));
function indianaProviderObservation(id:string):ServiceClassificationObservation|undefined{
 const r=IN_ROWS.get(id);
 if(!r||String(r[2])!=='Ambulance Service Provider')return;
 return {
  original:'Ambulance Service Provider',
  transport:['Transport'],
  source:stateNativeRosters.states.IN.source.authority,
  url:stateNativeRosters.states.IN.source.directoryUrl,
  date:stateNativeRosters.states.IN.source.observedOn,
  basis:'in-dhs-provider',
  credentialId:id,
 };
}
function indianaReportedProvider(record:PublicProviderProfile):ServiceClassificationObservation|undefined{
 if(record.stateCode!=='IN'||!record.registryKey)return;
 const id=IN_LINKS.get(record.registryKey);
 return id?indianaProviderObservation(id):undefined;
}
function validIndianaProviderObservation(o:ServiceClassificationObservation){
 const expected=o.credentialId&&stateNativeRosters.states.IN.exactNativeLinks.some(l=>l.licenseId===o.credentialId)
  ?indianaProviderObservation(o.credentialId):undefined;
 return Boolean(expected)&&Object.keys(o).length===Object.keys(expected!).length&&
  Object.entries(expected!).every(([k,v])=>JSON.stringify(o[k as keyof ServiceClassificationObservation])===JSON.stringify(v));
}

export function classifyProviderServices(records:readonly PublicProviderProfile[],evidence?:ProviderEvidence):ProviderServiceClassification{
 const observations:ServiceClassificationObservation[]=[];
 for(const record of records){
  const ky=kentuckyReportedLicense(record);if(ky)observations.push(ky);
  const mt=montanaReportedLicense(record);if(mt)observations.push(mt);
  const gaso=gasoReportedSchedule(record);if(gaso)observations.push(gaso);
  const me=maineReportedLicense(record);if(me)observations.push(me);
  const ct=connecticutReportedPsa(record);if(ct)observations.push(ct);
  const nd=northDakotaReportedLicense(record);if(nd)observations.push(nd);
  const vt=vermontReportedLicense(record);if(vt)observations.push(vt);
  const ind=indianaReportedProvider(record);if(ind)observations.push(ind);
  const texas=texasFirstResponderRegistration(record);if(texas)observations.push(texas);
  const ohioScope=ohioReportedClinicalScope(record);if(ohioScope){observations.push(ohioScope);continue;}
  const maScope=massachusettsAmbulanceScope(record);if(maScope){observations.push(maScope);continue;}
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
    !['state-roster','neris-reported','mo-credential-directory','tx-first-responder-registration','oh-roster-clinical-scope','ma-ambulance-license-scope','ky-native-license','mt-dphhs-license','wa-gaso-schedule','or-gaso-schedule','me-ems-license','ct-dph-psa','nd-hhs-license','vt-doh-license','in-dhs-provider'].includes(o.basis)||
    (o.basis==='tx-first-responder-registration'&&!validTexasFirstResponderObservation(o))||
    (o.basis==='oh-roster-clinical-scope'&&!validOhioReportedClinicalScope(o))||
    (o.basis==='ma-ambulance-license-scope'&&!validMassachusettsAmbulanceScope(o))||
    (o.basis==='ky-native-license'&&!validKentuckyLicenseObservation(o))||
    (o.basis==='mt-dphhs-license'&&!validMontanaDphhsObservation(o))||
    ((o.basis==='wa-gaso-schedule'||o.basis==='or-gaso-schedule')&&!validGasoScheduleObservation(o))||
    (o.basis==='me-ems-license'&&!validMaineEmsObservation(o))||
    (o.basis==='ct-dph-psa'&&!validConnecticutPsaObservation(o))||
    (o.basis==='nd-hhs-license'&&!validNorthDakotaLicenseObservation(o))||
    (o.basis==='vt-doh-license'&&!validVermontLicenseObservation(o))||
    (o.basis==='in-dhs-provider'&&!validIndianaProviderObservation(o))||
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
