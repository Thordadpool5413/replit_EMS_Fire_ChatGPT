import reviewed from '../data/reviewedMunicipalAmbulance.json';
import northCarolina from '../data/northCarolinaCountyEms.json';
import northCarolinaRescue from '../data/northCarolinaRescueRoster.json';
import national from '../data/nationalAmbulanceReconciliation.json' with { type: 'json' };
import type { ProviderEvidence } from '../data/providerProfileEvidence';

type MunicipalAmbulance = {
  legalName: string;
  serviceName: string;
  canonical?: string;
  sourceUrl?: string;
  stateDirectory?: { fdid: string; countyFips: string };
  federalDba?: { sourceRow: number; countyFips?: string };
};
const entries: Record<string, Record<string, MunicipalAmbulance>> = reviewed;
const northCarolinaByNpi = new Map([
  ...northCarolina.linked.map(row => [row.npi, row] as const),
  ...northCarolinaRescue.linked.map(row => [row.npi, row] as const),
]);
const federalByState = new Map(Object.entries(national.operating).map(([state, rows]) =>
  [state, new Map(rows.map(row => [row.npi, row]))],
));

export function reviewedMunicipalAmbulance(state: string, npi: string, legalName: string): MunicipalAmbulance | undefined {
  const agency = entries[state]?.[npi];
  const roster = state === 'NC' ? northCarolinaByNpi.get(npi) : undefined;
  const name = legalName.trim().toUpperCase();
  const federal = federalByState.get(state)?.get(npi);
  const match = agency ?? roster ?? (federal && {
    legalName: federal.legalName,
    serviceName: federal.serviceName,
    federalDba: {
      sourceRow: federal.sourceRow,
      countyFips: 'countySourceUrl' in federal ? federal.countyFips : undefined,
    },
  });
  if (match?.legalName !== name) return undefined;
  return roster ? {
    ...match,
    stateDirectory: { fdid: roster.fdid, countyFips: roster.countyFips },
  } : match;
}

function osfmEvidence(rows: { npi: string; legalName: string; serviceName: string; fdid: string; page: number }[], edition: string, sourceUrl: string): ProviderEvidence[] {
  return rows.map(row => ({
    registryKey: 'NPI:' + row.npi,
    registryName: row.legalName,
    reportedNames: [row.legalName, row.serviceName],
    identitySources: [{
      label: 'North Carolina OSFM · ' + row.serviceName + ' · FDID ' + row.fdid,
      date: edition,
      url: sourceUrl + '#page=' + row.page,
    }],
  }));
}

export const northCarolinaCountyEmsEvidence: ProviderEvidence[] = [
  ...osfmEvidence(northCarolina.linked, northCarolina.edition, northCarolina.sourceUrl),
  ...osfmEvidence(northCarolinaRescue.linked, northCarolinaRescue.edition, northCarolinaRescue.sourceUrl),
];
