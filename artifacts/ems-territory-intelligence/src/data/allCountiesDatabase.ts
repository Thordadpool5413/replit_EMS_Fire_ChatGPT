/* PACKED_GEO_DATA_V1 */
import type { CountyHealthRecord } from '../types';
import { gunzipSync, strFromU8 } from 'fflate';
import compressedCountyDataUrl from './all-counties-database.json.gz?url';
import { ACS_COUNTY_METRICS_BY_FIPS, ACS_COUNTY_SOURCE } from './acsCountyData';
import { publishCountyReference } from '../services/countyReferenceFigures';

export interface CityBoundaryRecord {
  name: string;
  zipCode: string;
  latitude: number;
  longitude: number;
  isCountySeat: boolean;
}

export interface ComprehensiveCountyRecord extends CountyHealthRecord {
  rawName: string;
  stateFips: string;
  centroidLat: number;
  centroidLng: number;
  bbox: [number, number, number, number];
  landAreaSqMiles: number;
  cities: string[];
  cityRecords?: CityBoundaryRecord[];
}

const response = await fetch(compressedCountyDataUrl);
if (!response.ok) {
  throw new Error(`Unable to load the county dataset (${response.status})`);
}

const compressedCountyData = new Uint8Array(await response.arrayBuffer());
const countyJsonBytes =
  compressedCountyData[0] === 0x1f && compressedCountyData[1] === 0x8b
    ? gunzipSync(compressedCountyData)
    : compressedCountyData;
const packedCounties = JSON.parse(strFromU8(countyJsonBytes)) as ComprehensiveCountyRecord[];
export const ALL_NATIONWIDE_COUNTIES: ComprehensiveCountyRecord[] = packedCounties.map((county) =>
  publishCountyReference({
    ...county,
    acsCountyContext: ACS_COUNTY_METRICS_BY_FIPS.get(county.countyFips) ?? null,
  }, ACS_COUNTY_SOURCE),
);
