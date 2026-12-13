import type { CountyFigureSourceKey, CountyFigureSourceMetadata, CountyHealthRecord } from '../types';

type Edition = {
  name: string;
  vintage: string;
  reportingPeriod: string;
  tables: { populationAndAge: string; poverty: string; householdIncome: string };
};

export const COUNTY_LEAD_FIGURES = ['population', 'seniorPopPct', 'medianIncome'] as const satisfies readonly CountyFigureSourceKey[];
export const COUNTY_CONTEXT_FIGURES = ['povertyRatePct'] as const satisfies readonly CountyFigureSourceKey[];
export const COUNTY_OPERATIONAL_FIGURES = [
  'averageTransportMinutes',
  'annualCardiacArrestIncidents',
  'annualEmergencyTransports',
  'primaryCathLabDistanceMiles',
] as const satisfies readonly CountyFigureSourceKey[];

export const UNPUBLISHED_COUNTY_OPERATIONS =
  'Emergency transports, cardiac arrests, average transport time, and cath-lab distance are not published.';

const DEMOGRAPHIC_FIGURES = [
  ['population', 'populationAndAge'],
  ['seniorPopPct', 'populationAndAge'],
  ['povertyRatePct', 'poverty'],
  ['medianIncome', 'householdIncome'],
] as const;

type DemographicKey = (typeof DEMOGRAPHIC_FIGURES)[number][0];
type AcsContext = NonNullable<CountyHealthRecord['acsCountyContext']> & { countyFips?: string };

export function hasFigureSource(source?: CountyFigureSourceMetadata | null) {
  return Boolean(source?.source?.trim() || source?.sourceUrl?.trim());
}

const share = (count: number | null, total: number | null) =>
  count != null && total != null && total > 0 ? Math.round((1000 * count) / total) / 10 : null;

/**
 * Census ACS demographics replace unsourced county figures. Operational counts stay
 * only when that figure already has a source name or URL. The packed county file is unchanged.
 */
export function publishCountyReference<T extends CountyHealthRecord>(county: T, edition: Edition): T {
  const acs = county.acsCountyContext as AcsContext | null | undefined;
  const figureSources: NonNullable<CountyHealthRecord['figureSources']> = { ...(county.figureSources ?? {}) };
  const next = { ...county, figureSources } as T;
  const record = next as CountyHealthRecord;

  const clearUnsourced = (key: CountyFigureSourceKey) => {
    if (hasFigureSource(figureSources[key])) return;
    record[key] = null;
    delete figureSources[key];
  };

  if (acs && (acs.countyFips == null || acs.countyFips === county.countyFips)) {
    const values: Record<DemographicKey, number | null> = {
      population: acs.population,
      seniorPopPct: share(acs.population65Plus, acs.population),
      povertyRatePct: share(acs.populationBelowPoverty, acs.povertyUniverse),
      medianIncome: acs.medianHouseholdIncome,
    };
    for (const [key, table] of DEMOGRAPHIC_FIGURES) {
      const value = values[key];
      if (value == null) {
        clearUnsourced(key);
        continue;
      }
      record[key] = value;
      figureSources[key] = {
        source: edition.name,
        vintage: edition.vintage,
        reportingPeriod: edition.reportingPeriod,
        sourceUrl: edition.tables[table],
        scope: county.countyName,
      };
    }
  } else {
    for (const [key] of DEMOGRAPHIC_FIGURES) clearUnsourced(key);
  }

  for (const key of COUNTY_OPERATIONAL_FIGURES) clearUnsourced(key);
  next.activeEmsAgencies = null;
  next.figureSources = figureSources;
  return next;
}

export function countyReferenceFigures(county: CountyHealthRecord, edition: Edition) {
  const values: Partial<Record<CountyFigureSourceKey, number | null>> = {};
  const sources: Partial<Record<CountyFigureSourceKey, CountyFigureSourceMetadata>> = {};
  for (const [field, source] of Object.entries(county.figureSources ?? {})) {
    if (!hasFigureSource(source)) continue;
    const key = field as CountyFigureSourceKey;
    values[key] = county[key];
    sources[key] = source;
  }
  const acs = county.acsCountyContext as AcsContext | null | undefined;
  if (acs && (acs.countyFips == null || acs.countyFips === county.countyFips)) {
    const demographics: Array<[DemographicKey, number | null, keyof Edition['tables']]> = [
      ['population', acs.population, 'populationAndAge'],
      ['seniorPopPct', share(acs.population65Plus, acs.population), 'populationAndAge'],
      ['povertyRatePct', share(acs.populationBelowPoverty, acs.povertyUniverse), 'poverty'],
      ['medianIncome', acs.medianHouseholdIncome, 'householdIncome'],
    ];
    for (const [key, value, table] of demographics) {
      if (value == null) continue;
      values[key] = value;
      sources[key] = {
        source: edition.name,
        vintage: edition.vintage,
        reportingPeriod: edition.reportingPeriod,
        sourceUrl: edition.tables[table],
        scope: county.countyName,
      };
    }
  }
  return { values, sources };
}
