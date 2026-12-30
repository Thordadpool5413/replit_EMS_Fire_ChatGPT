import {documentDepth} from './documentDepth';
import {archivedContactRegistryUrl,providerContactReviewText} from './professionalContacts';
import {qualifyProviderOpportunities,qualificationText,commercialLabels} from './opportunityQualification';
import {authorityLinkText,providerAuthorityLinks} from './procurementAuthorityInventory';
import {purchasingLifecycleFacts} from './purchasingLifecycleResolution';
import {capitalProjectFacts} from './equipmentCapitalPlanning';
import {equipmentQuantityLabel} from './equipmentAssetLifecycle';
import {reviewedProviderGeography} from './reviewedProviderGeography';
import displayMapping from '../../../../DATA_DISPLAY_MAPPING.json';
import { reconcileProviderEvidence } from './reconcileProviderEvidence';
import { departmentAliases, departmentProfile, profileSourceKey } from './departmentIdentity';
import type { ProviderProfileRef } from '../navigation/providerProfileUrl';
import {
  findProviderEvidenceByConfirmedKeys,
  linkedBillingOrganization,
  type DepartmentMetric,
  type ProviderEquipmentEvidence,
  type ProviderFundingEvidence,
} from '../data/providerProfileEvidence';
import { formatProviderMetric, providerEquipmentLabels, fundingTerms, providerCurrency } from './providerCardIntelligence';
import { loadUsfaProfileOperations } from './usfaProfileOperations';
import { loadNerisIncidentMetrics } from './nerisIncidentSummaries';
import { loadNerisDepartmentFacts } from './nerisDepartmentFacts';
import { loadPublicProviderProfile, type PublicProviderProfile } from './publicProviderProfile';
import {loadRetainedMedicaidYears} from './retainedOrganizationBilling';
import { publishedCmsTransportUnits, loadMedicareSnapshot } from './cmsAmbulanceEvidence';
import { loadFloridaRoster } from './floridaEmsRoster';
import type { BillingIdentityLink } from './providerBillingIdentity';

export type FactKind =
  | 'equipment'
  | 'funding'
  | 'procurement'
  | 'quality'
  | 'operations'
  | 'stations'
  | 'staff'
  | 'service'
  | 'people'
  | 'claims'
  | 'license'
  | 'identity';
export type BriefFact = { kind: FactKind; label: string; value: string; note?: string; source: string };
export type DepartmentContact = {
  agency: string;
  state: string;
  label: string;
  date: string;
  phone?: string;
  fax?: string;
  website?: string;
  organization?: string;
  emergencyManagement?: string;
  mailing?: string;
  licenses?: string[];
  /** Original organization-directory fields; an alternate name or taxonomy is
   * not an operating identity, service level, or current license. */
  reportedOtherName?: string;
  reportedOtherNameTypeCode?: string;
  reportedTaxonomyCodes?: string[];
  registryLastUpdated?: string;
};
/** Public organization directory observations, independent of a provider route. */
export type ArchivedContactObservation = {
  sourceKey:string;
  sourceKind:'usfa'|'nppes';
  sourceUrl:string;
  contact:DepartmentContact;
};
export function archivedContactObservation(sourceKey:string,contact:DepartmentContact):ArchivedContactObservation {
  const sourceUrl=archivedContactRegistryUrl(sourceKey,contact.state,contact.label);
  if(!sourceUrl)throw Error('Unexpected public organization contact source '+sourceKey);
  return {sourceKey,sourceKind:sourceKey.startsWith('FDID:')?'usfa':'nppes',sourceUrl,contact:{...contact}};
}
/** Same retained source locator as the national ledger. No additional identity matching. */
export function bindArchivedContact<B extends boolean>(sourceKey:string,contact:DepartmentContact,billingOnly:B){
  if(billingOnly&&!sourceKey.startsWith('NPI:'))throw Error('Billing contact requires an NPI source');
  return {...contact,key:sourceKey,sourceUrl:archivedContactObservation(sourceKey,contact).sourceUrl,billingOnly};
}
export type RosterContact = {
  sourcePage: number;
  rosterContact?: string;
  phone?: string;
  emails?: string[];
};
const fileCache = new Map<string, Promise<unknown>>();
function snapshot<T>(path: string): Promise<T> {
  let pending = fileCache.get(path);
  if (!pending) {
    pending = fetch((import.meta.env?.BASE_URL ?? '/') + path, { signal: AbortSignal.timeout(20000) })
      .then(async (r) => {
        if (!r.ok) throw Error('Snapshot unavailable');
        return r.json();
      })
      .catch((error) => {
        fileCache.delete(path);
        throw error;
      });
    fileCache.set(path, pending);
  }
  return pending as Promise<T>;
}

export async function loadLicenseContacts() {
  const [data, roster] = await Promise.all([
    snapshot<{ sourceDate: string; records: Record<string, RosterContact> }>(
      'registry/state-ems/FL-contacts.json',
    ),
    loadFloridaRoster(),
  ]);
  if (data.sourceDate !== roster.sourceDate) throw Error('License and contact editions differ');
  return data;
}

export function sourceRef(state: string, key: string): ProviderProfileRef | undefined {
  if (key.startsWith('FDID:' + state + ':')) return { source:'registry', state, id:'usfa:' + key.slice(5) };
  if (key.startsWith('NPI:')) return { source: 'registry', state, id: 'nppes:' + key.slice(4) };
  if (key.startsWith('NERIS:')) return { source: 'neris', state, id: key.slice(6) };
  if (key.startsWith('STATE-EMS:')) return { source: 'state-ems', state, id: key.split(':')[3] };
  if (key.startsWith('TX-DSHS:') || key.startsWith('NY-WREMSCO:'))
    return { source: 'regional-ems', state, id: key };
  return undefined;
}

export const factSection: Record<FactKind, string> = displayMapping.factSections;
// NUCC ambulance taxonomy group, as registered by the organization in NPPES.
const ambulanceTaxonomies: Record<string, string> = {
  '341600000X': 'Ambulance',
  '3416A0800X': 'Air ambulance',
  '3416L0300X': 'Land ambulance',
  '3416S0300X': 'Water ambulance',
};
const levels: Record<string, string> = {
  'ALS/T': 'ALS transport',
  'ALS/N': 'ALS nontransport',
  'BLS/T': 'BLS transport',
  'BLS/N': 'BLS nontransport',
};
export const billingYears = loadRetainedMedicaidYears;
const money = (value: number) =>
  providerCurrency.format(value);
export async function loadDepartmentBrief(input: ProviderProfileRef) {
  const ref = departmentProfile(input),
    key = profileSourceKey(ref);
  const keys = [key, ...departmentAliases(ref.state, key)];
  const localEvidence = findProviderEvidenceByConfirmedKeys(keys);
  const unavailable = new Set<string>();
  async function read<T>(label: string, task: Promise<T>): Promise<T | undefined> {
    try {
      return await task;
    } catch {
      unavailable.add(label);
      return undefined;
    }
  }
  const refs = [ref, ...keys.slice(1).flatMap((k) => sourceRef(ref.state, k) ?? [])];
  const npis = new Set(keys.filter((k) => k.startsWith('NPI:')).map((k) => k.slice(4)));
  const explicitBillingId = linkedBillingOrganization(key, localEvidence);
  if (explicitBillingId) npis.add(explicitBillingId);
  const [profiles, ops, contactEdition, awardEdition, contactsByKey, incidentEdition, billingLinkIndex, nerisActivity, nerisDepartmentFacts] = await Promise.all([
    Promise.all(refs.map((r) => read(r.source, loadPublicProviderProfile(r)))),
    key.startsWith('FDID:') ? read('USFA staffing', loadUsfaProfileOperations(ref.state, key)) : undefined,
    keys.some((k) => k.startsWith('STATE-EMS:FL:license:'))
      ? read('Florida license contacts', loadLicenseContacts())
      : undefined,
    read('Department awards', snapshot<{byProvider:Record<string,ProviderFundingEvidence[]>;counters:{checked:string;grantRows:number;firstFiscalYear?:number;lastFiscalYear?:number;afg?:{sourceRows:number;attachedRows:number;ambiguousRows:number;unmatchedRows:number;profileCount:number;firstFiscalYear:number;lastFiscalYear:number};stateGrantRows?:number;contractRows:number;matched:number;ambiguous:number;unmatched:number;contractCoverage:string;publicAssistance?:{sourceRows:number;eligibleAndObligatedRows:number;attachedRows:number;ambiguousRows:number;unmatchedRows:number;profileCount:number}};stateEms?:{counters:{rows:number;attached:number;reviewCandidates:number;duplicates:number}}}>('data/providers/awards-'+ref.state+'.json')),
    read(
      'Directory contacts',
      snapshot<Record<string, DepartmentContact>>('data/providers/contacts-' + ref.state + '.json'),
    ),
    key.startsWith('FDID:') ? read('NFIRS incident reports',
      snapshot<Record<string, [number, number]>>('data/providers/nfirs-' + ref.state + '.json')) : undefined,
    read('NPPES identity links', snapshot<Record<string, BillingIdentityLink>>('data/providers/billing-links-' + ref.state + '.json')),
    keys.some((k) => k.startsWith('NERIS:')) ? read('NERIS incident summaries', loadNerisIncidentMetrics(ref.state, keys)) : undefined,
    keys.some((k) => k.startsWith('NERIS:')) ? read('NERIS department facts', loadNerisDepartmentFacts(ref.state, keys)) : undefined,
  ]);
  const billingLink = explicitBillingId ? undefined : billingLinkIndex?.[key];
  if (billingLink) npis.add(billingLink.npi);
  const [payments, medicare] = await Promise.all([
    Promise.all(
      [...npis].map(async (npi) => ({ npi, years: await read('Medicaid payments', billingYears(npi)) })),
    ),
    Promise.all([...npis].map((npi) => read('Original Medicare billing', loadMedicareSnapshot(npi)))),
  ]);
  // Operating contacts and linked billing organization contacts are different
  // evidence scopes. Keep the existing operational brief population comparable.
  const contacts=keys.flatMap(k=>contactsByKey?.[k]?.state===ref.state?[bindArchivedContact(k,contactsByKey[k],false)]:[]);
  const operationalContactKeys=new Set(contacts.map(c=>c.key));
  const billingContacts=[...npis].map(npi=>'NPI:'+npi).filter(k=>!operationalContactKeys.has(k)).flatMap(k=>contactsByKey?.[k]?[bindArchivedContact(k,contactsByKey[k],true)]:[]);
  const records = profiles.filter((p): p is PublicProviderProfile => !!p);
  const awards=awardEdition?.byProvider[key]??[];
  const activity = incidentEdition?.[key.slice(8)];
  const incidentSource = {
    label: 'USFA NFIRS Public Data Release Lite · ' + key.replace(/^FDID:/, 'FDID '),
    date: '2024',
    url: 'https://www.arcgis.com/home/item.html?id=ae24acbfd250480b9ae36377218229d8',
  };
  const incidentNative = {
    kind: 'nfirs-2024' as const, nativeKey: key, jurisdiction: ref.state,
    reportingYear: 2024 as const, shard: 'data/providers/nfirs-' + ref.state + '.json',
  };
  const publicActivity: DepartmentMetric[] = activity ? [
    {
      label: 'NFIRS primary incident reports', value: activity[0], reportingPeriod: '2024', source: incidentSource,
      nativeOperationalSource: {...incidentNative, primaryReports: activity[0]},
      context: 'Submitted primary records from the USFA public release. Participation and reporting completeness vary by department.',
    },
    {
      label: 'NFIRS rescue and EMS incident reports', value: activity[1], reportingPeriod: '2024', source: incidentSource,
      nativeOperationalSource: {...incidentNative, rescueEmsReports: activity[1]},
      context: 'Reported incident types in the NFIRS 300 series. Counts reflect reporting participation and cover rescue and EMS incidents.',
    },
  ] : [];
  const evidence = reconcileProviderEvidence([
    ...(localEvidence ? [localEvidence] : []),
    ...(awards.length || publicActivity.length || nerisActivity?.length || nerisDepartmentFacts?.metrics.length || nerisDepartmentFacts?.capabilities.length ? [{
      registryKey: localEvidence?.registryKey ?? key, registryName: records[0]?.name ?? key,
      funding: awards, operations: [...publicActivity, ...(nerisActivity ?? []), ...(nerisDepartmentFacts?.metrics ?? [])],
      serviceCapabilities: nerisDepartmentFacts?.capabilities,
    }] : []),
  ]);
  const facts: BriefFact[] = [];
  if (billingLink)
    facts.push({
      kind: 'service',
      label: 'Matched NPPES billing identity',
      value: 'NPI ' + billingLink.npi,
      note: billingLink.matchBasis + '. CMS billing figures remain scoped to this NPI.',
      source: 'CMS NPPES organization registry',
    });
  const metric = (kind: FactKind, m: DepartmentMetric) =>
    facts.push({
      kind,
      label: m.label,
      value: formatProviderMetric(m),
      note: m.context,
      source: [m.source.label, m.reportingPeriod || m.source.date].filter(Boolean).join(' · '),
    });
  const equipmentStatusOrder = {
    'In service reported': 0,
    'Purchase documented': 1,
    'Documented historically': 1,
    'Service agreement': 2,
    'Purchase approved': 3,
    'Proposed purchase': 4,
  };
  const equipmentDate = (unit: ProviderEquipmentEvidence) =>
    (unit.lastPurchasedOn ?? unit.acquiredOn ?? unit.paidOn ?? unit.approvedOn ?? unit.source.date)
      .match(/\d{4}(?:-\d{2}){0,2}/)?.[0] ?? '';
  const equipment = [...(evidence?.equipment ?? [])].sort((a, b) =>
    equipmentStatusOrder[a.status] - equipmentStatusOrder[b.status] || equipmentDate(b).localeCompare(equipmentDate(a)),
  );
  for (const unit of equipment)
    facts.push({
      kind: 'equipment',
      label: providerEquipmentLabels[unit.category] + ' · ' + unit.status,
      value:
        [unit.manufacturer ?? unit.brand, unit.model].filter(Boolean).join(' ') || providerEquipmentLabels[unit.category],
      note: [
        equipmentQuantityLabel(unit),
        unit.supplier && 'Supplier ' + unit.supplier,
        unit.lastPurchasedOn && 'Purchased ' + unit.lastPurchasedOn,
        unit.deployment,
      ]
        .filter(Boolean)
        .join(' · '),
      source: unit.source.label + ' · ' + unit.source.date,
    });
  for(const q of qualifyProviderOpportunities(evidence?.equipment??[]))if(q.projectId)facts.push({kind:'procurement',label:commercialLabels[q.outcome]+' · '+q.projectId,value:qualificationText(q),source:q.sources.map(s=>s.label+' · '+s.date+' · '+s.url).join(' | ')});
  for(const l of providerAuthorityLinks(evidence))facts.push({kind:'procurement',label:l.name,value:authorityLinkText(l),source:l.source.label+' · '+l.source.date+' · '+l.source.url});
  for(const fact of purchasingLifecycleFacts(evidence))facts.push({kind:'procurement',label:fact.projectId+' · lifecycle',value:fact.detail,source:fact.source.label+' · '+fact.source.date+' · '+fact.source.url});
  for(const p of capitalProjectFacts(evidence?.equipment??[]))facts.push({kind:'procurement',label:p.label,value:p.detail,source:p.source.label+' · '+p.source.date+' · '+p.source.url});
  for (const fund of evidence?.funding ?? [])
    facts.push({
      kind: 'funding',
      label: fund.title,
      value: fund.amount != null ? money(fund.amount) : fund.status,
      note: [fund.status, fundingTerms(fund)].filter(Boolean).join(' · '),
      source: fund.source.label + ' · ' + fund.source.date + ' · ' + fund.source.url,
    });
  for (const m of evidence?.quality ?? []) metric('quality', m);
  for (const event of evidence?.procurement ?? []) facts.push({
    kind: 'procurement', label: event.title, value: money(event.amount),
    note: [event.status, event.amountBasis, event.eventDate, event.supplier && 'Supplier ' + event.supplier,
      event.endsOn && 'Reported end ' + event.endsOn, 'Not additive to related funding records'].filter(Boolean).join(' · '),
    source: event.source.label + ' · ' + event.source.date,
  });
  for (const m of evidence?.operations ?? []) metric('operations', m);
  for (const capability of evidence?.serviceCapabilities ?? []) facts.push({
    kind: 'service', label: capability.label, value: capability.value,
    source: capability.source.label + ' · ' + capability.source.date,
  });
  for (const value of [...evidence?.billing??[],...evidence?.payerMix??[],...evidence?.billingDenials??[]]) metric('claims', value);
  for (const oversight of evidence?.medicalOversight ?? [])
    facts.push({
      kind: 'people',
      label: oversight.role,
      value: oversight.person.name,
      note: [oversight.scope, 'Observed ' + oversight.observedOn].join(' · '),
      source: oversight.source.label + ' · ' + oversight.source.date,
    });
  for (const person of evidence?.contacts ?? [])
    facts.push({
      kind: 'people',
      label: person.role,
      value: person.name || person.phone || person.email || person.role,
      note: [person.phone, person.email, providerContactReviewText(person)].filter(Boolean).join(' · '),
      source: person.source.label + ' · ' + person.source.date,
    });
  for (const p of records) {
    const source = [p.source.name, p.source.date].filter(Boolean).join(' · ');
    if (p.identity?.serviceLevel && p.identity.serviceLevel !== 'None')
      facts.push({
        kind: 'service',
        label: 'Reported service level',
        value: levels[p.identity.serviceLevel] ?? p.identity.serviceLevel,
        source,
      });
    if (p.reportedStationCount != null)
      facts.push({
        kind: 'stations',
        label: 'Reported stations',
        value: p.reportedStationCount.toLocaleString(),
        note: 'Source-reported station count. This figure does not establish staffed locations or equipment quantities.',
        source,
      });
    if (p.identity?.licenseExpiresAt)
      facts.push({
        kind: 'license',
        label: 'License expiration',
        value: p.identity.licenseExpiresAt,
        note: p.identifier,
        source,
      });
    const npi = p.registryFields?.find((f) => f.label === 'Registered taxonomies')?.value;
    if (npi)
      facts.push({
        kind: 'service',
        label: 'Registered ambulance taxonomy',
        value: npi
          .split(', ')
          .filter((code) => code.startsWith('3416'))
          .map((code) => ambulanceTaxonomies[code] || code)
          .join(' · '),
        source: 'CMS NPPES · ' + p.source.date,
      });
    if (p.registryFields?.some((f) => f.label === 'Roster status'))
      facts.push({
        kind: 'license',
        label: 'License status',
        value: p.registryFields.find((f) => f.label === 'Roster status')!.value,
        note: p.registryFields.find((f) => f.label === 'License type')?.value,
        source,
      });
    if (p.identity?.sourceName === 'State EMS' && p.stateCode === 'FL') {
      const contact = contactEdition?.records[p.identity.identifier];
      if (contact)
        facts.push({
          kind: 'people',
          label: 'EMS license contact',
          value: contact.rosterContact || contact.phone || contact.emails?.[0] || p.identifier,
          note: [contact.phone, ...(contact.emails ?? [])].filter(Boolean).join(' · '),
          source,
        });
    }
  }
  const staffing = ops?.metrics.filter((m) => m.label.includes('firefighters')) ?? [];
  if (ops) {
    const stations = ops.metrics.find((m) => m.label === 'Fire stations');
    if (stations && !facts.some((f) => f.kind === 'stations'))
      facts.push({
        kind: 'stations',
        label: 'Reported stations',
        value: stations.value.toLocaleString(),
        note: 'USFA department count. Individual historical station records are shown separately.',
        source: 'USFA · ' + ops.retrievedAt,
      });
    if (staffing.length === 3)
      facts.push({
        kind: 'staff',
        label: 'Reported firefighters',
        value: staffing.reduce((n, row) => n + row.value, 0).toLocaleString(),
        note: ops.departmentType ?? undefined,
        source: 'USFA · ' + ops.retrievedAt,
      });
  }
  for (const edition of medicare) {
    if (!edition) continue;
    const transportUnits=publishedCmsTransportUnits(edition.rows);
    if(transportUnits!==undefined)facts.push({
      kind: 'claims',
      label: 'Original Medicare ambulance transport service units',
      value: transportUnits.toLocaleString(),
      note: 'Published transport codes · Billing NPI ' + edition.npi,
      source: 'CMS Part B · ' + edition.reportingYear,
    });
  }
  for (const pay of payments) {
    const annual = Object.entries(pay.years ?? {}).sort(([a], [b]) => b.localeCompare(a))[0];
    if (annual)
      facts.push({
        kind: 'claims',
        label: 'Medicaid & CHIP claim lines',
        value: annual[1][0].toLocaleString(),
        note: money(annual[1][1] / 100) + ' reported paid · Billing NPI ' + pay.npi,
        source: 'HHS · ' + annual[0],
      });
  }
  for (const c of contacts) {
    if (c.phone)
      facts.push({
        kind: 'people',
        label: c.key.startsWith('FDID:') ? 'Headquarters phone' : 'Practice location phone',
        value: c.phone,
        note: c.agency,
        source: c.label + ' · ' + c.date,
      });
  }
  const primary = records[0];
  if (primary)
    facts.push({
      kind: 'identity',
      label: 'Registry identifier',
      value: primary.identifier,
      source: primary.source.name,
      note: primary.source.date ?? undefined,
    });
  return { documents: documentDepth(ref,records,contactEdition), geographyCandidates: reviewedProviderGeography(ref), facts, records, contacts, billingContacts, ops, staffing, payments, medicare, billingLink, publicActivity, nerisActivity, ...(nerisDepartmentFacts?.native ? {nerisDepartmentNative: nerisDepartmentFacts.native} : {}), evidence, evidenceRegistryKey: localEvidence?.registryKey, awards, awardCoverage:awardEdition?.counters, publicAssistanceCoverage:awardEdition?.counters.publicAssistance, stateEmsCoverage:awardEdition?.stateEms?.counters, unavailable: [...unavailable] };
}
