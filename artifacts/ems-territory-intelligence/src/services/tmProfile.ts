export type TmSourceRef = {
  sourceName: string;
  sourceDate: string;
  sourcePeriod?: string;
  sourceRecordId?: string;
  sourceUrl?: string;
};

export type TmProfileField =
  | 'operator'
  | 'agreements'
  | 'staffing'
  | 'leaders'
  | 'grantRecipients'
  | 'equipment'
  | 'outcomes';

export type TmReviewAction = 'confirm' | 'correct' | 'flag';

export interface TmOperatorRecord {
  name: string;
  status: 'active' | 'inactive' | 'unknown';
  effectiveFrom?: string;
  effectiveTo?: string;
  source: TmSourceRef;
}

export interface TmAgreementRecord {
  id: string;
  name: string;
  status: 'active' | 'expired' | 'pending' | 'unknown';
  effectiveFrom?: string;
  effectiveTo?: string;
  source: TmSourceRef;
}

export interface TmStaffingRecord {
  id: string;
  category: 'EMS personnel' | 'fire personnel' | 'other';
  count: number;
  periodStart: string;
  periodEnd: string;
  source: TmSourceRef;
}

export interface TmLeaderRecord {
  id: string;
  role: 'medical-director' | 'operational-leader' | 'other';
  name: string;
  businessEmail?: string;
  businessPhone?: string;
  appointmentDate?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  source: TmSourceRef;
}

export interface TmGrantRecipientReview {
  id: string;
  sourceRecordId: string;
  recipientName: string;
  disposition: 'confirmed-recipient' | 'conflict' | 'not-provider' | 'pending';
  note: string;
  source: TmSourceRef;
}

export interface TmEquipmentRecord {
  id: string;
  manufacturer?: string;
  model: string;
  quantity: number | null;
  ownership: 'owned' | 'leased' | 'shared' | 'unknown';
  deployment: 'in-service' | 'reserve' | 'planned' | 'retired' | 'unknown';
  replacementDateStatus: 'confirmed' | 'unknown';
  replacementDate?: string;
  source: TmSourceRef;
}

export interface TmOutcomeRecord {
  id: string;
  measure: string;
  cohort: string;
  periodStart: string;
  periodEnd: string;
  numerator: number;
  denominator: number;
  source: TmSourceRef;
}

export interface TmProfileData {
  operator: TmOperatorRecord | null;
  agreements: TmAgreementRecord[];
  staffing: TmStaffingRecord[];
  leaders: TmLeaderRecord[];
  grantRecipients: TmGrantRecipientReview[];
  equipment: TmEquipmentRecord[];
  outcomes: TmOutcomeRecord[];
}

export interface TmProfileReviewAction {
  field: TmProfileField;
  action: TmReviewAction;
  note: string;
}

export interface TmProfileEvent {
  id: string;
  field: TmProfileField;
  action: TmReviewAction;
  note: string;
  sourceSnapshot: string;
  valueSnapshot: string;
  verifierId: string;
  verifiedAt: string;
  revision: number;
}

export interface TmProfilePanelProps {
  profile: TmProfileData;
  events: TmProfileEvent[];
  role: 'viewer' | 'editor';
  isSaving: boolean;
  error?: string;
  onSave: (profile: TmProfileData, actions: TmProfileReviewAction[]) => Promise<void>;
  onScheduleFollowUp: (field: TmProfileField, title: string, question: string) => void;
}

export const EMPTY_TM_PROFILE: TmProfileData = {
  operator: null,
  agreements: [],
  staffing: [],
  leaders: [],
  grantRecipients: [],
  equipment: [],
  outcomes: [],
};

const isoDay = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const nonblank = (value: unknown, max = 240): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const onlyKeys = (value: unknown, keys: readonly string[]) =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value as Record<string, unknown>).every((key) => keys.includes(key));
const validUrl = (value: unknown): boolean => {
  if (value == null || value === '') return true;
  if (typeof value !== 'string' || value.length > 2000) return false;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) &&
      !url.username && !url.password && !url.search && !url.hash;
  } catch {
    return false;
  }
};
const validSource = (source: unknown): source is TmSourceRef => {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return false;
  const row = source as TmSourceRef;
  return onlyKeys(row, ['sourceName', 'sourceDate', 'sourcePeriod', 'sourceRecordId', 'sourceUrl']) &&
    nonblank(row.sourceName) && isoDay(row.sourceDate) &&
    (row.sourcePeriod == null || nonblank(row.sourcePeriod, 120)) &&
    (row.sourceRecordId == null || nonblank(row.sourceRecordId, 300)) &&
    validUrl(row.sourceUrl);
};
const validRange = (start: unknown, end: unknown, optional = false): boolean =>
  optional && start == null && end == null ||
  isoDay(start) && (end == null || isoDay(end) && start <= end);
const validCount = (value: unknown, allowNull = false): boolean =>
  allowNull && value === null || Number.isSafeInteger(value) && Number(value) >= 0;
const validRows = <T>(value: unknown, check: (row: T) => boolean): value is T[] =>
  Array.isArray(value) && value.length <= 500 && value.every(check);

export function validateTmProfile(profile: unknown): string[] {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) return ['Profile data is required.'];
  const data = profile as TmProfileData;
  const errors: string[] = [];
  const profileKeys = ['operator', 'agreements', 'staffing', 'leaders', 'grantRecipients', 'equipment', 'outcomes'];
  if (!onlyKeys(data, profileKeys) || profileKeys.some((key) => !Object.hasOwn(data, key))) {
    return ['The profile contains unsupported or missing fields.'];
  }
  if (data.operator !== null && data.operator !== undefined &&
      (!onlyKeys(data.operator, ['name', 'status', 'effectiveFrom', 'effectiveTo', 'source']) ||
       !nonblank(data.operator.name) || !['active', 'inactive', 'unknown'].includes(data.operator.status) ||
       !validRange(data.operator.effectiveFrom, data.operator.effectiveTo, true) || !validSource(data.operator.source))) {
    errors.push('Operator status, effective dates, and source are invalid.');
  }
  if (!validRows<TmAgreementRecord>(data.agreements, row =>
    onlyKeys(row, ['id', 'name', 'status', 'effectiveFrom', 'effectiveTo', 'source']) &&
    nonblank(row.id, 100) && nonblank(row.name) && ['active', 'expired', 'pending', 'unknown'].includes(row.status) &&
    validRange(row.effectiveFrom, row.effectiveTo, true) && validSource(row.source))) {
    errors.push('Agreement details or effective dates are invalid.');
  }
  if (!validRows<TmStaffingRecord>(data.staffing, row =>
    onlyKeys(row, ['id', 'category', 'count', 'periodStart', 'periodEnd', 'source']) &&
    nonblank(row.id, 100) && ['EMS personnel', 'fire personnel', 'other'].includes(row.category) &&
    validCount(row.count) && isoDay(row.periodStart) && isoDay(row.periodEnd) &&
    row.periodStart <= row.periodEnd && validSource(row.source))) {
    errors.push('Staffing counts need a valid category, period, and source.');
  }
  if (!validRows<TmLeaderRecord>(data.leaders, row =>
    onlyKeys(row, ['id', 'role', 'name', 'businessEmail', 'businessPhone', 'appointmentDate', 'effectiveFrom', 'effectiveTo', 'source']) &&
    nonblank(row.id, 100) && ['medical-director', 'operational-leader', 'other'].includes(row.role) &&
    nonblank(row.name) && (row.businessEmail == null || nonblank(row.businessEmail, 254)) &&
    (row.businessPhone == null || nonblank(row.businessPhone, 80)) &&
    validRange(row.effectiveFrom, row.effectiveTo, true) &&
    (row.appointmentDate == null || isoDay(row.appointmentDate)) && validSource(row.source))) {
    errors.push('Leadership roles, business contacts, dates, or source are invalid.');
  }
  if (!validRows<TmGrantRecipientReview>(data.grantRecipients, row =>
    onlyKeys(row, ['id', 'sourceRecordId', 'recipientName', 'disposition', 'note', 'source']) &&
    nonblank(row.id, 100) && nonblank(row.sourceRecordId, 300) && nonblank(row.recipientName) &&
    ['confirmed-recipient', 'conflict', 'not-provider', 'pending'].includes(row.disposition) &&
    typeof row.note === 'string' && row.note.length <= 1200 && validSource(row.source))) {
    errors.push('Grant recipient reviews need a source identity, disposition, and valid source.');
  }
  if (!validRows<TmEquipmentRecord>(data.equipment, row =>
    onlyKeys(row, ['id', 'manufacturer', 'model', 'quantity', 'ownership', 'deployment', 'replacementDateStatus', 'replacementDate', 'source']) &&
    nonblank(row.id, 100) && nonblank(row.model) &&
    (row.manufacturer == null || nonblank(row.manufacturer, 160)) &&
    validCount(row.quantity, true) &&
    ['owned', 'leased', 'shared', 'unknown'].includes(row.ownership) &&
    ['in-service', 'reserve', 'planned', 'retired', 'unknown'].includes(row.deployment) &&
    ['confirmed', 'unknown'].includes(row.replacementDateStatus) &&
     validSource(row.source) &&
     (row.replacementDateStatus === 'unknown' ? row.replacementDate == null :
        isoDay(row.replacementDate)))) {
    errors.push('Equipment quantity, ownership, deployment, replacement date, or source is invalid.');
  }
  if (!validRows<TmOutcomeRecord>(data.outcomes, row =>
    onlyKeys(row, ['id', 'measure', 'cohort', 'periodStart', 'periodEnd', 'numerator', 'denominator', 'source']) &&
    nonblank(row.id, 100) && nonblank(row.measure, 160) && nonblank(row.cohort, 500) &&
    isoDay(row.periodStart) && isoDay(row.periodEnd) && row.periodStart <= row.periodEnd &&
    validCount(row.numerator) && validCount(row.denominator) && row.denominator > 0 &&
    row.numerator <= row.denominator && validSource(row.source))) {
    errors.push('Outcome counts need a valid cohort, period, positive denominator, and source.');
  }
  return errors;
}

export function outcomeRate(row: TmOutcomeRecord): number | null {
  return Number.isSafeInteger(row.numerator) && Number.isSafeInteger(row.denominator) &&
    row.numerator >= 0 && row.denominator > 0 && row.numerator <= row.denominator &&
    isoDay(row.periodStart) && isoDay(row.periodEnd) && row.periodStart <= row.periodEnd
    ? row.numerator / row.denominator
    : null;
}

/** Stable snapshots let coverage expire automatically when a field's value changes. */
export function stableTmSnapshot(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map((child) => child === undefined ? 'null' : stableTmSnapshot(child)).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.entries(value as Record<string, unknown>)
      .filter(([, child]) => child !== undefined)
      .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([key, child]) => JSON.stringify(key) + ':' + stableTmSnapshot(child))
      .join(',') + '}';
  }
  return JSON.stringify(value) ?? 'null';
}
