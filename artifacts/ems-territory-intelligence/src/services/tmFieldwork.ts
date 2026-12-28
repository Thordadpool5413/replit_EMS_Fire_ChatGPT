import type { TmProfileField } from './tmProfile';
import type { Agency } from '../types';
import coverageReport from '../../../../DATA_COVERAGE_REPORT.json';
import {
  EMPTY_TM_PROFILE,
  stableTmSnapshot,
  validateTmProfile,
  type TmProfileData,
  type TmProfileEvent,
} from './tmProfile';

export type TmWorkItemKind = 'due-follow-up' | 'evidence-conflict' | 'phase12-lead' | 'profile-gap';

export interface TmWorklistItem {
  key: string;
  agencyId: string;
  agencyName: string;
  stateCode: string;
  county?: string;
  city?: string;
  kind: TmWorkItemKind;
  gapType: TmProfileField | 'follow-up' | 'conflict';
  title: string;
  whyNow: string;
  question: string;
  dueDate?: string;
  contactName?: string;
  contactRole?: string;
  contactPhone?: string;
  contactEmail?: string;
  hasMapPoint: boolean;
  priority: number;
}

export interface TmCoverageRow {
  field: TmProfileField;
  label: string;
  territory: string;
  numerator: number;
  denominator: number;
  publicEvidenceProfiles: number;
  directoryProfiles: number;
}

export interface TmOverallCoverage {
  verifiedNumerator: number;
  verifiedDenominator: number;
  factualProfiles: number;
  factualDenominator: number;
  directoryProfiles: number;
  directorySnapshotDate: string;
}

export interface TmFieldworkDashboardProps {
  items: TmWorklistItem[];
  coverage: TmCoverageRow[];
  overall: TmOverallCoverage;
  savedAgencies: Agency[];
  directoryStates: string[];
  role: 'viewer' | 'editor';
  territories: string[];
  gapTypes: Array<{ value: string; label: string }>;
  onOpenProvider: (agencyId: string) => void;
  onScheduleFollowUp: (agencyId: string, title: string, question: string) => void;
  onDrillThrough: (territory: string, gapType: string) => void;
}

export interface TmDirectorySnapshot {
  snapshotDate: string;
  nationalProfiles: number;
  nationalEvidence: Record<string, number>;
  states: Record<string, {
    profiles: number;
    evidence: Record<string, number>;
  }>;
}

const directoryEvidenceKeys = [
  'serviceCapabilities',
  'brief.procurement',
  'brief.staff',
  'brief.people',
  'brief.funding',
  'brief.equipment',
  'providerClinicalObservation',
] as const;

const report = coverageReport as unknown as {
  snapshotDate: string;
  national: Record<string, number>;
  states: Record<string, Record<string, number>>;
};

export const TM_DIRECTORY_SNAPSHOT: TmDirectorySnapshot = {
  snapshotDate: report.snapshotDate,
  nationalProfiles: report.national.profiles,
  nationalEvidence: Object.fromEntries(directoryEvidenceKeys.map((key) => [key, report.national[key] ?? 0])),
  states: Object.fromEntries(Object.entries(report.states).map(([state, values]) => [
    state,
    {
      profiles: values.profiles,
      evidence: Object.fromEntries(directoryEvidenceKeys.map((key) => [key, values[key] ?? 0])),
    },
  ])),
};

export const TM_DIRECTORY_STATES = Object.keys(TM_DIRECTORY_SNAPSHOT.states).sort();

export const TM_PROFILE_FIELDS: readonly TmProfileField[] = [
  'operator',
  'agreements',
  'staffing',
  'leaders',
  'grantRecipients',
  'equipment',
  'outcomes',
];

export const TM_GAP_TYPES = [
  { value: 'operator', label: 'Operating provider' },
  { value: 'agreements', label: 'Operator agreements' },
  { value: 'staffing', label: 'Station staffing' },
  { value: 'leaders', label: 'Medical and operational oversight' },
  { value: 'grantRecipients', label: 'Grant recipients' },
  { value: 'equipment', label: 'Fleet and lifecycle' },
  { value: 'outcomes', label: 'Aggregate outcomes' },
  { value: 'follow-up', label: 'Due follow-ups' },
  { value: 'conflict', label: 'Conflicting evidence' },
] as const;

const fieldLabels: Record<TmProfileField, string> = {
  operator: 'Operating provider',
  agreements: 'Operator agreements',
  staffing: 'Station staffing',
  leaders: 'Medical and operational oversight',
  grantRecipients: 'Grant recipients',
  equipment: 'Fleet and lifecycle',
  outcomes: 'Aggregate outcomes',
};

const fieldEvidenceKeys: Record<TmProfileField, string[]> = {
  operator: ['departmentRegistry', 'providerAddress', 'agencyLeadership'],
  agreements: ['operationalVolumeContracts'],
  staffing: ['frontlineApparatusStations', 'apparatusBreakdown', 'stationCount'],
  leaders: ['agencyLeadership', 'decisionMakers'],
  grantRecipients: ['federalGrant'],
  equipment: ['aedFleet', 'defibrillatorBiomedicalFleet', 'verifiedHardware', 'maintenanceContracts'],
  outcomes: ['clinicalOutcomes'],
};

const questions: Record<TmProfileField, string> = {
  operator: 'Which organization currently operates this service, and what source and effective date confirm that relationship?',
  agreements: 'Which operator agreement is active, what are its effective dates, and which source records the term?',
  staffing: 'For the reporting period, how many personnel were assigned to each EMS or fire staffing category, and which units did they staff?',
  leaders: 'Who currently serves as medical director and operational leader, what business contact should the team use, and what are their effective dates?',
  grantRecipients: 'Does the exact award recipient match this provider, and what does the source say about the funded purpose? A grant does not establish equipment ownership.',
  equipment: 'Which equipment models and quantities are owned, leased, shared, deployed or in reserve, and which replacement dates are independently confirmed?',
  outcomes: 'For this measure and cohort, what are the reporting dates, aggregate numerator and denominator? Do not provide patient-level information.',
};

const whyNowCopy: Record<TmProfileField, string> = {
  operator: 'A retained identity or service listing does not establish the current operating relationship.',
  agreements: 'Retained procurement or contract evidence may be historical; confirm the operating agreement and its effective term separately.',
  staffing: 'Retained staffing and station evidence is period-specific and does not identify who crews each current unit.',
  leaders: 'A retained name or title does not establish a current appointment or purchasing authority.',
  grantRecipients: 'An award recipient is not automatically the operating provider, equipment owner or supplier.',
  equipment: 'Historical equipment and award records are not a complete current inventory and do not establish ownership or replacement timing.',
  outcomes: 'Keep the measure, reporting cohort and period together; calculate a rate only from valid counts with a positive denominator.',
};

const publicEvidenceKey: Record<TmProfileField, string> = {
  operator: 'serviceCapabilities',
  agreements: 'brief.procurement',
  staffing: 'brief.staff',
  leaders: 'brief.people',
  grantRecipients: 'brief.funding',
  equipment: 'brief.equipment',
  outcomes: 'providerClinicalObservation',
};

function profileOf(agency: Agency): TmProfileData {
  return agency.workspaceProfile ?? EMPTY_TM_PROFILE;
}

function fieldValue(profile: TmProfileData, field: TmProfileField): unknown {
  return profile[field];
}

function hasReviewedValue(profile: TmProfileData, field: TmProfileField): boolean {
  const value = profile[field] as any;
  switch (field) {
    case 'operator':
      return Boolean(value && value.name?.trim() && value.status !== 'unknown');
    case 'agreements':
      return Array.isArray(value) && value.length > 0 &&
        value.every((item: any) => ['active', 'expired'].includes(item.status));
    case 'staffing':
      return Array.isArray(value) && value.length > 0;
    case 'leaders':
      return Array.isArray(value) &&
        value.some((item: any) => item.role === 'medical-director') &&
        value.some((item: any) => item.role === 'operational-leader');
    case 'grantRecipients':
      return Array.isArray(value) && value.length > 0 &&
        value.every((item: any) => ['confirmed-recipient', 'not-provider'].includes(item.disposition));
    case 'equipment':
      return Array.isArray(value) && value.length > 0;
    case 'outcomes':
      return Array.isArray(value) && value.length > 0 &&
        value.every((item: any) => Number.isSafeInteger(item.numerator) &&
          Number.isSafeInteger(item.denominator) && item.denominator > 0 &&
          item.numerator >= 0 && item.numerator <= item.denominator &&
          typeof item.periodStart === 'string' && typeof item.periodEnd === 'string' &&
          item.periodStart <= item.periodEnd);
  }
}

function latestEvent(agency: Agency, field: TmProfileField): TmProfileEvent | undefined {
  return [...(agency._tmProfileEvents ?? [])]
    .filter((event) => event.field === field)
    .sort((a, b) => b.revision - a.revision || b.verifiedAt.localeCompare(a.verifiedAt))[0];
}

export function isTmFieldVerified(agency: Agency, field: TmProfileField): boolean {
  const profile = profileOf(agency);
  if (validateTmProfile(profile).length > 0 || !hasReviewedValue(profile, field)) return false;
  const event = latestEvent(agency, field);
  return Boolean(event && ['confirm', 'correct'].includes(event.action) &&
    event.valueSnapshot === stableTmSnapshot(fieldValue(profile, field)));
}

type EvidenceSourceLabel = {
  sourceName: string;
  sourcePeriod?: string;
  sourceRecordId?: string;
  sourceUrl?: string;
};

function sourceFor(agency: Agency, field: TmProfileField): EvidenceSourceLabel | undefined {
  const profile = profileOf(agency);
  const value = profile[field] as any;
  if (field === 'operator') return value?.source;
  if (Array.isArray(value)) {
    const source = value.find((item) => item?.source)?.source;
    if (source) return source;
  }
  const factEvidence = agency.factEvidence as Record<string, any> | undefined;
  for (const key of fieldEvidenceKeys[field]) {
    const source = factEvidence?.[key];
    if (source?.sourceName && source?.sourceRecordId) {
      return {
        sourceName: source.sourceName,
        sourcePeriod: source.reportingPeriod,
        sourceRecordId: source.sourceRecordId,
        sourceUrl: source.sourceUrl,
      };
    }
  }
  const sourceFact = (agency.sourceFacts ?? []).find((fact) => fieldEvidenceKeys[field].includes(fact.fieldKey));
  if (sourceFact?.sourceName && sourceFact.sourceRecordId) {
    return {
      sourceName: sourceFact.sourceName,
      sourcePeriod: sourceFact.reportingPeriod,
      sourceRecordId: sourceFact.sourceRecordId,
      sourceUrl: sourceFact.sourceUrl,
    };
  }
  return undefined;
}

function hasRetainedEvidence(agency: Agency, field: TmProfileField): boolean {
  const factEvidence = agency.factEvidence as Record<string, unknown> | undefined;
  const sourceFact = (agency.sourceFacts ?? []).some((fact) => fieldEvidenceKeys[field].includes(fact.fieldKey));
  return sourceFact || fieldEvidenceKeys[field].some((key) => {
    const source = factEvidence?.[key] as Record<string, unknown> | undefined;
    return Boolean(source?.sourceName && source?.sourceRecordId);
  });
}

function contactFor(agency: Agency) {
  const contact = (agency.keyContacts ?? []).find((item) => item.phone?.trim() || item.email?.trim());
  if (!contact) return {};
  return {
    contactName: contact.name,
    contactRole: contact.role + (contact.isVerifiedOfficial ? ' · source-verified' : ' · confirm current'),
    contactPhone: contact.phone || undefined,
    contactEmail: contact.email || undefined,
  };
}

function territoryMatches(agency: Agency, territory: string): boolean {
  if (!territory || territory === 'all' || territory === 'All saved providers') return true;
  const normalized = territory.trim().toLocaleLowerCase();
  if (agency.stateCode.toLocaleLowerCase() === normalized) return true;
  return `${agency.county}, ${agency.stateCode}`.toLocaleLowerCase() === normalized;
}

function hasMapPoint(agency: Agency): boolean {
  return Number.isFinite(agency.latitude) && Number.isFinite(agency.longitude) &&
    Math.abs(agency.latitude) <= 90 && Math.abs(agency.longitude) <= 180 &&
    !(agency.latitude === 0 && agency.longitude === 0);
}

function profileGapItem(agency: Agency, field: TmProfileField, priority: number): TmWorklistItem {
  const source = sourceFor(agency, field);
  const retainedValue = (agency.sourceFacts ?? [])
    .find((fact) => fieldEvidenceKeys[field].includes(fact.fieldKey))
    ?.value?.trim().slice(0, 240);
  const whyNow = source
    ? `${whyNowCopy[field]}${retainedValue ? ` Retained lead: ${retainedValue}${retainedValue.length === 240 ? '…' : ''}.` : ''} Retained source: ${source.sourceName}${source.sourcePeriod ? ` · ${source.sourcePeriod}` : ''}.`
    : `No retained source is attached to this field. Treat it as unknown, not zero; confirm it with the provider and record the source and effective period.`;
  return {
    key: `${agency.id}:${field}`,
    agencyId: agency.id,
    agencyName: agency.name,
    stateCode: agency.stateCode,
    county: agency.county || undefined,
    city: agency.city || undefined,
    kind: source ? 'phase12-lead' : 'profile-gap',
    gapType: field,
    title: source ? `Review ${fieldLabels[field].toLocaleLowerCase()}` : `Add ${fieldLabels[field].toLocaleLowerCase()} evidence`,
    whyNow,
    question: questions[field],
    ...contactFor(agency),
    hasMapPoint: hasMapPoint(agency),
    priority: source ? priority : Math.max(10, priority - 20),
  };
}

function followUpItems(agency: Agency, asOf: string): TmWorklistItem[] {
  const allNotes = [...(agency.followUpTasks ?? []), ...(agency.fieldNotes ?? [])];
  const byId = new Map<string, (typeof allNotes)[number]>();
  for (const note of allNotes) {
    if (!note.nextAction?.trim() || note.followUpStatus === 'completed') continue;
    if (note.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(note.dueDate)) continue;
    byId.set(note.id, note);
  }
  return [...byId.values()].map((note) => {
    const due = note.dueDate ? Date.parse(`${note.dueDate}T00:00:00.000Z`) : NaN;
    const today = Date.parse(`${asOf}T00:00:00.000Z`);
    const days = Number.isFinite(due) ? Math.floor((due - today) / 86_400_000) : 15;
    return {
      key: `${agency.id}:follow-up:${note.id}`,
      agencyId: agency.id,
      agencyName: agency.name,
      stateCode: agency.stateCode,
      county: agency.county || undefined,
      city: agency.city || undefined,
      kind: 'due-follow-up',
      gapType: 'follow-up',
      title: note.nextAction,
      whyNow: Number.isFinite(due)
        ? days < 0 ? `Overdue follow-up due ${note.dueDate}.` : `Open follow-up due ${note.dueDate}.`
        : 'An open follow-up has no valid due date recorded.',
      question: note.nextAction,
      dueDate: note.dueDate || undefined,
      ...contactFor(agency),
      hasMapPoint: hasMapPoint(agency),
      priority: days < 0 ? 120 + Math.min(30, Math.abs(days)) : days <= 7 ? 100 - Math.max(0, days) : 75,
    };
  });
}

function activeConflictFields(agency: Agency): TmProfileField[] {
  const candidates = new Set((agency._tmProfileEvents ?? [])
    .filter((event) => event.action === 'flag')
    .map((event) => event.field));
  return [...candidates].filter((field) => {
    const event = latestEvent(agency, field);
    return Boolean(event && event.action === 'flag' &&
      event.valueSnapshot === stableTmSnapshot(fieldValue(profileOf(agency), field)));
  });
}

function conflictItems(agency: Agency): TmWorklistItem[] {
  return activeConflictFields(agency).flatMap((field) => {
    const event = latestEvent(agency, field);
    const profile = profileOf(agency);
    if (!event) return [];
    return [{
      ...profileGapItem(agency, field, 95),
      key: `${agency.id}:conflict:${field}`,
      kind: 'evidence-conflict' as const,
      gapType: 'conflict' as const,
      title: `Resolve ${fieldLabels[field].toLocaleLowerCase()} conflict`,
      whyNow: event.note || 'A workspace editor flagged conflicting evidence. Preserve both source claims until reconciled.',
      question: `Which source and effective period resolve the conflict in ${fieldLabels[field].toLocaleLowerCase()}? Keep unsupported claims separate.`,
    }];
  });
}

export function buildTmWorklist(
  agencies: Agency[],
  selectedTerritory = 'all',
  selectedGap = 'all',
  asOf = new Date().toISOString().slice(0, 10),
): TmWorklistItem[] {
  const scoped = agencies.filter((agency) => territoryMatches(agency, selectedTerritory));
  const items: TmWorklistItem[] = [];
  for (const agency of scoped) {
    if (selectedGap === 'all' || selectedGap === 'follow-up') items.push(...followUpItems(agency, asOf));
    const conflicts = selectedGap === 'all' || selectedGap === 'conflict' ? conflictItems(agency) : [];
    items.push(...conflicts);
    const selectedField = TM_PROFILE_FIELDS.find((field) => field === selectedGap);
    if (selectedField) {
      if (!isTmFieldVerified(agency, selectedField)) {
        items.push(profileGapItem(agency, selectedField, hasRetainedEvidence(agency, selectedField) ? 65 : 35));
      }
    } else if (selectedGap === 'all') {
      const conflictFields = new Set(activeConflictFields(agency));
      const actionableLeads = TM_PROFILE_FIELDS.filter((field) =>
        !isTmFieldVerified(agency, field) &&
        !conflictFields.has(field) &&
        hasRetainedEvidence(agency, field));
      if (actionableLeads.length) {
        actionableLeads.forEach((field) => items.push(profileGapItem(agency, field, 65)));
      } else {
        const firstOpenField = TM_PROFILE_FIELDS.find((field) => !isTmFieldVerified(agency, field));
        if (firstOpenField) items.push(profileGapItem(agency, firstOpenField, 35));
      }
    }
  }
  const unique = new Map(items.map((item) => [item.key, item]));
  return [...unique.values()].sort((a, b) =>
    b.priority - a.priority ||
    (a.dueDate ?? '').localeCompare(b.dueDate ?? '') ||
    a.agencyName.localeCompare(b.agencyName) ||
    a.key.localeCompare(b.key),
  );
}

export function buildTmCoverage(
  agencies: Agency[],
  selectedTerritory: string,
  directory: TmDirectorySnapshot,
): { rows: TmCoverageRow[]; overall: TmOverallCoverage } {
  const territory = selectedTerritory && selectedTerritory !== 'all' &&
    selectedTerritory !== 'All saved providers' ? selectedTerritory.toUpperCase() : 'all';
  const scoped = territory === 'all'
    ? agencies
    : agencies.filter((agency) => agency.stateCode.toUpperCase() === territory);
  const denominator = scoped.length;
  const rows = TM_PROFILE_FIELDS.map((field) => {
    const numerator = scoped.filter((agency) => isTmFieldVerified(agency, field)).length;
    const report = territory === 'all' ? directory.nationalEvidence : directory.states[territory]?.evidence;
    return {
      field,
      label: fieldLabels[field],
      territory: territory === 'all' ? 'All saved providers' : territory,
      numerator,
      denominator,
      publicEvidenceProfiles: report?.[publicEvidenceKey[field]] ?? 0,
      directoryProfiles: territory === 'all'
        ? directory.nationalProfiles
        : directory.states[territory]?.profiles ?? 0,
    };
  });
  const factualProfiles = scoped.filter((agency) =>
    Object.values(agency.factEvidence ?? {}).some((evidence) =>
      Boolean(evidence?.sourceName && evidence?.sourceRecordId)) ||
    (agency.sourceFacts ?? []).some((fact) => Boolean(fact.sourceName && fact.sourceRecordId)),
  ).length;
  return {
    rows,
    overall: {
      verifiedNumerator: rows.reduce((sum, row) => sum + row.numerator, 0),
      verifiedDenominator: denominator * TM_PROFILE_FIELDS.length,
      factualProfiles,
      factualDenominator: denominator,
      directoryProfiles: territory === 'all'
        ? directory.nationalProfiles
        : directory.states[territory]?.profiles ?? 0,
      directorySnapshotDate: directory.snapshotDate,
    },
  };
}
