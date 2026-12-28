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
  supported: number;
  questions: string[];
  publicEvidenceProfiles: number;
  directoryProfiles: number;
}

export interface TmOverallCoverage {
  supportedNumerator: number;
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

export const fieldLabels: Record<TmProfileField, string> = {
  operator: 'Operating provider',
  agreements: 'Operator agreements',
  staffing: 'Station staffing',
  leaders: 'Medical and operational oversight',
  grantRecipients: 'Grant recipients',
  equipment: 'Fleet and lifecycle',
  outcomes: 'Aggregate outcomes',
};

export const fieldEvidenceKeys: Record<TmProfileField, string[]> = {
  operator: ['departmentRegistry', 'providerAddress', 'agencyLeadership'],
  agreements: ['operationalVolumeContracts'],
  staffing: ['frontlineApparatusStations', 'apparatusBreakdown', 'stationCount'],
  leaders: ['agencyLeadership', 'decisionMakers'],
  grantRecipients: ['federalGrant'],
  equipment: ['aedFleet', 'defibrillatorBiomedicalFleet', 'verifiedHardware', 'maintenanceContracts', 'equipmentSuppliers', 'monitorModelTransition'],
  outcomes: ['clinicalOutcomes','receivingHospitalStemi'],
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

type Check = [string, boolean];
const known = (v?: string) => !!v?.trim() && !/^(unknown|n\/?a|none|tbd|unreported|not reported|unsure|-)$/i.test(v.trim());
const todayUtc = () => new Date().toISOString().slice(0,10);

// Count a provider once per question. Multi-asset checks must hold for every listed asset.
export const outcomeMeasures=['ROSC','Survival to discharge','Neurologic outcome','Airway success','STEMI','Stroke','Pediatric outcome'];
export function savedChecks(p: TmProfileData, field: TmProfileField, day = todayUtc()): Check[] {
  const active = (r: {effectiveFrom?:string; effectiveTo?:string}) =>
    !!r.effectiveFrom && r.effectiveFrom <= day && (!r.effectiveTo || r.effectiveTo >= day);
  const assets = p.equipment;
  const everyAsset = (fn:(r:TmProfileData['equipment'][number])=>boolean) => !!assets.length && assets.every(fn);
  const lead = (role:string) => p.leaders.some(r=>r.role===role && known(r.name) && active(r) &&
    (!r.appointmentDate || r.appointmentDate<=day) && (known(r.businessEmail)||known(r.businessPhone)));
  switch(field) {
    case 'operator': return [['Current operating agency', !!p.operator && known(p.operator.name) && p.operator.status==='active' && active(p.operator)]];
    case 'agreements': return [['Current service agreement', p.agreements.some(r=>known(r.name)&&r.status==='active'&&active(r))]];
    case 'staffing': return ['EMS personnel','fire personnel'].map((category):Check=>
      [category+' count for the current period', p.staffing.some(r=>r.category===category && r.periodStart<=day && r.periodEnd>=day)]);
    case 'leaders': return [['Current medical director and contact',lead('medical-director')],['Current operations lead and contact',lead('operational-leader')]];
    case 'grantRecipients': return [['Provider award recipient',p.grantRecipients.some(r=>r.disposition==='confirmed-recipient'&&known(r.recipientName)) &&
      !p.grantRecipients.some(r=>['conflict','pending'].includes(r.disposition))]];
    case 'equipment': return [
      ['Manufacturer',everyAsset(r=>known(r.manufacturer))],['Model',everyAsset(r=>known(r.model))],
      ['Quantity',everyAsset(r=>r.quantity!==null)],['Ownership',everyAsset(r=>r.ownership!=='unknown')],
      ['Current deployment',everyAsset(r=>['in-service','reserve'].includes(r.deployment))],
      ['Upcoming confirmed replacement date',everyAsset(r=>r.replacementDateStatus==='confirmed' && !!r.replacementDate && r.replacementDate>=day)]
    ];
    case 'outcomes': return outcomeMeasures.map((measure):Check=>
      [measure+' with cohort and reporting period',p.outcomes.some(r=>r.measure.trim().toLowerCase()===measure.toLowerCase() &&
        known(r.cohort) && r.periodEnd<=day && (measure!=='Pediatric outcome'||/\b(pediatric|paediatric|children|child|infant)\b/i.test(r.cohort)))]);
  }
}
function assess(agency:Agency,field:TmProfileField,day:string,valid:boolean) {
  const p=profileOf(agency);
  const event=latestEvent(agency,field);
  const rows=field==='operator' ? (p.operator?[p.operator]:[]) : p[field];
  const supported=valid && rows.every(r=>known(r.source.sourceName)&&r.source.sourceDate<=day) && event?.action!=='flag';
  const accepted=supported && !!event && ['confirm','correct'].includes(event.action) &&
    event.valueSnapshot===stableTmSnapshot(fieldValue(p,field));
  const checks=savedChecks(valid?p:EMPTY_TM_PROFILE,field,day);
  const gaps=checks.filter(([,ok])=>!ok || !supported).map(([label])=>label);
  const facts=checks.length-gaps.length;
  return {checks,gaps,facts,confirmed:accepted?facts:0,complete:accepted&&!gaps.length};
}

export function reviewSummary(agency:Agency,field:TmProfileField,day=todayUtc()){
  return assess(agency,field,day,validateTmProfile(profileOf(agency)).length===0);
}

export function savedReferences(agency:Agency){
  const refs:{key:string;name:string;id:string;period:string;category?:TmProfileField}[]=[];
  const seen=new Set<string>();
  function add(key:string,name?:string,id?:string,period?:string){
    const signature=JSON.stringify([key,name,id,period]);
    if(!name?.trim() || !id?.trim() || seen.has(signature)) return;
    seen.add(signature);
    refs.push({key,name,id,period:period||'Period unknown',category:TM_PROFILE_FIELDS.find(f=>fieldEvidenceKeys[f].includes(key))});
  }
  for(const [key,r] of Object.entries(agency.factEvidence||{}))if(r)add(key,r.sourceName,r.sourceRecordId,r.reportingPeriod);
  for(const r of agency.sourceFacts||[])add(r.fieldKey,r.sourceName,r.sourceRecordId,r.reportingPeriod);
  return refs;
}

function latestEvent(agency: Agency, field: TmProfileField): TmProfileEvent | undefined {
  return [...(agency._tmProfileEvents ?? [])]
    .filter((event) => event.field === field)
    .sort((a, b) => b.revision - a.revision || b.verifiedAt.localeCompare(a.verifiedAt))[0];
}

export function isTmFieldVerified(agency: Agency, field: TmProfileField, day=todayUtc()): boolean {
  return assess(agency,field,day,validateTmProfile(profileOf(agency)).length===0).complete;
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

function profileGapItem(agency: Agency, field: TmProfileField, priority: number, gaps:string[]=[]): TmWorklistItem {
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
    question: (gaps.length ? 'Check '+gaps.join(', ')+'. ' : 'Review the saved values and source. ')+questions[field],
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
      ...profileGapItem(agency, field, 95, []),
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
    const valid=validateTmProfile(profileOf(agency)).length===0;
    const blocked=new Set(activeConflictFields(agency));
    let suggested=false;
    for(const field of TM_PROFILE_FIELDS) {
      if(selectedGap!=='all' && selectedGap!==field) continue;
      if(selectedGap==='all' && blocked.has(field)) continue;
      const assessment=assess(agency,field,asOf,valid);
      if(assessment.complete) continue;
      const evidence=hasRetainedEvidence(agency,field);
      if(selectedGap==='all' && !evidence && suggested) continue;
      items.push(profileGapItem(agency,field,evidence?65:35,assessment.gaps));
      suggested=true;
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
  day=todayUtc(),
): { rows: TmCoverageRow[]; overall: TmOverallCoverage } {
  const territory = selectedTerritory && selectedTerritory !== 'all' &&
    selectedTerritory !== 'All saved providers' ? selectedTerritory.toUpperCase() : 'all';
  const scoped = agencies.filter(a=>territoryMatches(a,territory));
  const distinct=[...new Map(scoped.map(a=>[a.id,a])).values()];
  const valid=new Set(distinct.filter(a=>!validateTmProfile(profileOf(a)).length));
  const rows = TM_PROFILE_FIELDS.map((field) => {
    const questions=savedChecks(EMPTY_TM_PROFILE,field,day).map(([label])=>label);
    const denominator=distinct.length*questions.length;
    let numerator=0,supported=0;
    for(const a of distinct){
      const result=assess(a,field,day,valid.has(a));
      numerator+=result.confirmed;
      supported+=result.facts;
    }
    const report = territory === 'all' ? directory.nationalEvidence : directory.states[territory]?.evidence;
    return {
      field,
      label: fieldLabels[field],
      territory: territory === 'all' ? 'All saved providers' : territory,
      numerator, supported, questions,
      denominator,
      publicEvidenceProfiles: report?.[publicEvidenceKey[field]] ?? 0,
      directoryProfiles: territory === 'all'
        ? directory.nationalProfiles
        : directory.states[territory]?.profiles ?? 0,
    };
  });
  const factualProfiles = distinct.filter((agency) =>
    Object.values(agency.factEvidence ?? {}).some((evidence) =>
      Boolean(evidence?.sourceName && evidence?.sourceRecordId)) ||
    (agency.sourceFacts ?? []).some((fact) => Boolean(fact.sourceName && fact.sourceRecordId)),
  ).length;
  return {
    rows,
    overall: {
      verifiedNumerator: rows.reduce((sum, row) => sum + row.numerator, 0),
      verifiedDenominator: rows.reduce((sum,r)=>sum+r.denominator,0),
      supportedNumerator: rows.reduce((sum,r)=>sum+r.supported,0),
      factualProfiles,
      factualDenominator: distinct.length,
      directoryProfiles: territory === 'all'
        ? directory.nationalProfiles
        : directory.states[territory]?.profiles ?? 0,
      directorySnapshotDate: directory.snapshotDate,
    },
  };
}
