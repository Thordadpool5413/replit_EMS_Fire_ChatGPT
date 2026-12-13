import type { RegistryIdentity } from './registryAccountLink';

export const MASSACHUSETTS_EMS_SOURCE_URL =
  'https://www.mass.gov/info-details/find-an-ambulance-service-in-massachusetts';
export const MASSACHUSETTS_EMS_EXPORT_URL =
  'https://healthprofessionlicensing-api.mass.gov/api-public/export/data/license/196';
export const MASSACHUSETTS_EMS_SOURCE_NAME =
  'Massachusetts Department of Public Health, Office of Emergency Medical Services';

export interface MassachusettsEmsLicense {
  identifier: string;
  name: string;
  address: string;
  city: string;
  stateCode: 'MA';
  postalCode: string;
  licenseStatus: 'Current';
  serviceOwnershipType: string | null;
  serviceLevel: 'ALS - Paramedic' | 'BLS' | 'ALS - Advanced' | 'Critical Care';
  servicePhone: string | null;
  issuedAt: string;
  expiresAt: string;
}

export interface MassachusettsEmsRoster {
  schemaVersion: 1;
  stateCode: 'MA';
  identifierKind: 'license';
  sourceName: string;
  sourceUrl: string;
  exportUrl: string;
  exportFile: string;
  sourceDate: string;
  retrievedAt: string;
  sourceRowCount: number;
  publishedTotal: number;
  scope: string;
  records: MassachusettsEmsLicense[];
}

function isoDate(value: unknown): value is string {
  return typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value;
}

export function validateMassachusettsRoster(value: unknown): MassachusettsEmsRoster {
  const roster = value as MassachusettsEmsRoster;
  if (
    !roster ||
    roster.schemaVersion !== 1 ||
    roster.stateCode !== 'MA' ||
    roster.identifierKind !== 'license' ||
    roster.sourceName !== MASSACHUSETTS_EMS_SOURCE_NAME ||
    roster.sourceUrl !== MASSACHUSETTS_EMS_SOURCE_URL ||
    roster.exportUrl !== MASSACHUSETTS_EMS_EXPORT_URL ||
    !roster.exportFile.startsWith('Ambulance_Service_License_Data_Export_') ||
    !isoDate(roster.sourceDate) ||
    !isoDate(roster.retrievedAt) ||
    roster.sourceDate > roster.retrievedAt ||
    !Number.isInteger(roster.sourceRowCount) ||
    roster.sourceRowCount < 200 ||
    !Number.isInteger(roster.publishedTotal) ||
    roster.publishedTotal < 200 ||
    roster.publishedTotal !== roster.records?.length ||
    !roster.scope?.trim() ||
    !Array.isArray(roster.records)
  ) {
    throw new Error('Massachusetts EMS roster metadata or published count is invalid.');
  }

  const ids = new Set<string>();
  const serviceLevels = new Set<MassachusettsEmsLicense['serviceLevel']>([
    'ALS - Paramedic',
    'BLS',
    'ALS - Advanced',
    'Critical Care',
  ]);
  for (const row of roster.records) {
    if (
      !row ||
      !/^AMB-\d{4}$/.test(row.identifier) ||
      ids.has(row.identifier) ||
      !row.name?.trim() ||
      !row.address?.trim() ||
      !row.city?.trim() ||
      row.stateCode !== 'MA' ||
      !/^\d{5}$/.test(row.postalCode) ||
      row.licenseStatus !== 'Current' ||
      row.serviceOwnershipType !== null && typeof row.serviceOwnershipType !== 'string' ||
      !serviceLevels.has(row.serviceLevel) ||
      row.servicePhone !== null && !/^\d{7,15}$/.test(row.servicePhone) ||
      !isoDate(row.issuedAt) ||
      !isoDate(row.expiresAt)
    ) {
      throw new Error('Massachusetts EMS roster contains an invalid or duplicate license row.');
    }
    ids.add(row.identifier);
  }
  return roster;
}

let pending: Promise<MassachusettsEmsRoster> | undefined;

export function loadMassachusettsRoster(): Promise<MassachusettsEmsRoster> {
  if (!pending) {
    pending = fetch((import.meta.env?.BASE_URL ?? '/') + 'registry/state-ems/MA.json', {
      signal: AbortSignal.timeout(30000),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Massachusetts EMS license roster is unavailable.');
        return validateMassachusettsRoster(await response.json());
      })
      .catch((error) => {
        pending = undefined;
        throw error;
      });
  }
  return pending;
}

export function massachusettsRegistryIdentity(
  roster: MassachusettsEmsRoster,
  row: MassachusettsEmsLicense,
): RegistryIdentity {
  return {
    sourceName: 'State EMS',
    sourceAuthority: roster.sourceName,
    identifierKind: 'license',
    identifier: row.identifier,
    stateCode: 'MA',
    name: row.name,
    city: row.city,
    headquartersState: 'MA',
    postalCode: row.postalCode,
    address: row.address,
    licenseStatus: row.licenseStatus,
    serviceLevel: row.serviceLevel,
    licenseIssuedAt: row.issuedAt,
    licenseExpiresAt: row.expiresAt,
    sourceUrl: roster.sourceUrl,
    sourceDate: roster.sourceDate,
    retrievedAt: roster.retrievedAt,
  };
}
