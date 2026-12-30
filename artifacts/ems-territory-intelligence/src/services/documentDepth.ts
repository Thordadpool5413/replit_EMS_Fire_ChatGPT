import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import type {loadLicenseContacts} from './departmentBrief';
import {departmentAliases, profileSourceKey} from './departmentIdentity';
import {FLORIDA_EMS_ROSTER_URL, isIsoDate} from './floridaEmsRoster';
import type {PublicProviderProfile} from './publicProviderProfile';
import type {DepthFact} from './retainedDepth';

type ContactEdition = Awaited<ReturnType<typeof loadLicenseContacts>>;

// The license contact column also contains billing contacts, owners, and
// truncated titles. Only explicit operations and fire/EMS leadership roles
// qualify. Neither the license phone nor its email list identifies a person.
const operationalTitles = new Set([
  'Fire Chief', 'Interim Fire Chief', 'Fire And Rescue Chief', 'Fire Rescue Chief',
  'Chief Of Fire Rescue', 'Chief Of Rescue', 'Rescue Chief', 'Deputy Fire Chief',
  'Assistant Fire Chief', 'Asst. Fire Chief', 'Division Fire Chief', 'Training Chief',
  'Chief Of Training', 'Ems Chief', 'Chief Of Ems', 'Ems Director', 'Director Of Ems',
  'Ems Manager', 'Ems Commander', 'Division Chief Of Ems', 'Division Chief Ems',
  'Div. Chief Of Ems', 'Ems Division Chief', 'Assistant Chief Of Ems',
  'Deputy Chief Of Ems', 'Asst. Fire Chief Of Ems', 'Battalion Chief Of Ems',
  'Ems Battalion Chief', 'Battalion Chief - Ems', 'District Chief Of Ems',
  'Division Chief Of Rescue', 'Ems/Fire Operations Chief', 'Director Of Operations',
  'Dir. Of Medical Operations', 'Operations Manager', 'Operations Mgr.',
  'Operations Supervisor', 'Chief Operating Officer', 'Chief Operations Officer',
  'Nurse Operations Manager', 'Clinical Ops Manager', 'Medical Transport Manager',
  'Dep. Health/Ems Director', 'Div. Chief Ems, Health', 'Assist Fire Chief', 'Ems Officer',
]);

function rosterFacts(profile: PublicProviderProfile, edition: ContactEdition): DepthFact[] {
  const id = profile.identity;
  if (!id || id.sourceName !== 'State EMS' || id.identifierKind !== 'license' ||
      id.stateCode !== 'FL' || id.headquartersState !== 'FL' || !/^\d+$/.test(id.identifier) ||
      profile.registryKey !== 'STATE-EMS:FL:license:' + id.identifier ||
      id.sourceUrl !== FLORIDA_EMS_ROSTER_URL || profile.source?.url !== id.sourceUrl ||
      !profile.source.name?.trim() || profile.source.date !== edition.sourceDate ||
      id.sourceDate !== edition.sourceDate || !isIsoDate(edition.sourceDate)) return [];
  const row = edition.records?.[id.identifier];
  if (!row || !Number.isSafeInteger(row.sourcePage) || row.sourcePage <= 0 ||
      typeof row.rosterContact !== 'string') return [];
  // One explicit division title contains a comma. Require the entire title,
  // including any trailing text, to be in the reviewed set.
  const [name, ...title] = row.rosterContact.trim().split(/,\s*/);
  const role = title.join(', ');
  if (!operationalTitles.has(role) ||
      !/^[\p{L}][\p{L}.'’"()-]*(?: [\p{L}.'’"()-]+)+$/u.test(name) ||
      /\b(?:unknown|unavailable|vacant|pending|unassigned|not reported)\b/i.test(name)) return [];

  const source = {
    label: profile.source.name + ' · p. ' + row.sourcePage,
    url: id.sourceUrl + '#page=' + row.sourcePage,
    date: edition.sourceDate,
  };
  const scope = 'FL license ' + id.identifier + ' · roster contact only · ' + name + ' · ' + role;
  return [
    {key:'leadership.leader', value:name, scope, source},
    {key:'leadership.role', value:role, scope, source},
  ];
}

const coralDepartment = 'Coral Springs-Parkland Fire Department';
// Reviewed against research/sources/followup-coral.md. Keep the retained
// document version, month precision and each individual role together.
function coralFacts(): DepthFact[] {
  const facts: DepthFact[] = [];
  const source = {
    label: coralDepartment + ' annual report',
    date: 'FY2025',
    url: 'https://www.coralsprings.gov/files/content/public/v/82/government/departments/fire-department/fd-annual-report-2025-final__20260114.pdf',
  };
  const add = (key: string, value: string, scope: string) => facts.push({key, value, scope, source});
  const leader = (name: string, role: string, authority?: string, appointment?: string, email?: string) => {
    const scope = name + ' · ' + role;
    add('leadership.leader', name, scope);
    add('leadership.role', role, scope);
    if (authority) add('leadership.authority', authority, scope);
    if (appointment) add('leadership.effective', appointment, scope + ' · appointment month');
    if (email) add('leadership.contact', email, scope);
  };
  leader('John Whalen', 'Fire Chief');
  leader('Jason Gonzalez', 'Deputy Chief of Operations',
    'Fire suppression, EMS, community paramedics and in-service training',
    'August 2024', 'jgonzalez@coralsprings.gov');
  leader('Michael Moser', 'Deputy Fire Chief',
    'Community risk reduction, regional public safety institute and support services',
    'February 2020', 'mmoser@coralsprings.gov');
  leader('John Barry', 'Division Chief of EMS and Training',
    'Equipment, training and EMS and fire regulatory compliance');
  leader('Patrick Staab', 'Battalion Chief of EMS',
    'EMS protocols, QA/QI, billing compliance, research, equipment oversight and hospital liaison');
  leader('Anthony Gonzalez', 'Battalion Chief of Training',
    'Department-wide training, standards and field training officers');
  // The retirement is a separate historical observation, never a current contact.
  add('leadership.through', 'February 2025', 'Scott Nebrasky · Battalion Chief · retirement month');

  // Station 80 is explicitly described as the base of the shift's Battalion
  // Chief. Directory entries and apparatus names alone cannot prove staffing.
  const station = 'Station 80 · 2825 Coral Springs Drive, Coral Springs, FL';
  add('operator.operator', coralDepartment, station + ' · shift Battalion Chief');
  add('operator.site', station, coralDepartment + ' · shift Battalion Chief');
  add('operations.area', 'Coral Springs and Parkland, FL', 'Operations Division · emergency response');

  // Staff responsibilities do not establish a delegated spending limit.
  const purchasing = 'Fire Administration · Fiscal and Procurement team · approval powers unverified';
  for (const [name, role] of [
    ['Robin MacDonald', 'Fiscal and Procurement Coordinator'],
    ['Lisa Weiss', 'Fiscal and Procurement Assistant'],
  ]) {
    add('purchasing.contact', name, role + ' · ' + purchasing);
  }
  add('purchasing.scope', 'Department budget and purchasing administration', purchasing);
  return facts;
}

export function documentDepth(
  ref: ProviderProfileRef, records: PublicProviderProfile[], contactEdition?: ContactEdition,
): DepthFact[] {
  if (ref.state !== 'FL' || !(ref.source === 'state-ems' && /^\d+$/.test(ref.id) ||
      ref.source === 'registry' && /^(usfa:FL:|nppes:)/.test(ref.id))) return [];
  const key = profileSourceKey(ref);
  const unique = (key: string) => {
    const matches = records.filter(p => p.registryKey === key);
    return matches.length === 1 && matches[0].stateCode === ref.state ? matches[0] : undefined;
  };
  const primary = unique(key);
  if (!primary) return [];
  const facts = key === 'FDID:FL:10151' && primary.name === coralDepartment ? coralFacts() : [];
  if (!contactEdition) return facts;
  for (const license of new Set([key, ...departmentAliases(ref.state, key)])) {
    if (!license.startsWith('STATE-EMS:FL:license:')) continue;
    const record = unique(license);
    if (record) facts.push(...rosterFacts(record, contactEdition));
  }
  return facts;
}
