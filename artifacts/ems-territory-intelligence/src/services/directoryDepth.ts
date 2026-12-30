import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import type {ProviderEvidenceSource} from '../data/providerProfileEvidence';
import {profileSourceKey} from './departmentIdentity';
import {FLORIDA_EMS_ROSTER_URL} from './floridaEmsRoster';
import {MASSACHUSETTS_EMS_SOURCE_URL} from './massachusettsEmsRoster';
import {NERIS_DEPARTMENT_LAYER} from './nerisDepartmentFactsContract';
import type {PublicProviderProfile} from './publicProviderProfile';
import type {loadUsfaProfileOperations} from './usfaProfileOperations';
import type {DepthFact} from './retainedDepth';

export type VerificationCheck={
 topic:'Station review'|'Medical oversight'|'Clinical outcome'|'Equipment'|'Organization'|'Service roster';
 value:string;question:string;source:ProviderEvidenceSource;
};
const registry='https://apps.usfa.fema.gov/registry/search';
const ohio='https://ems.ohio.gov/ems-trauma-data/data-center-resources/ohio-ems-agency-list';
const regional='https://wremsco.org/WREMSCOAgencies/';
const validDate=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const street=(s:string)=>/^\d+[A-Z]?[-\s]+.*[a-z]/i.test(s)&&
 !/\b(?:p\.?\s*o\.?\s*(?:box|b)|post office|box|rr|rural route|unknown|none|unavailable|not reported|mail stop|general delivery)\b/i.test(s)&&!/^0+\b/.test(s);
const zip=(s?:string)=>!!s&&/^(?!00000)\d{5}(?:[ -]?\d{4})?$/.test(s);

// The retained USFA HQ fields, NERIS department layer, Florida license HQ and
// Westchester roster each explicitly identify the role of the address. Read
// only the primary source. Never accept a geocoder result, alias, held
// station or a mailing address as evidence of that role.
export function directoryDepth(ref:ProviderProfileRef,records:PublicProviderProfile[],ops?:Awaited<ReturnType<typeof loadUsfaProfileOperations>>){
 const facts:DepthFact[]=[], checks:VerificationCheck[]=[];
 const result={facts,checks};
 const key=profileSourceKey(ref);
 // registryIdentityKey uppercases official FDIDs. Preserve the exact route
 // spelling as a second check rather than accepting a case-insensitive alias.
 const directoryKey=ref.source==='registry'&&key.startsWith('FDID:')?key.toUpperCase():key;
 const rows=records.filter(r=>r.stateCode===ref.state&&r.registryKey===directoryKey);
 const locationOnly=ref.source==='registry'&&ref.id.startsWith('usfa:'+ref.state+':location-');
 if(locationOnly){
  const r=records[0];
  if(records.length===1&&r?.stateCode===ref.state&&!r.registryKey&&!r.identity&&
     r.source.url===registry&&r.source.date&&validDate(r.source.date)){
   checks.push({topic:'Organization',value:r.name+' · USFA listing without a department ID',
    question:'Which dated department roster identifies this listing and its operator? Confirm the FDID before associating people or equipment.',
    source:{label:r.source.name,url:registry,date:r.source.date}});
  }
  return result;
 }
 if(rows.length!==1)return result;
 const r=rows[0],id=r.identity,url=r.source.url,date=r.source.date?.replace(/^Retrieved /,'');
 if(!date||!validDate(date)||!r.name?.trim()||!r.source.name?.trim())return result;
 const source={label:r.source.name,url,date:r.source.date!};
 const field=(label:string)=>r.registryFields?.find(f=>f.label===label)?.value;
 const addHq=(address:string)=>{
  facts.push({key:'organization.relationship',value:'Reported headquarters of '+r.name,
   scope:address+' · '+key+' · Verify the response base and operator separately.',source});
 };
 const allowed=!r.withholdGeography&&!!r.city?.trim()&&zip(r.zip)&&!!r.recordedAddress&&street(r.recordedAddress);
 if(ref.source==='regional-ems'&&ref.state==='NY'&&key.startsWith('NY-WREMSCO:row:')&&url===regional){
  const code=field('Regional agency code');
  if(allowed&&field('Code status')==='unique-as-reported'&&code&&/^\d+$/.test(code)&&
   r.recordedAddress?.endsWith(', '+r.city+', NY, '+r.zip)&&r.locationLabel?.startsWith('Headquarters as reported by the regional council.'))addHq(r.recordedAddress);
  checks.push({topic:'Organization',value:r.name+' · '+r.identifier+' · '+(field('Code status')??'Code unverified'),
    question:'Which state credential covers this regional listing, and which bases does it operate?',source});
  return result;
 }
 if(!id||id.name!==r.name||id.stateCode!==ref.state||id.sourceUrl!==url||id.sourceDate!==date||!id.identifier)return result;
 const listed=allowed&&id.address===r.recordedAddress&&id.city===r.city;
 if(ref.source==='neris'&&id.sourceName==='NERIS'&&id.identifier===ref.id&&/^FD\d{8}$/.test(ref.id)&&
    url.startsWith(NERIS_DEPARTMENT_LAYER+'/query?')&&/^OBJECTID=[1-9]\d*$/.test(new URL(url).searchParams.get('where')??'')){
  if(listed&&r.locationLabel==='NERIS reported headquarters'&&r.recordedAddress?.endsWith(', '+id.city+', '+ref.state+', '+r.zip))addHq(r.recordedAddress);
  const model=field('Department type');
  if(model&&['CAREER','VOLUNTEER','COMBINATION'].includes(model))facts.push({key:'operations.staffing',
    value:'Department model · '+model,scope:key+' · A staffing category only. Check on-duty numbers by shift.',source});
  const count=r.reportedStationCount;
  const listedCount=r.stationCountSource==='NERIS'&&count!=null&&Number.isSafeInteger(count)&&count>0?count:undefined;
  checks.push({topic:'Organization',value:[r.name,key,model&&'Department type '+model,listedCount&&'Reported stations '+listedCount].filter(Boolean).join(' · '),
   question:listedCount?'Which of the listed stations operate today, and who maintains the equipment inventory by site?':'Which sites does this department staff today? Ask for the roster and equipment inventory by site.',source});
  return result;
 }
 if(ref.source==='registry'&&id.sourceName==='USFA NFDR'&&url===registry&&key==='FDID:'+ref.state+':'+id.identifier&&
    /^[0-9A-Z]+$/i.test(id.identifier)&&!id.deactivatedAt){
  if(listed&&zip(id.postalCode)&&id.postalCode?.slice(0,5)===r.zip?.slice(0,5))addHq([id.address,id.city,id.stateCode,id.postalCode].join(', '));
  const count=ops?.metrics.find(m=>m.label==='Fire stations')?.value;
  if(ops?.registryKey===key&&validDate(ops.retrievedAt)&&ops.sourceUrl==='https://apps.usfa.fema.gov/registry/api/download/national'&&
     count!=null&&Number.isSafeInteger(count)&&count>0){
   checks.push({topic:'Organization',value:r.name+' · '+key+' · Reported fire stations '+count,
    question:'Which sites are staffed today? Ask for a dated roster showing who runs each site and maintains its devices.',
    source:{label:'USFA Fire Department Registry',url:ops.sourceUrl,date:ops.retrievedAt}});
  }else checks.push({topic:'Organization',value:r.name+' · '+key,
   question:'Which response sites does this department operate today? Ask for the site roster and equipment custodian.',source});
  return result;
 }
 if(ref.source!=='state-ems'||id.sourceName!=='State EMS'||ref.id!==id.identifier)return result;
 if(ref.state==='OH'&&id.identifierKind==='agency-code'&&url===ohio){
  const level=id.serviceLevel&&['EMR','EMT','AEMT','Paramedic'].includes(id.serviceLevel)?id.serviceLevel:undefined;
  checks.push({topic:'Service roster',value:[r.name,'Ohio agency '+id.identifier,id.city,level&&'Listed level '+level].filter(Boolean).join(' · '),
   question:'Which agency operates under this code today? Ask for the response base, medical director and the most recent agency-level outcomes report.',source});
 }
 if(id.identifierKind!=='license'||id.headquartersState!==ref.state)return result;
 const florida=ref.state==='FL'&&url===FLORIDA_EMS_ROSTER_URL&&/^\d+$/.test(id.identifier);
 const mass=ref.state==='MA'&&url===MASSACHUSETTS_EMS_SOURCE_URL&&/^AMB-\d{4}$/.test(id.identifier);
 if(!florida&&!mass)return result;
 if(florida&&listed&&id.postalCode===r.zip)addHq([id.address,id.city,id.stateCode,id.postalCode].join(', '));
 const ownerType=mass&&field('Service ownership type');
 checks.push({topic:'Service roster',value:[ref.state+' license '+ref.id,r.name,ownerType&&'Organization type '+ownerType,
    id.licenseExpiresAt&&'Listed expiration '+id.licenseExpiresAt].filter(Boolean).join(' · '),
  question:'Which response bases and medical director does this license cover today? Ask for the current roster and equipment custodian at each base.',source});
 return result;
}
