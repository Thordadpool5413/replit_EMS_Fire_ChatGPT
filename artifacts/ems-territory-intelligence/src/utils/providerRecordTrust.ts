import { departmentKey, isCombinedDepartment } from '../services/departmentIdentity';
import { directoryKind, directoryMembership } from '../services/directoryOrganization';
import { isAgencyOperator } from '../services/providerServiceName';
import { registryClaims } from '../services/registryAccountLink';
export function savedDepartmentKey(agency: Agency) {
 const keys = new Set(registryClaims(agency).keys.map(k=>departmentKey(agency.stateCode,k)).filter(Boolean));
 return keys.size === 1 ? [...keys][0] : undefined;
}
import { registryIdentityKey,registryIdentityLabel,registryAccountId,canCreateRegistryAccount } from '../services/registryAccountLink';
import type { Agency } from '../types';

/** Geographic prospect origin survives verification-label changes and cloud sync.
 * Identity confirmation does not establish operational, clinical or purchasing facts.
 */
export function isGeographicProspect(agency: Pick<Agency,'id'|'verificationSource'|'dataProvenanceTier'>): boolean {
  return agency.dataProvenanceTier === 'generated_prospect'
    || /geographic prospect generator|generated geography-based prospect/i.test(agency.verificationSource ?? '')
    || /^(?:ems|fire)-[a-z]{2}-\d{5}(?:-|$)/i.test(agency.id ?? '')
    || /^territory-[a-z]{2}-(?:ems|fire)-/i.test(agency.id ?? '');
}

/** Identify the two legacy synthetic FDID patterns. Never reject an actual
 * state-scoped fire ID merely because it contains digits or leading zeroes.
 */
export function isGeneratedFdid(value: unknown, agency?: Pick<Agency,'id'|'verificationSource'|'dataProvenanceTier'>): boolean {
  if (typeof value !== 'string' || !value.trim()) return false;
  const id = value.trim();
  if (/^location-[a-f0-9]+$/i.test(id)) return true;
  if (/^[A-Z]{2}-(?:FD|EMS)-\d{5}(?:-[A-Z0-9]{1,3})?$/i.test(id)) return true;
  return Boolean(agency && /^territory-[a-z]{2}-(?:ems|fire)-/i.test(agency.id ?? '') && /^[A-Z]{2}-\d{1,5}$/i.test(id));
}

export function withoutGeneratedFdid<T extends Agency>(agency: T): T {
  if (!isGeneratedFdid(agency.fdid, agency)) return agency;
  return { ...agency, fdid: '', isFdidVerified: false };
}

/** Preserve source namespaces. A bare, unreviewed legacy FDID is not an official ID. */
export function agencyIdentifierLabel(agency: Agency): string {
  if(agency.registryIdentity&&registryIdentityKey(agency.registryIdentity))return registryIdentityLabel(agency.registryIdentity);
  const fdid = agency.fdid?.trim();
  const usfa = (agency.sourceRecordAssociations ?? []).filter(a =>
    a.decision === 'confirmed' && /USFA|NFDR/i.test(a.sourceName) && typeof a.sourceFields?.fdid === 'string');
  const linkedIds = [...new Set(usfa.filter(a=>!a.sourceFields.stateCode || String(a.sourceFields.stateCode).toUpperCase()===agency.stateCode?.toUpperCase()).map(a=>String(a.sourceFields.fdid).trim()).filter(v=>v&&!isGeneratedFdid(v,agency)))];
  if (linkedIds.length === 1) return 'FDID ' + linkedIds[0];
  if (linkedIds.length > 1) return 'FDID association requires review';
  if (fdid && !isGeneratedFdid(fdid,agency) && agency.isFdidVerified) return 'FDID ' + fdid;
  const fire = (agency.providerCategory ?? '').toLowerCase() === 'fire' || /fire/i.test(agency.agencyType ?? '');
  const neris = [...new Set((agency.sourceRecordAssociations ?? []).filter(a=>a.decision==='confirmed' && /^NERIS$/i.test(a.sourceName) && a.sourceRecordId.trim() && (!a.sourceFields?.stateCode || String(a.sourceFields.stateCode).toUpperCase()===agency.stateCode?.toUpperCase())).map(a=>a.sourceRecordId.trim()))];
  if (neris.length===1) return 'NERIS ID '+neris[0];
  if (neris.length>1) return 'NERIS association requires review';
  const stateIds=[...new Set((agency.sourceRecordAssociations??[]).filter(a=>a.decision==='confirmed'&&a.sourceName==='State EMS'&&a.sourceFields?.stateCode===agency.stateCode&&a.sourceFields?.identifierKind==='agency-code'&&typeof a.sourceFields?.stateAgencyId==='string').map(a=>String(a.sourceFields.stateAgencyId)))];
  if(stateIds.length===1)return 'State agency code '+stateIds[0];
  if(stateIds.length>1)return 'State agency code association requires review';
  const stateLicenses=[...new Set((agency.sourceRecordAssociations??[]).filter(a=>a.decision==='confirmed'&&a.sourceName==='State EMS'&&a.sourceFields?.stateCode===agency.stateCode&&a.sourceFields?.identifierKind==='license'&&typeof a.sourceFields?.stateAgencyId==='string').map(a=>String(a.sourceFields.stateAgencyId)))];
  if(stateLicenses.length===1)return 'State EMS license '+stateLicenses[0];
  if(stateLicenses.length>1)return 'State EMS license association requires review';
  if (agency.stateLicenseNumber?.trim()) return 'State license ' + agency.stateLicenseNumber.trim();
  if (agency.npiNumber?.trim()) return 'NPI ' + agency.npiNumber.trim() + (agency.isVerifiedRecord ? '' : ' (recorded)');
  return fire ? 'FDID not reported' : 'EMS ID not reported';
}

/** Scrub modeled contract values at the presentation boundary, not through a destructive database migration. */
export function withoutUnsubstantiatedProspectContract(agency: Agency, supported: boolean): Agency {
  if (!isGeographicProspect(agency) || supported) return agency;
  return {...agency, competitorContract:{...agency.competitorContract,
    vendor:'',contractEndDate:'',renewalWindowDays:0,annualServiceCostPerUnit:0,
    status:'Not reported',actionRecommendation:'Confirm contract terms with agency sources.',isVerifiedContract:false}};
}

/** Origin evidence supports identity, not operational fields. */
export function requiresAgencyFieldEvidence(agency:Agency):boolean {
 return isGeographicProspect(agency)||!!agency.registryIdentity;
}
export function canBulkHydrateAgency(agency:Agency):boolean {
 return !isGeographicProspect(agency)&&!!agency.registryIdentity&&canCreateRegistryAccount(agency.registryIdentity)&&registryAccountId(agency.registryIdentity)===agency.id;
}

/** Legacy synthetic and illustrative seed origins stay quarantined even after cloud sync
 * or a source association. Linking an identity cannot turn an invented fleet into a fact. */
export function isLegacyProviderId(id:unknown):boolean{
 return typeof id==='string'&&(/^(?:zoll-agency-|zoll-lead-|territory-[a-z]{2}-(?:ems|fire)-|(?:ems|fire)-[a-z]{2}-\d{5}(?:-|$))/i.test(id));
}
export function isLegacyProviderRecord(a:Pick<Agency,'id'|'verificationSource'|'dataProvenanceTier'>):boolean{
 return isLegacyProviderId(a.id)||isGeographicProspect(a)||/Imported public-facing directory candidate|Imported account candidate/i.test(a.verificationSource??'');
}
/** Preserve an edited category or type. Only source defaults can inherit
 * directory membership, and only through one unambiguous canonical identity.
 * A department name, vehicle count or billing volume cannot establish scope. */
function savedMembership(agency: Agency) {
  const native = agency.registryIdentity;
  const sourceFire = native?.sourceName === 'USFA NFDR' || native?.sourceName === 'NERIS';
  const sourceType = sourceFire ? 'Fire department (registry listing)' : 'EMS organization (registry listing)';
  const sourceCategory = sourceFire ? 'fire' : 'ems';
  const type = agency.agencyType?.trim() ?? '';
  const category = agency.providerCategory?.trim().toLowerCase();
  if (category === 'combined') return 'combined';
  if (native && category && category !== sourceCategory) {
    return category === 'fire' || category === 'ems' ? category : undefined;
  }
  if (type && type !== sourceType) {
    const fire = /\bfire\b/i.test(type);
    const ems = /\b(?:ems|emergency medical services?|ambulance)\b/i.test(type);
    if (fire && ems) return 'combined';
    if (fire || ems) return fire ? 'fire' : 'ems';
    return category === 'fire' || category === 'ems' ? category : undefined;
  }

  const fallback = category === 'fire' || category === 'ems' ? category : undefined;
  if (native && (native.stateCode !== agency.stateCode || !registryIdentityKey(native))) return fallback;
  const claims = registryClaims(agency);
  if (claims.invalid.length || claims.conflicts.length) return fallback;
  const keys = new Set(claims.keys.map(key => departmentKey(agency.stateCode, key) ?? key));
  if (keys.size !== 1) return fallback;
  const key = [...keys][0];
  return directoryMembership(agency.stateCode, key) ?? (isCombinedDepartment(key) ? 'combined' : fallback);
}

export function savedDirectoryKind(agency: Agency) {
  const group = savedMembership(agency);
  return group && directoryKind(group);
}

export function savedDirectoryLabel(agency: Agency) {
  const group = savedMembership(agency);
  switch (group) {
    case 'combined': return 'Fire & EMS';
    case 'fireWithEmsEvidence': return 'Fire · EMS reported';
    case 'fire': return 'Fire department';
    case 'ems': return 'EMS provider';
    default: return 'Organization type under review';
  }
}

export function matchesAgencyScope(agency: Agency, category: 'ems'|'fire') {
  const group = savedMembership(agency);
  return group === category || group === 'combined' || group === 'fireWithEmsEvidence';
}

/** Scopes overlap. The total counts records once, independently of membership. */
export function agencyScopeCounts(agencies: readonly Agency[]) {
  let fire = 0, ems = 0;
  for (const agency of agencies) {
    const group = savedMembership(agency);
    if (group && group !== 'ems') fire++;
    if (group && group !== 'fire') ems++;
  }
  return { all: agencies.length, fire, ems };
}
/** Pin only a matching row, using the current projection rather than a stale
 * account snapshot. Call before pagination so the pin cannot duplicate a row. */
export function prioritizeMatchingAgency(rows: Agency[], active?: Pick<Agency, 'id'> | null) {
  if (!active) return rows;
  const index = rows.findIndex(row => row.id === active.id);
  if (index <= 0) return rows;
  return [rows[index], ...rows.slice(0, index), ...rows.slice(index + 1)];
}

export function activeProviderRecords(agencies:Agency[]):Agency[]{
 const groups = new Map<string, Agency>();
 for (const agency of agencies) {
   if (isLegacyProviderRecord(agency)) continue;
   const native = agency.registryIdentity;
   const key = savedDepartmentKey(agency);
   const fire = native?.sourceName === 'USFA NFDR' || native?.sourceName === 'NERIS';
   if (!key && !isAgencyOperator(agency)) continue;
   const id = key ?? agency.id;
   const previous = groups.get(id);
   if (!previous || (fire && previous.registryIdentity?.sourceName !== 'USFA NFDR')) groups.set(id,agency);
 }
 return [...groups.values()];
}
