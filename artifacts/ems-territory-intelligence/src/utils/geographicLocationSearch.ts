/** Geographic catalog navigation only. Neither a ZIP association nor a county
 * membership establishes a provider's operating location or service territory. */
export type GeographicCountySource = {
  countyFips: string; countyName: string; stateCode: string; stateName: string;
  rawName?: string; aliases?: string[]; countySeat?: string;
  cities?: string[]; primaryZipCodes?: string[];
  cityRecords?: {name: string; zipCode?: string}[];
};
export type RetainedZipSource = {
  zipCode: string; stateCode: string; fipsCounty: string;
};
export type GeographicLocationCandidate = {
  kind: 'county' | 'city' | 'zip';
  fipsCounty: string; county: string; stateCode: string; stateName: string;
  city: string; zipCode: string;
  basis: 'canonical county catalog' | 'catalog locality' | 'retained ZIP association';
};
const lower = (v: string) => v.trim().toLowerCase();
const postal = (v: string) => /^\d{5}(?:-\d{4})?$/.test(v.trim()) ? v.trim().slice(0,5) : undefined;

export function createGeographicLocationIndex(
  counties: readonly GeographicCountySource[], retained: readonly RetainedZipSource[] = [],
) {
  const byFips = new Map<string, GeographicCountySource>();
  const locations: GeographicLocationCandidate[] = [];
  const zips = new Map<string, Map<string, GeographicLocationCandidate>>();
  const candidate = (c: GeographicCountySource, kind: GeographicLocationCandidate['kind'], city = '', zipCode = ''): GeographicLocationCandidate => ({
    kind, fipsCounty: c.countyFips, county: c.countyName, stateCode: c.stateCode,
    stateName: c.stateName, city, zipCode,
    basis: kind === 'county' ? 'canonical county catalog' : kind === 'city' ? 'catalog locality' : 'retained ZIP association',
  });
  function addZip(c: GeographicCountySource, raw: string) {
    const zip = postal(raw);
    if (!zip) return;
    if (!zips.has(zip)) zips.set(zip, new Map());
    zips.get(zip)!.set(c.countyFips, candidate(c, 'zip', '', zip));
  }
  for (const c of counties) {
    if (!/^\d{5}$/.test(c.countyFips) || byFips.has(c.countyFips)) continue;
    byFips.set(c.countyFips, c);
    locations.push(candidate(c, 'county'));
    const cities = new Map<string, string>();
    for (const city of [c.countySeat ?? '', ...(c.cities ?? []), ...(c.cityRecords ?? []).map(r => r.name)]) {
      if (city.trim() && !cities.has(lower(city))) cities.set(lower(city), city.trim());
    }
    for (const city of cities.values()) locations.push(candidate(c, 'city', city));
    for (const zip of c.primaryZipCodes ?? []) addZip(c, zip);
    for (const city of c.cityRecords ?? []) if (city.zipCode) addZip(c, city.zipCode);
  }
  for (const row of retained) {
    const c = byFips.get(row.fipsCounty);
    if (c && c.stateCode === row.stateCode) addZip(c, row.zipCode);
  }
  const order = (a: GeographicLocationCandidate, b: GeographicLocationCandidate) =>
    a.stateCode.localeCompare(b.stateCode) || a.fipsCounty.localeCompare(b.fipsCounty) ||
    a.city.localeCompare(b.city) || a.zipCode.localeCompare(b.zipCode);
  const zipCandidates = (raw: string) => {
    const zip = postal(raw);
    return zip ? [...(zips.get(zip)?.values() ?? [])].sort(order) : [];
  };
  const lookupZip = (raw: string) => {
    const rows = zipCandidates(raw);
    return rows.length === 1 ? rows[0] : undefined;
  };
  function search(raw: string, limit = 15): GeographicLocationCandidate[] {
    const q = lower(raw);
    if (!q || limit <= 0) return [];
    const fips = /^fips:\s*(\d{5})$/.exec(q);
    if (fips) {
      const c = byFips.get(fips[1]);
      return c ? [candidate(c, 'county')] : [];
    }
    // A complete ZIP returns ALL catalog county associations so the caller
    // never silently chooses one. It is not a USPS address verification.
    if (postal(q)) return zipCandidates(q);
    if (/^\d{1,4}$/.test(q)) {
      return [...zips].filter(([zip]) => zip.startsWith(q))
        .flatMap(([, rows]) => [...rows.values()]).sort(order).slice(0, limit);
    }
    const score = (r: GeographicLocationCandidate) => {
      const c = byFips.get(r.fipsCounty)!;
      const countyNames = [c.countyName, c.rawName ?? '', ...(c.aliases ?? [])].map(lower);
      if (r.kind === 'county' && countyNames.includes(q) || r.kind === 'city' && lower(r.city) === q) return 0;
      if (r.kind === 'county' && countyNames.some(s => s.includes(q)) || r.kind === 'city' && lower(r.city).includes(q)) return 1;
      if (r.kind === 'county' && (lower(r.stateCode) === q || lower(r.stateName).includes(q))) return 2;
      return -1;
    };
    return locations.map(r => ({r, rank: score(r)})).filter(x => x.rank >= 0)
      .sort((a,b) => a.rank - b.rank || order(a.r,b.r)).slice(0,limit).map(x=>x.r);
  }
  function forState(stateCode: string) {
    const sc = stateCode.trim().toUpperCase();
    return [...zips.values()].flatMap(rows => [...rows.values()])
      .filter(r => sc === 'ALL' || r.stateCode === sc).sort(order);
  }
  return {search, lookupZip, zipCandidates, forState};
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
