import type { ProviderContact, ProviderEvidence } from './providerProfileEvidence';
import retained from '../../../../research/leadership/municipal-leadership-2026-11-25.json' with { type: 'json' };

// These are the five already-mapped native provider relationships. The retained
// research file is not a crosswalk; do not use an organization-name match to
// establish any new provider relationship.
const bindings = [
  { state: 'FL', city: 'Orlando', organization: 'Orlando Fire Department', registryKey: 'FDID:FL:07212', registryName: 'Orlando Fire Department', label: 'Orlando Fire Department official directory' },
  { state: 'FL', city: 'Tampa', organization: 'Tampa Fire Rescue', registryKey: 'FDID:FL:03072', registryName: 'Tampa Fire Rescue', label: 'Tampa Fire Rescue official directory' },
  { state: 'TX', city: 'Houston', organization: 'Houston Fire Department', registryKey: 'FDID:TX:KA926', registryName: 'Houston Fire Department', label: 'Houston Fire Department official directory' },
  { state: 'PA', city: 'Philadelphia', organization: 'Philadelphia Fire Department', registryKey: 'FDID:PA:51001', registryName: 'Philadelphia Fire Department', label: 'Philadelphia Fire Department official directory' },
  { state: 'TX', city: 'Dallas', organization: 'Dallas Fire-Rescue', registryKey: 'FDID:TX:DH807', registryName: 'Dallas Fire Department', label: 'Dallas Fire-Rescue official directory' },
] as const;

export const publicDepartmentLeadership: ProviderEvidence[] = bindings.map(binding => {
  const groups = retained.groups.filter(group => group.state === binding.state && group.city === binding.city && group.organization === binding.organization);
  if (groups.length !== 1) throw new Error('Missing or ambiguous retained leadership group: ' + binding.registryKey);
  const group = groups[0];
  const source = (url: string) => ({ label: binding.label, date: retained.reviewedOn, url });
  const contacts: ProviderContact[] = group.contacts.map(contact => {
    if (contact.authority !== 'not-established' || contact.endUserValidationRequired !== true) {
      throw new Error('Unexpected retained contact authority or validation status: ' + binding.registryKey);
    }
    return {
      name: contact.name,
      role: contact.title,
      ...(contact.professionalPhone ? { phone: contact.professionalPhone } : {}),
      ...(contact.professionalEmail ? { email: contact.professionalEmail } : {}),
      ...(contact.corroborationUrl ? { corroborationUrl: contact.corroborationUrl } : {}),
      authority: contact.authority,
      endUserValidationRequired: contact.endUserValidationRequired,
      source: source(contact.sourceUrl),
    };
  });
  // Department office channels are not personal contact details.
  if (group.departmentPhone && group.departmentPhoneSource) contacts.push({
    role: 'Department office', phone: group.departmentPhone, source: source(group.departmentPhoneSource),
  });
  return { registryKey: binding.registryKey, registryName: binding.registryName, contacts };
});
