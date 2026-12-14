/** Suppress facility, government parent and supplier listings unless the source identifies an operating service. */
export function unrelatedProviderName(name) {
  return /\b(?:hospitals?|clinics?|medical cent(?:er|re)|health systems?|holdings?|nursing homes?|schools?|universit(?:y|ies)|police|sheriff|dentist|pharmacy|training|supply|equipment)\b/i.test(name) && !hasProviderServiceName(name);
}
/** A billing organization's legal name alone can identify a parent or facility.
 * Use a named operating service for the public directory. USFA has its own
 * department identifiers and does not need this name-based fallback.
 */
export function hasProviderServiceName(name) {
  const service = name.replace(/\bE\.M\.S\.?/gi, 'EMS');
  return /\b(?:ambulances?|EMS|emergency medical services?|emergency medical transport(?:ation)?|fire(?:fighters?|\s+(?:and\s+)?(?:rescue|department|district|protection|company|brigade|emergency))|rescue (?:squad|service|department)|paramedic(?:s| services?)?)\b/i.test(service)
    && !/\b(?:equipment|manufacturing|consulting|academy|training center|supply|billing services?)\b/i.test(service);
}

/** Individually verified operating service whose registered name is outside the
 * generic service-name vocabulary. Never admit a parent or another NPI by name.
 * 2026-12-09: retained VA NPPES 1295723658, active 3416L0300X, Abingdon;
 * retained Q4 PECOS O20110221000388 and RSAF MT-C01/06-26:item-1;
 * provider's EMS description and exact retained 237 Park St SE address:
 * https://wclsc.com/ and https://wclsc.com/contact/
 * VDH agency 00209: https://www.vdh.virginia.gov/content/uploads/sites/23/EMS-Agency-Data-Quality-Report-March-2026.pdf
 * This review establishes an operating identity, not current licensure, service
 * scope, equipment ownership or a new commercial opportunity. */
// Idaho: NPPES 1871717272, active 3416L0300X, 611 Clinic Rd, Challis.
// The provider describes its district-operated 911 BLS ambulance service at
// https://cahcinc.com/ambulance-services/; the FY2027 EMSAVE award identifies the
// same district. Permit this exact EMS identity only, not other hospitals.
// https://npiregistry.cms.hhs.gov/provider-view/1871717272
export function isReviewedNamedRescueOperator(state, npi, legalName) {
  if (typeof legalName !== 'string') return false;
  const name = legalName.trim().toUpperCase();
  return (state === 'VA' && npi === '1295723658' && name === 'WASHINGTON COUNTY LIFE SAVING CREW INC') ||
    (state === 'ID' && npi === '1871717272' && name === 'NORTH CUSTER HOSPITAL DISTRICT');
}

/** Shared eligibility for stored accounts entering the app or the agency API. */
export function isAgencyOperator(record) {
  const name = String(record.name ?? '');
  const native = record.registryIdentity ?? {};
  // A facility-name exclusion must not hide an individually corroborated,
  // active EMS identity. Both the native and display names must agree.
  if (native.sourceName === 'NPPES' && !native.deactivatedAt &&
      isReviewedNamedRescueOperator(native.stateCode, native.identifier, native.name) &&
      isReviewedNamedRescueOperator(native.stateCode, native.identifier, name)) return true;
  if (unrelatedProviderName(name)) return false;
  if (native.sourceName === 'USFA NFDR' || native.sourceName === 'NERIS') return true;
  if (hasProviderServiceName(name)) return true;
  if (native.sourceName === 'NPPES') return false;
  return /\b(?:fire|EMS|ambulance|paramedics?)\b/i.test(String(record.agencyType ?? '')) ||
    (native.sourceName === 'State EMS' && !!native.serviceLevel && native.serviceLevel !== 'None');
}
