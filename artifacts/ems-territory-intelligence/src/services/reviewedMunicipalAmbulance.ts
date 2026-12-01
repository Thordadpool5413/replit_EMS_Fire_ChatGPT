import reviewed from '../data/reviewedMunicipalAmbulance.json';
import northCarolina from '../data/northCarolinaCountyEms.json';
import type { ProviderEvidence } from '../data/providerProfileEvidence';

type MunicipalAmbulance = {
  legalName: string;
  serviceName: string;
  canonical?: string;
  sourceUrl?: string;
  stateDirectory?: { fdid: string; countyFips: string };
};
const entries: Record<string, Record<string, MunicipalAmbulance>> = reviewed;
const northCarolinaByNpi = new Map(northCarolina.linked.map(row => [row.npi, row]));

export function reviewedMunicipalAmbulance(state: string, npi: string, legalName: string): MunicipalAmbulance | undefined {
  const agency = entries[state]?.[npi];
  const roster = state === 'NC' ? northCarolinaByNpi.get(npi) : undefined;
  const name = legalName.trim().toUpperCase();
  const match = agency ?? roster;
  if (match?.legalName !== name) return undefined;
  return roster ? {
    ...match,
    stateDirectory: { fdid: roster.fdid, countyFips: roster.countyFips },
  } : match;
}

export const northCarolinaCountyEmsEvidence: ProviderEvidence[] = northCarolina.linked.map(row => ({
  registryKey: 'NPI:' + row.npi,
  registryName: row.legalName,
  reportedNames: [row.legalName, row.serviceName],
  identitySources: [{
    label: 'North Carolina OSFM · ' + row.serviceName + ' · FDID ' + row.fdid,
    date: northCarolina.edition,
    url: northCarolina.sourceUrl + '#page=' + row.page,
  }],
}));
