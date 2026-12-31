import type {ProviderEvidence} from '../data/providerProfileEvidence';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import {departmentProfile,profileSourceKey} from './departmentIdentity';
import type {VerificationCheck} from './directoryDepth';
import {FLORIDA_EMS_LICENSE_TYPES,FLORIDA_EMS_ROSTER_URL,isIsoDate} from './floridaEmsRoster';
import {MASSACHUSETTS_EMS_SOURCE_NAME,MASSACHUSETTS_EMS_SOURCE_URL} from './massachusettsEmsRoster';
import type {PublicProviderProfile} from './publicProviderProfile';
import type {DepthFact} from './retainedDepth';

// The retained editions specify the role of the reported locality or address.
// A new edition needs another review of its column definitions.
const editions = {
  OH:{kind:'agency-code',format:/^\d{2}-[A-Z0-9]+$/,date:'2026-05-05',retrieved:'2026-11-24',
    name:'Ohio Department of Public Safety Division of EMS',
    url:'https://ems.ohio.gov/ems-trauma-data/data-center-resources/ohio-ems-agency-list'},
  MA:{kind:'license',format:/^AMB-\d{4}$/,date:'2026-11-28',retrieved:'2026-11-28',
    name:MASSACHUSETTS_EMS_SOURCE_NAME,url:MASSACHUSETTS_EMS_SOURCE_URL},
  FL:{kind:'license',format:/^\d{1,12}$/,date:'2026-11-24',retrieved:'2026-11-24',
    name:'Florida Department of Health EMS Data Unit Weekly Providers Report',url:FLORIDA_EMS_ROSTER_URL},
} as const;
const usable=(s?:string|null):s is string=>!!s?.trim()&&!/^(unknown|not reported|none|n\/?a|null|-)$/i.test(s.trim());

// Only the actual state roster observation for this route. Aliases, county
// crosswalks and similar names cannot supply a relationship or a license term.
export function stateEmsDepth(ref:ProviderProfileRef,records:readonly PublicProviderProfile[],evidence?:ProviderEvidence) {
  const facts:DepthFact[]=[], checks:VerificationCheck[]=[];
  const result={facts,checks};
  if(ref.source!=='state-ems'||!Object.hasOwn(editions,ref.state)||departmentProfile(ref).source!=='state-ems')return result;
  const edition=editions[ref.state as keyof typeof editions];
  const key=profileSourceKey(ref);
  const rows=records.filter(r=>r.registryKey===key);
  if(rows.length!==1||!edition.format.test(ref.id))return result;
  const r=rows[0], id=r.identity;
  if(!id||r.stateCode!==ref.state||id.stateCode!==ref.state||id.identifier!==ref.id||id.identifierKind!==edition.kind||
     r.identifier!==(edition.kind==='license'?'State EMS license ':'State agency code ')+ref.id||
     id.sourceName!=='State EMS'||id.deactivatedAt||!usable(r.name)||r.name!==id.name||r.city!==id.city||
     r.source.name!==edition.name||id.sourceAuthority!==edition.name||r.source.url!==edition.url||id.sourceUrl!==edition.url||
     r.source.date!==edition.date||id.sourceDate!==edition.date||id.retrievedAt!==edition.retrieved)return result;

  const source={label:edition.name,url:edition.url,date:edition.date};
  const relationship=(value:string,scope:string)=>facts.push({key:'organization.relationship',value,scope:key+' · '+scope,source});
  const ask=(value:string,question:string)=>checks.push({topic:'Service roster',value,question,source});
  const field=(label:string)=>{
    const found=r.registryFields?.filter(x=>x.label===label);
    return found?.length===1?found[0].value:undefined;
  };
  const level=id.serviceLevel;
  if(ref.state==='OH'){
    // OH.json scope defines City as headquarters locality. It gives no street,
    // license, transport role or service geography. Preserve unexplained marks.
    if(id.licenseIssuedAt||id.licenseExpiresAt||id.licenseStatus)return result;
    const city=id.city;
    const plain=usable(city)&&/^[A-Za-z][A-Za-z .'-]+$/.test(city)&&!r.withholdGeography;
    if(plain)relationship('Reported headquarters locality · '+city,
      r.name+' · Ohio agency directory only. Confirm the response base separately.');
    const reported=level&&['Paramedic','EMT','AEMT','EMR'].includes(level);
    const status=reported?'Listed level '+level:level==='None'?'Level recorded as “None”':'No supported level in this listing';
    const review=!plain?'What headquarters and response sites does the agency confirm? Verify the original city entry.':
      !reported?'What service level, if any, is authorized today? Request the current credential and response-base list.':
      evidence?.registryKey===key&&evidence.medicalOversight?.length?
        'Which bases does the latest medical direction agreement cover? Request the signed appointment and its effective dates.':
        'Which bases operate at this level? Request the current roster, medical director appointment and latest agency outcomes report.';
    ask([r.name,'Ohio agency '+ref.id,city,status].filter(Boolean).join(' · '),
      'Since the '+edition.date+' directory, what changed for agency '+ref.id+'? '+review);
    return result;
  }

  // A credential date belongs only to the credential. Never copy it to
  // organizational tenure, medical direction or a contract/replacement date.
  const issued=id.licenseIssuedAt, expires=id.licenseExpiresAt;
  if(id.headquartersState!==ref.state||!isIsoDate(issued)||!isIsoDate(expires)||
      issued>expires||issued>edition.date||!usable(level))return result;
  const listed=usable(id.address)&&r.recordedAddress===id.address&&usable(id.city)&&
    r.zip===id.postalCode&&!!r.zip&&/^(?!00000)\d{5}(?:-\d{4})?$/.test(r.zip);
  const box=/\bbox\b/i.test(id.address??'');
  if(ref.state==='MA'){
    if(id.licenseStatus!=='Current'||field('Roster status')!=='Current'||field('License type')!=='Ambulance Service License'||
       !['ALS - Paramedic','ALS - Advanced','BLS','Critical Care'].includes(level))return result;
    const type=field('Service ownership type');
    const ownership=type&&['Municipal','Private','Private Non-Profit'].includes(type)?type:undefined;
    const term='Last issue or renewal '+issued+' · Listed expiration '+expires;
    const mismatch=expires<edition.date;
    if(ownership&&listed&&!r.withholdGeography){
      relationship('Organization address for '+r.name+' · Reported service ownership type '+ownership,
        [id.address,id.city,'MA',id.postalCode].join(', ')+' · '+term+
        ' · Registration only. Confirm service bases and equipment ownership separately.');
    }
    const review=mismatch?'The export says “Current” after the listed expiration. Massachusetts treats this status as operational at the export date. Ask for the latest credential.':
      box?'Which response bases are separate from the mailing address? Request the dated base roster and medical direction agreement.':
      'Which bases and medical director does this license cover? Request the current base roster and signed appointment.';
    ask([r.name,'MA '+ref.id,ownership&&'Service ownership type '+ownership,term].filter(Boolean).join(' · '),
      'Check '+ref.id+' against the '+edition.date+' export. '+review);
    return result;
  }

  if(!FLORIDA_EMS_LICENSE_TYPES.some(x=>x===level))return result;
  const raw=field('License name as reported');
  if(!usable(raw))return result;
  // Keep literal trade-name wording, including possible source typos. The
  // license's contact name, postal box and county cannot identify an operator.
  const parts=raw.split(/\s+(d\.?b\.?a\.?|a\.?k\.?a\.?)\s+/i);
  const alias=parts.length===3&&usable(parts[0])&&usable(parts[2])&&
    (r.name===parts[2]||r.name===raw)&&parts[0].toUpperCase()!==parts[2].toUpperCase();
  if(alias&&expires>=edition.date)relationship(raw,'Alternate name as printed on the Florida license. Verify spelling and legal ownership separately.');
  const licenseCounty=field('License county'), streetCounty=field('Street match county');
  const conflict=r.withholdGeography&&usable(licenseCounty)&&usable(streetCounty)?
    'License county '+licenseCounty+' · Street match '+streetCounty:undefined;
  const review=r.withholdGeography?'Resolve the address or county conflict with the licensing office before routing. Request the dated service-base roster.':
    box?'Which physical bases operate separately from this postal address? Request the current licensed base list and equipment custodian.':
    'Which bases and medical director are covered? Request the current license and signed appointment.';
  ask([raw,'FL license '+ref.id,level,'Issued '+issued,'Listed expiration '+expires,conflict].filter(Boolean).join(' · '),
    'Verify any renewal of '+ref.id+' since the '+edition.date+' roster. '+review);
  return result;
}
