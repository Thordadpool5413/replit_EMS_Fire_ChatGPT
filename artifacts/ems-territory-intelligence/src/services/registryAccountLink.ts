import { unrelatedProviderName, reviewedOperatingProviderIdentity } from './providerServiceName';
import { departmentKey } from './departmentIdentity';
import type { Agency, AgencySourceRecordAssociation } from '../types';
import type { SourceDirectoryRecord } from './nationalSourceDirectory';
import { confirmedRegistryKey, registryIdentityKey, readPublicRegistryLinks, validNpiChecksum } from '../../../../shared/registryIdentity.mjs';
export { confirmedRegistryKey, registryIdentityKey };

export interface RegistryIdentity {
  sourceName:'USFA NFDR'|'NPPES'|'NERIS'|'State EMS'; identifier:string; stateCode:string;
  identifierKind?:'agency-code'|'license'; sourceAuthority?:string; serviceLevel?:string|null; licenseStatus?:string; deactivatedAt?:string; postalCode?:string; countyName?:string;
  name:string; city?:string; countyFips?:string; address?:string;
  sourceCounty?:string; countyAssignmentBasis?:string;
  headquartersState?:string;licenseIssuedAt?:string;licenseExpiresAt?:string;
  sourceUrl:string; sourceDate?:string|null; retrievedAt:string;
}
/** Identity-only snapshot for saved rows that are excluded from the visible Agency projection. */
export interface SavedRegistryIdentityClaim {
  id: string;
  stateCode: string;
  name: string;
  city: string;
  identityKeys: string[];
  hasUnresolvedIdentity: boolean;
  npiNumber?: string;
  fdid?: string;
  stateLicenseNumber?: string;
}
/** Keep the source's county evidence, but do not attach a derived county when location review conflicts. */
export function withholdReviewedRegistryCounty(identity:RegistryIdentity,withhold:boolean):RegistryIdentity {
  return withhold?{...identity,countyFips:undefined,countyName:undefined}:identity;
}
export function snapshotRegistryIdentity(row:SourceDirectoryRecord,sourceDate?:string,retrievedAt?:string):RegistryIdentity|undefined {
  const identifier=row[1]==='USFA'?row[0].split(':').slice(2).join(':'):row[0].slice('nppes:'.length);
  if(!identifier||row[1]==='USFA'&&/^location-/i.test(identifier))return undefined;
  return {sourceName:row[1]==='USFA'?'USFA NFDR':'NPPES',identifier,stateCode:row[3],name:row[2],city:row[4],countyFips:row[6],address:row[10],sourceCounty:row[7]||undefined,countyAssignmentBasis:row[8]||undefined,sourceUrl:row[1]==='USFA'?'https://apps.usfa.fema.gov/registry/search':row[11],postalCode:row[5],deactivatedAt:row[9]||undefined,sourceDate:sourceDate??null,retrievedAt:retrievedAt??(sourceDate&&/^\d{4}-\d{2}-\d{2}$/.test(sourceDate)?sourceDate:new Date().toISOString())};
}
export function registryIdentifierText(row: SourceDirectoryRecord): string {
  const identity=snapshotRegistryIdentity(row);
  if(row[1]==='USFA')return identity?'FDID '+identity.identifier+' ('+row[3]+')':'FDID not reported';
  return 'NPI '+row[0].slice('nppes:'.length);
}
/** Registry claims must agree in namespace, state, source field and record ID.
 * A confirmed decision is not proof of a valid identifier. Legacy claims remain review candidates. */
export function registryClaims(a:Agency){
 const native=a.registryIdentity&&registryIdentityKey(a.registryIdentity);
 const keys=new Set<string>();if(native)keys.add(native);
 const invalid:string[]=[];
 for(const s of a.sourceRecordAssociations??[]){
  if(s.decision!=='confirmed'||!['USFA NFDR','NPPES','NERIS','State EMS'].includes(s.sourceName))continue;
  const key=confirmedRegistryKey(s,a.stateCode);
  if(key)keys.add(key);else invalid.push(s.id);
 }
 const projection = readPublicRegistryLinks(a);
 if (projection?.blocked) invalid.push('public-identity-conflict');
 else for (const key of projection?.keys ?? []) keys.add(key);
 const groups=new Map<string,string[]>();
 for(const key of keys){const family=key.split(':')[0],rows=groups.get(family)??[];rows.push(key);groups.set(family,rows);}
 return {keys:[...keys],invalid,conflicts:[...groups.values()].filter(rows=>rows.length>1)};
}
/** Retains only duplicate-prevention identity fields, never workspace notes or private evidence. */
export function snapshotSavedRegistryIdentityClaim(a: Agency): SavedRegistryIdentityClaim {
 const found = registryClaims(a);
 return {
  id: a.id,
  stateCode: a.stateCode?.toUpperCase() ?? '',
  name: a.name ?? '',
  city: a.city ?? '',
  identityKeys: found.keys,
  hasUnresolvedIdentity: !found.keys.length || found.invalid.length > 0 || found.conflicts.length > 0,
  ...(a.npiNumber ? {npiNumber: a.npiNumber} : {}),
  ...(a.fdid ? {fdid: a.fdid} : {}),
  ...(a.stateLicenseNumber ? {stateLicenseNumber: a.stateLicenseNumber} : {}),
 };
}
export function hasConfirmedRegistryClaim(a:Agency,key:string):boolean{
 const projection = readPublicRegistryLinks(a);
 return (a.sourceRecordAssociations??[]).some(s=>confirmedRegistryKey(s,a.stateCode)===key) ||
   !!projection && !projection.blocked && projection.keys.includes(key);
}
export function findRegistryIdentityAccounts(identity:RegistryIdentity,agencies:Agency[]):Agency[]{
 const key=registryIdentityKey(identity);if(!key)return [];
 const canonical = departmentKey(identity.stateCode,key) ?? key;
 return agencies.filter(a=>a.stateCode===identity.stateCode && registryClaims(a).keys.some(k=>{
  // Public crosswalks can join profile evidence, but a Massachusetts license must
  // not silently attach private Replit data to a different registry identity.
  if(key.startsWith('STATE-EMS:MA:license:')||k.startsWith('STATE-EMS:MA:license:'))return k===key;
  return (departmentKey(a.stateCode,k) ?? k)===canonical;
 }));
}
/** Conservative collision check: malformed links are review candidates, never confirmed matches. */
export function possibleRegistryClaim(identity:RegistryIdentity,a:Agency):boolean{
 const id=identity.identifier.trim().toUpperCase(),state=identity.stateCode,source=identity.sourceName;
 if(source!=='NPPES'&&source!=='NERIS'&&a.stateCode!==state)return false;
 return (a.sourceRecordAssociations??[]).some(s=>{
  if(s.decision!=='confirmed')return false;
  const name=s.sourceName.toUpperCase(),record=s.sourceRecordId.trim().toUpperCase(),fields=s.sourceFields??{};
  if(source==='USFA NFDR'&&!/USFA|NFDR/.test(name)||source==='NPPES'&&!/NPPES|NPI/.test(name)||source==='NERIS'&&name!=='NERIS'||source==='State EMS'&&name!=='STATE EMS')return false;
  if(source==='State EMS'&&fields.identifierKind&&fields.identifierKind!==identity.identifierKind)return false;
  const field=source==='USFA NFDR'?fields.fdid:source==='NPPES'?fields.npi:source==='NERIS'?fields.nerisId:fields.stateAgencyId;
  return typeof field==='string'&&field.trim().toUpperCase()===id||[id,state+':'+id,'USFA:'+state+':'+id,state+'-'+id].includes(record);
 });
}
export function registryClaimIndex(agencies:Agency[]){
 const counts=new Map<string,number>(),byAccount=new Map<Agency,ReturnType<typeof registryClaims>>();
 for(const a of agencies){const c=registryClaims(a);byAccount.set(a,c);for(const key of c.keys)counts.set(key,(counts.get(key)??0)+1);}
 return {counts,byAccount};
}
export function findLinkedRegistryAgency(row:SourceDirectoryRecord,agencies:Agency[]):Agency|undefined{
  const identity=snapshotRegistryIdentity(row);
  if(!identity)return undefined;
  const matches=findRegistryIdentityAccounts(identity,agencies);return matches.length===1?matches[0]:undefined;
}
/** Manual review only. Link identity evidence without mutating account ID or operational facts. */
export function createReviewedRegistryAssociation(identity:RegistryIdentity,agency:Agency,basis:string,agencies:Agency[]):AgencySourceRecordAssociation{
  if(agency.stateCode?.toUpperCase()!==identity.stateCode)throw Error('Account state does not match source record.');
  if(!canCreateRegistryAccount(identity)||!basis.trim()||!identity.identifier||/^location-/i.test(identity.identifier))throw Error('A native identifier and match evidence are required.');
  if(agencies.filter(a=>a.id===agency.id).length>1||agencies.some(a=>a.id!==agency.id&&(findRegistryIdentityAccounts(identity,[a]).length>0||possibleRegistryClaim(identity,a))))throw Error('This source record is linked to another saved account. Review the conflict first.');
  if(agency.registryIdentity?.sourceName===identity.sourceName&&registryIdentityKey(agency.registryIdentity)!==registryIdentityKey(identity))throw Error('Account already has a different native identity in this registry.');
  if(agency.sourceRecordAssociations?.some(s=>s.decision==='confirmed'&&s.sourceName===identity.sourceName&&!findRegistryIdentityAccounts(identity,[{...agency,registryIdentity:undefined,sourceRecordAssociations:[s]}]).length))throw Error('Account already has a different confirmed identity in this registry. Review that association first.');
  const sourceRecordId=identity.sourceName==='USFA NFDR'||identity.sourceName==='State EMS'?identity.stateCode+':'+identity.identifier:identity.identifier;
  return {id:identity.sourceName+':'+sourceRecordId,sourceName:identity.sourceName,sourceRecordId,sourceUrl:identity.sourceUrl,decision:'confirmed',matchBasis:basis.trim(),sourceDate:identity.sourceDate,retrievedAt:identity.retrievedAt,decidedAt:new Date().toISOString(),sourceFields:{agencyName:identity.name,stateCode:identity.stateCode,city:identity.city??'',postalCode:identity.postalCode??'',countyFips:identity.countyFips??'',headquartersAddress:identity.address??'',...(identity.sourceName==='USFA NFDR'?{fdid:identity.identifier}:identity.sourceName==='NERIS'?{nerisId:identity.identifier}:identity.sourceName==='State EMS'?{stateAgencyId:identity.identifier,identifierKind:identity.identifierKind??'agency-code',...(identity.licenseIssuedAt?{licenseIssuedAt:identity.licenseIssuedAt}:{}),...(identity.licenseExpiresAt?{licenseExpiresAt:identity.licenseExpiresAt}:{}),...(identity.headquartersState?{headquartersState:identity.headquartersState}:{}),...(identity.licenseStatus?{licenseStatus:identity.licenseStatus}:{}),...(identity.serviceLevel?{serviceLevel:identity.serviceLevel}:{})}:{npi:identity.identifier})}};
}

/** Source namespace and record grain: NPI and NERIS are national, FDID and state EMS codes are state-scoped. */
export function registryAccountId(identity:RegistryIdentity):string{
 const key=registryIdentityKey(identity);if(!key)throw Error('Invalid native registry identifier.');
 if(key.startsWith('STATE-EMS:MA:license:'))return 'registry-'+key.replaceAll(':','-');
 return 'registry-'+(departmentKey(identity.stateCode,key) ?? key).replaceAll(':','-');
}
export function registryIdentityLabel(identity:RegistryIdentity):string{
 return (identity.sourceName==='NPPES'?'NPI':identity.sourceName==='NERIS'?'NERIS ID':identity.sourceName==='USFA NFDR'?'FDID':identity.identifierKind==='license'?'State EMS license':'State agency code')+' '+identity.identifier;
}
export function canCreateRegistryAccount(identity:RegistryIdentity):boolean{
 if(!registryIdentityKey(identity)||!identity.name?.trim()||identity.deactivatedAt)return false;
 const reviewedOperator=identity.sourceName==='NPPES' && reviewedOperatingProviderIdentity(identity.stateCode,identity.identifier,identity.name);
 if(identity.sourceName!=='NERIS' && identity.sourceName!=='USFA NFDR' && unrelatedProviderName(identity.name) && !reviewedOperator && !departmentKey(identity.stateCode,registryIdentityKey(identity)))return false;
 if(identity.sourceName==='State EMS'&&identity.stateCode==='OH'&&!['Paramedic','AEMT','EMT','EMR'].includes(identity.serviceLevel??''))return false;
 try {
  const u=new URL(identity.sourceUrl);if(u.protocol!=='https:'||u.username||u.password)return false;
  if(identity.sourceName==='USFA NFDR')return u.hostname==='apps.usfa.fema.gov';
  if(identity.sourceName==='NPPES')return u.hostname==='npiregistry.cms.hhs.gov'&&validNpiChecksum(identity.identifier);
  if(identity.sourceName==='NERIS')return u.hostname==='www.usfa.fema.gov'||u.hostname==='services5.arcgis.com';
   if(identity.stateCode==='FL')return identity.identifierKind==='license'&&/^\d{1,12}$/.test(identity.identifier)&&identity.headquartersState==='FL'&&u.href==='https://www.floridahealth.gov/wp-content/uploads/2025/08/ems-providers.pdf'&&['AIR/I','AIR/IR','AIR/IP','AIR/P','ALS/T','ALS/N','BLS/T','BLS/N'].includes(identity.serviceLevel??'')&&[identity.licenseIssuedAt,identity.licenseExpiresAt,identity.sourceDate].every(d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d)&&identity.licenseIssuedAt!<=identity.sourceDate!&&identity.licenseExpiresAt!>=identity.sourceDate!;
   if(identity.stateCode==='MA')return identity.identifierKind==='license'&&/^AMB-\d{4}$/.test(identity.identifier)&&identity.headquartersState==='MA'&&identity.licenseStatus==='Current'&&['ALS - Paramedic','BLS','ALS - Advanced','Critical Care'].includes(identity.serviceLevel??'')&&u.href==='https://www.mass.gov/info-details/find-an-ambulance-service-in-massachusetts'&&[identity.licenseIssuedAt,identity.licenseExpiresAt,identity.sourceDate].every(d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d)&&identity.licenseIssuedAt!<=identity.sourceDate!;
  return identity.stateCode==='OH'&&identity.identifierKind==='agency-code'&&u.hostname==='ems.ohio.gov';
 }catch{return false}
}
export function findRegistryAccountCandidates(identity:RegistryIdentity,agencies:Agency[]):Agency[]{
 const norm=(v:string|undefined)=>(v??'').normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/g,'');
 const name=norm(identity.name),city=norm(identity.city),id=identity.identifier.toUpperCase();
 return agencies.filter(a=>{
  if(possibleRegistryClaim(identity,a))return true;
  if(identity.sourceName==='NPPES'&&a.npiNumber===id)return true;
  if(a.stateCode?.toUpperCase()!==identity.stateCode)return false;
  if(identity.sourceName==='USFA NFDR'&&a.fdid?.toUpperCase()===id)return true;
  if(identity.sourceName==='State EMS'&&identity.identifierKind==='license'&&a.stateLicenseNumber?.toUpperCase()===id)return true;
  return !!name&&norm(a.name)===name&&(!city||!norm(a.city)||norm(a.city)===city);
 });
}
