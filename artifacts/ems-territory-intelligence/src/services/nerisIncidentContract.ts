/** Public department-level aggregates only: never request incident rows or coordinates. */
export const NERIS_INCIDENT_LAYER = 'https://lPbcyJOcoLyZmvo6.svcs5.arcgis.com/lPbcyJOcoLyZmvo6/arcgis/rest/services/NERIS%20Public%20Incident%20Basics/FeatureServer/0';
export const NERIS_INCIDENT_REFERENCE = 'https://hub.arcgis.com/datasets/241c7985c3b14da39ae67d2925a677e0_0/about';
export const INCIDENT_PAGE_SIZE = 1000;
export type NerisIncidentRow = [reportRows: number, firstCall: number | null, lastCall: number | null];
export type IncidentAttributes = {
  neris_id_dept: string;
  department_state: string;
  report_rows: number;
  first_call: number | null;
  last_call: number | null;
};
export type IncidentShard = {
  file: string;
  sha256: string;
  decodedSha256: string;
  directorySha256: string;
  departments: number;
  linkedDepartments: number;
  reportRows: number;
};
export type NerisIncidentIndex = {
  schemaVersion: 1;
  sourceUrl: string;
  referenceUrl: string;
  retrievedAt: string;
  sourceModifiedAt: string;
  states: Record<string, IncidentShard>;
};

const timestamp = (value: unknown): value is number | null =>
  value === null || typeof value === 'number' && Number.isSafeInteger(value) &&
    value >= 0 && Number.isFinite(new Date(value).getTime());

export function validIncidentRow(value: unknown): value is NerisIncidentRow {
  return Array.isArray(value) && value.length === 3 &&
    Number.isSafeInteger(value[0]) && value[0] > 0 &&
    timestamp(value[1]) && timestamp(value[2]) &&
    (value[1] === null || value[2] === null || value[1] <= value[2]);
}

export function incidentQuery(stateName: string, offset = 0) {
  if (!/^[A-Za-z ]+$/.test(stateName) || !Number.isSafeInteger(offset) || offset < 0)
    throw Error('Invalid incident summary scope');
  return new URLSearchParams({
    f: 'json',
    where: "department_state = '" + stateName + "'",
    returnGeometry: 'false',
    groupByFieldsForStatistics: 'neris_id_dept,department_state',
    outStatistics: JSON.stringify([
      { statisticType: 'count', onStatisticField: 'ObjectId', outStatisticFieldName: 'report_rows' },
      { statisticType: 'min', onStatisticField: 'call_create', outStatisticFieldName: 'first_call' },
      { statisticType: 'max', onStatisticField: 'call_create', outStatisticFieldName: 'last_call' },
    ]),
    orderByFields: 'neris_id_dept,department_state',
    resultRecordCount: String(INCIDENT_PAGE_SIZE),
    resultOffset: String(offset),
  });
}

export function parseIncidentPage(value: unknown, stateName: string) {
  const data = value as { error?: unknown; exceededTransferLimit?: unknown; features?: { attributes?: unknown }[] };
  if (!data || data.error || !Array.isArray(data.features) ||
      data.features.length > INCIDENT_PAGE_SIZE ||
      (data.exceededTransferLimit !== undefined && typeof data.exceededTransferLimit !== 'boolean'))
    throw Error('Invalid NERIS aggregate response');
  const rows: IncidentAttributes[] = data.features.map((feature) => {
    const row = feature?.attributes as IncidentAttributes;
    if (!row || typeof row.neris_id_dept !== 'string' ||
        !/^FD\d{8}$/.test(row.neris_id_dept) || row.department_state !== stateName ||
        !validIncidentRow([row.report_rows, row.first_call, row.last_call]))
      throw Error('Invalid NERIS department aggregate');
    return row;
  });
  const more = data.exceededTransferLimit === true;
  if (more && rows.length === 0) throw Error('NERIS pagination made no progress');
  return { rows, more };
}
