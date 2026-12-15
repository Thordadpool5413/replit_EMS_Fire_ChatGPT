/** Geographic search only. Postal associations are catalog hints, not service areas. */
export interface GeographicCounty {
  countyFips: string;
  countyName: string;
  rawName: string;
  stateCode: string;
  stateName: string;
  countySeat?: string;
  primaryZipCodes?: readonly string[];
  cities?: readonly string[];
  cityRecords?: readonly {name: string; zipCode: string}[];
}
export interface CuratedLocation {
  fipsCounty: string;
  stateCode: string;
  city: string;
  zipCode: string;
}
export interface GeographicSearchResult {
  fipsCounty: string;
  stateCode: string;
  county: string;
  city: string | null;
  zipCode: string | null;
}
const normalize = (value: string) => value.trim().toLowerCase();
const validZip = (value: string) => /^\d{5}$/.test(value);

export function createGeographicLocationSearch(counties: readonly GeographicCounty[], curated: readonly CuratedLocation[]) {
  const byFips = new Map(counties.map(c => [c.countyFips, c]));
  const rows = new Map<string, GeographicSearchResult>();
  const add = (county: GeographicCounty, city: string | null, zipCode: string | null) => {
    if (!/^\d{5}$/.test(county.countyFips)) return;
    const record = {fipsCounty: county.countyFips, stateCode: county.stateCode, county: county.countyName, city, zipCode};
    rows.set(JSON.stringify([record.fipsCounty, normalize(city ?? ''), zipCode]), record);
  };
  for (const county of counties) {
    add(county, null, null);
    for (const city of new Set([county.countySeat ?? '', ...(county.cities ?? []), ...(county.cityRecords ?? []).map(r => r.name)])) {
      if (city.trim()) add(county, city, null);
    }
    for (const zip of county.primaryZipCodes ?? []) if (validZip(zip)) add(county, null, zip);
    for (const city of county.cityRecords ?? []) if (city.name.trim() && validZip(city.zipCode)) add(county, city.name, city.zipCode);
  }
  for (const location of curated) {
    const county = byFips.get(location.fipsCounty);
    if (county && county.stateCode === location.stateCode && location.city.trim() && validZip(location.zipCode)) {
      add(county, location.city, location.zipCode);
    }
  }
  const all = [...rows.values()];
  const zipIndex = new Map<string, GeographicSearchResult[]>();
  for (const row of all) {
    if (!row.zipCode) continue;
    const matches = zipIndex.get(row.zipCode) ?? [];
    matches.push(row);
    zipIndex.set(row.zipCode, matches);
  }
  const zipMatches = (zip: string) => {
    const matches = zipIndex.get(zip) ?? [];
    // A named locality is more specific than the county-only hint for the same FIPS.
    const named = new Set(matches.filter(r => r.city).map(r => r.fipsCounty));
    return matches.filter(r => r.city || !named.has(r.fipsCounty));
  };
  return {
    lookupZip(zip: string): GeographicSearchResult | undefined {
      const clean = zip.trim();
      if (!validZip(clean)) return undefined;
      const matches = zipMatches(clean);
      // Never select the first county or city when the retained catalog disagrees.
      return matches.length === 1 ? matches[0] : undefined;
    },
    search(query: string): GeographicSearchResult[] {
      const q = normalize(query);
      if (!q) return [];
      if (validZip(q)) return zipMatches(q);
      const matches = all.filter(row => {
        const county = byFips.get(row.fipsCounty)!;
        if (row.zipCode) return /^\d{1,4}$/.test(q) && row.zipCode.startsWith(q);
        return row.city ? normalize(row.city).includes(q) : [county.countyName, county.rawName, county.stateCode, county.stateName].some(v => normalize(v).includes(q));
      });
      const rank = (r: GeographicSearchResult) => normalize(r.city ?? r.county) === q ? 0 : 1;
      return matches.sort((a, b) => rank(a) - rank(b) || a.stateCode.localeCompare(b.stateCode) || a.fipsCounty.localeCompare(b.fipsCounty) || (a.city ?? '').localeCompare(b.city ?? ''));
    },
    forState(stateCode: string): GeographicSearchResult[] {
      return [...zipIndex.keys()].flatMap(zipMatches).filter(r => r.stateCode === stateCode.trim().toUpperCase());
    },
  };
}
