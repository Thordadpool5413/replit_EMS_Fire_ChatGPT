import reviewedRows from '../data/reviewedPracticeCountyEvidence.json';
import type { ProviderProfileRef } from '../navigation/providerProfileUrl';

export type ReviewedPracticeCountyEvidence = {label:string;date:string;url:string;matchedBaseAddress:string;limitation:string};
type ReviewedRow={sourceRow:number;address:{street:string;city:string;state:string;zip:string};county:string;evidence:ReviewedPracticeCountyEvidence};
const reviewed:Record<string,ReviewedRow>=reviewedRows;

export type CountyPracticeLocation = {
  key: string;
  record: ProviderProfileRef;
  name: string;
  npi: string;
  address: string;
  city: string;
  reportingPeriod: string;
  relationship?: 'billing-identity';
  countyBasis?: 'Census street-range match' | 'Census 2020 ZIP area' | 'USGS and Census locality match' | 'Reviewed authoritative base address';
  countyEvidence?: ReviewedPracticeCountyEvidence;
};

export async function loadCountyPracticeLocations(state: string) {
  if (!/^[A-Z]{2}$/.test(state)) throw Error('Invalid state');
  const response = await fetch((import.meta.env?.BASE_URL ?? '/') + 'data/providers/practices-' + state + '.json');
  if (!response.ok) throw Error('Practice address records unavailable');
  return await response.json() as Record<string, CountyPracticeLocation[]>;
}

// The same pinned federal locality crosswalk already used by the directory.
// Never substitute locality evidence for an existing street or ZIP result.
export function retainedPracticeCounty(address: {state: string; city: string; zip?: string; street?:string}, streetCounty: string | undefined,
  zipCounties: Record<string,string>, localityCounties: Record<string,string>, countyState: ReadonlyMap<string,string>, countyNames: Record<string,string>, sourceKey?:string, sourceRow?:number): {county:string;countyBasis:NonNullable<CountyPracticeLocation['countyBasis']>;countyEvidence?:ReviewedPracticeCountyEvidence}|undefined {
  const zip=address.zip?.slice(0,5)??'';
  const city=address.city.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');
  const zipCounty=zipCounties[zip];
  const localityCounty=/^\d{5}$/.test(zip)&&city?localityCounties[address.state+':'+city+':'+zip]:undefined;
  const county=streetCounty??zipCounty??localityCounty;
  // Only source-native, exact reviewed rows without prior geography can use this fallback.
  if(county===undefined && sourceKey && Object.hasOwn(reviewed,sourceKey)){
    const r=reviewed[sourceKey];
    if(r.sourceRow!==sourceRow || r.address.street!==address.street || r.address.city!==address.city || r.address.state!==address.state || r.address.zip!==address.zip || countyState.get(r.county)!==address.state || !countyNames[r.county]) throw Error('Reviewed practice source changed: '+sourceKey);
    return {county:r.county,countyBasis:'Reviewed authoritative base address',countyEvidence:r.evidence};
  }
  if(!county||countyState.get(county)!==address.state||!countyNames[county])return undefined;
  const countyBasis:NonNullable<CountyPracticeLocation['countyBasis']>=streetCounty?'Census street-range match':zipCounty?'Census 2020 ZIP area':'USGS and Census locality match';
  return {county,countyBasis};
}
