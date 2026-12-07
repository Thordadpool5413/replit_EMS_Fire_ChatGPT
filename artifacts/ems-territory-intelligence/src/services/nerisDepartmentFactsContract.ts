export const NERIS_DEPARTMENT_LAYER = 'https://services5.arcgis.com/lPbcyJOcoLyZmvo6/arcgis/rest/services/NERIS%20Public%20Fire%20Departments/FeatureServer/0';
export const NERIS_DEPARTMENT_REFERENCE = 'https://neris.fsri.org/departments';
export const departmentCountFields = {
  station_count: 'NERIS reported stations',
  unit_count: 'NERIS registered units (all types)',
  ems_only_career_ft: 'Full-time EMS-only personnel',
  ems_only_career_pt: 'Part-time EMS-only personnel',
  ems_only_volunteer: 'Volunteer EMS-only personnel',
  firefighters_career_ft: 'Full-time firefighters',
  firefighters_career_pt: 'Part-time firefighters',
  firefighters_volunteer: 'Volunteer firefighters',
  civilians_career_ft: 'Full-time civilian personnel',
  civilians_career_pt: 'Part-time civilian personnel',
  civilians_volunteer: 'Volunteer civilian personnel',
} as const;
export const departmentTextFields = {
  ems_services: 'NERIS reported EMS capabilities',
  fire_services: 'NERIS reported fire capabilities',
} as const;
export type DepartmentCountField = keyof typeof departmentCountFields;
export type DepartmentTextField = keyof typeof departmentTextFields;
export type DepartmentFactsRow = {
  counts: Partial<Record<DepartmentCountField, number>>;
  capabilities: Partial<Record<DepartmentTextField, string>>;
  website?: string;
  exportDate: number | null;
};
export type DepartmentFactsIndex = {
  schemaVersion: 1;
  sourceUrl: string;
  referenceUrl: string;
  retrievedAt: string;
  sourceModifiedAt: string;
  states: Record<string, {
    file: string; sha256: string; decodedSha256: string; directorySha256: string;
    sourceRows: number; matchedRows: number; withCounts: number; withCapabilities: number; withWebsite: number;
  }>;
};
export function safeDepartmentWebsite(value: unknown): string | undefined {
  if (value === null || value === undefined || value === '') return;
  if (typeof value !== 'string' || value.length > 2048 || /[\u0000-\u001f\u007f]/.test(value)) return;
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return;
    return url.href;
  } catch { return; }
}
export function parseDepartmentFacts(raw: Record<string, unknown>, state: string) {
  if (raw.state !== state || typeof raw.neris_id !== 'string' || !/^FD\d{8}$/.test(raw.neris_id))
    throw Error('Invalid NERIS department facts identity');
  const counts: DepartmentFactsRow['counts'] = {};
  for (const field of Object.keys(departmentCountFields) as DepartmentCountField[]) {
    const value = raw[field];
    if (value === null || value === undefined) continue;
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)
      throw Error('Invalid NERIS department count: ' + field);
    counts[field] = value;
  }
  const capabilities: DepartmentFactsRow['capabilities'] = {};
  for (const field of Object.keys(departmentTextFields) as DepartmentTextField[]) {
    const value = raw[field];
    if (value === null || value === undefined || value === '') continue;
    if (typeof value !== 'string' || value.length > 4000 || /[\u0000-\u001f\u007f]/.test(value))
      throw Error('Invalid NERIS department capability');
    if (value.trim()) capabilities[field] = value.trim();
  }
  const date = raw.export_date;
  if (date !== null && (typeof date !== 'number' || !Number.isSafeInteger(date) ||
      date < 0 || !Number.isFinite(new Date(date).getTime())))
    throw Error('Invalid NERIS department source date');
  const website = safeDepartmentWebsite(raw.website);
  return {
    id: raw.neris_id,
    row: { counts, capabilities, exportDate: date, ...(website ? { website } : {}) } as DepartmentFactsRow,
  };
}
export const departmentFactsFields = [
  'neris_id', 'state', ...Object.keys(departmentCountFields), ...Object.keys(departmentTextFields), 'website', 'export_date',
];
