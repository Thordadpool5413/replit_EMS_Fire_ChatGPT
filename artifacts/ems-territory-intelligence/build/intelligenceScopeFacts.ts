/** Public, source-native applicability facts at the canonical provider route grain.
 * Never infer an active operating license, a current inventory or payer enrollment.
 */
import type { ProviderProfileRef } from '../src/navigation/providerProfileUrl';
import type { PublicProviderProfile } from '../src/services/publicProviderProfile';
import type { loadDepartmentBrief } from '../src/services/departmentBrief';
import { profileSourceKey } from '../src/services/departmentIdentity';
import { transportBillingRows } from '../src/services/cmsAmbulanceEvidence';

export function providerIntelligenceScopeFacts(
  members: readonly {ref: ProviderProfileRef; profile: PublicProviderProfile}[],
  brief: Awaited<ReturnType<typeof loadDepartmentBrief>>,
) {
  const sources = members.map(({ref,profile:p}) => {
    const fields = Object.fromEntries((p.registryFields ?? []).map(f=>[f.label,f.value]));
    return {
      key: profileSourceKey(ref), source: p.source.name, date: p.source.date ?? null,
      url: p.source.url, level: p.identity?.serviceLevel ?? null,
      credentialStatus: p.identity?.licenseStatus ?? fields['Roster status'] ?? null,
      credentialType: fields['License type'] ?? null,
      issued: p.identity?.licenseIssuedAt ?? fields['Issued'] ?? null,
      expires: p.identity?.licenseExpiresAt ?? fields['Expires'] ?? null,
      dateConflict: Boolean(fields['Date review']),
      deactivated: fields['NPI deactivated'] ?? p.identity?.deactivatedAt ?? null,
      reactivated: fields['NPI reactivated'] ?? null,
      taxonomies: fields['Registered taxonomies'] ?? null,
    };
  }).sort((a,b)=>a.key.localeCompare(b.key));
  const evidence=brief.evidence;
  const roles=evidence?.medicalOversight ?? [];
  const quality=evidence?.quality ?? [];
  const equipment=evidence?.equipment ?? [];
  // Only the explicit NERIS EMS field, never the website, generic service label or name.
  const medicalCapabilities=(evidence?.serviceCapabilities ?? [])
    .filter(x=>x.label==='NERIS reported EMS capabilities')
    .map(x=>({value:x.value,source:x.source.label,date:x.source.date,url:x.source.url}));
  const billingNpis=[...new Set(brief.payments.map(p=>p.npi))].sort();
  const transportBilling=brief.medicare.flatMap(p=>p&&billingNpis.includes(p.npi)?transportBillingRows(p):[]);
  const medicareTransportNpis=[...new Set(transportBilling.map(row=>row.npi))].sort();
  const medicaidPublishedNpis=brief.payments.filter(p=>p.years && Object.keys(p.years).length>0).map(p=>p.npi).sort();
  return {
    sources, medicalCapabilities,billingNpis,medicareTransportNpis,transportBilling,medicaidPublishedNpis,
    namedMedicalRoles:roles.length, resolvedMedicalRoles:roles.filter(r=>Boolean(r.person.npi)).length,
    namedLeadership: Boolean(evidence?.contacts?.some(c=>c.name?.trim() && c.role?.trim())),
    structuredClinicalMeasures:quality.filter(q=>q.clinicalObservation?.scope==='provider').map(q=>({
      id:q.clinicalObservation!.measureId,kind:q.clinicalObservation!.kind,
      numerator:q.clinicalObservation!.numerator,denominator:q.clinicalObservation!.denominator,
      reportingPeriod:q.reportingPeriod ?? null,cohort:q.clinicalObservation!.cohort,
      sourceDate:q.source.date,sourceUrl:q.source.url,
    })),
    sourcedCurrentDeviceRows:equipment.filter(e=>e.status==='In service reported' &&
      e.manufacturer?.trim() && e.model?.trim() && Number.isFinite(e.quantity) &&
      e.quantity!>0 && e.source.url && e.source.date).length,
    datedInventoryObservationRows:equipment.filter(e=>e.status==='In service reported' &&
      e.manufacturer?.trim() && e.model?.trim() && Number.isFinite(e.quantity) &&
      e.quantity!>0 && e.owner?.trim() && e.deployment?.trim() &&
      /^\d{4}-\d{2}-\d{2}$/.test(e.source.date) && e.source.url).length,
  };
}
