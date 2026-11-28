import reviewed from '../data/reviewedMunicipalAmbulance.json';

type MunicipalAmbulance = { legalName: string; serviceName: string; canonical?: string; sourceUrl?: string };
const entries: Record<string, Record<string, MunicipalAmbulance>> = reviewed;

export function reviewedMunicipalAmbulance(state: string, npi: string, legalName: string) {
  const agency = entries[state]?.[npi];
  return agency?.legalName === legalName.trim().toUpperCase() ? agency : undefined;
}
