import type { ProviderProfileRef } from '../navigation/providerProfileUrl';

export type CountyPracticeLocation = {
  key: string;
  record: ProviderProfileRef;
  name: string;
  npi: string;
  address: string;
  city: string;
  reportingPeriod: string;
  relationship?: 'billing-identity';
  countyBasis?: 'Census street-range match' | 'Census 2020 ZIP area' | 'USGS and Census locality match';
};

export async function loadCountyPracticeLocations(state: string) {
  if (!/^[A-Z]{2}$/.test(state)) throw Error('Invalid state');
  const response = await fetch((import.meta.env?.BASE_URL ?? '/') + 'data/providers/practices-' + state + '.json');
  if (!response.ok) throw Error('Practice address records unavailable');
  return await response.json() as Record<string, CountyPracticeLocation[]>;
}

// The same pinned federal locality crosswalk already used by the directory.
// Never substitute locality evidence for an existing street or ZIP result.
export function retainedPracticeCounty(address: {state: string; city: string; zip?: string}, streetCounty: string | undefined,
  zipCounties: Record<string,string>, localityCounties: Record<string,string>, countyState: ReadonlyMap<string,string>, countyNames: Record<string,string>) {
  const zip=address.zip?.slice(0,5)??'';
  const city=address.city.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');
  const zipCounty=zipCounties[zip];
  const localityCounty=/^\d{5}$/.test(zip)&&city?localityCounties[address.state+':'+city+':'+zip]:undefined;
  const county=streetCounty??zipCounty??localityCounty;
  if(!county||countyState.get(county)!==address.state||!countyNames[county])return undefined;
  const countyBasis:NonNullable<CountyPracticeLocation['countyBasis']>=streetCounty?'Census street-range match':zipCounty?'Census 2020 ZIP area':'USGS and Census locality match';
  return {county,countyBasis};
}
