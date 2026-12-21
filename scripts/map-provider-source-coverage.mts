import { publicProviderEvidenceCoverage, type EvidenceCoverageCounts, type EvidenceCoverageSnapshot } from '../artifacts/ems-territory-intelligence/src/services/publicProviderEvidenceCoverage';
import { createSourceCoverageGeography } from './lib/sourceCoverageGeography.mts';
import { providerStationDirectories } from '../artifacts/ems-territory-intelligence/src/services/reconcileProviderEvidence';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { providerEvidenceKey, findProviderEvidence, providerEvidenceNerisId, providerProfileEvidence } from '../artifacts/ems-territory-intelligence/src/data/providerProfileEvidence';
import { listingLocation, providerProfileCountyFips, parseSnapshotEntry, type LocationState } from '../artifacts/ems-territory-intelligence/src/services/nationalLocationSnapshot';
import { registryIdentityKey, snapshotRegistryIdentity } from '../artifacts/ems-territory-intelligence/src/services/registryAccountLink';
import type { SourceDirectoryRecord } from '../artifacts/ems-territory-intelligence/src/services/nationalSourceDirectory';
import { validateNerisShard } from '../artifacts/ems-territory-intelligence/src/services/nerisStationCatalog';
import { floridaCounty, validateFloridaRoster } from '../artifacts/ems-territory-intelligence/src/services/floridaEmsRoster';
import { parseProviderProfileRef, providerProfileHref } from '../artifacts/ems-territory-intelligence/src/navigation/providerProfileUrl';

const out = process.argv[2];
if (!out) throw Error('Supply an output directory.');
const snapshotOnly = process.env.PROVIDER_COVERAGE_SNAPSHOT_ONLY === '1';
const registry = resolve('artifacts/ems-territory-intelligence/public/registry');
const read = (file: string) => JSON.parse(readFileSync(resolve(registry, file), 'utf8'));
const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
function shard(file: string, checksum: string) {
  const bytes = readFileSync(resolve(registry, file));
  if (sha256(bytes) !== checksum) throw Error('Invalid snapshot checksum: ' + file);
  return JSON.parse(bytes.toString('utf8'));
}

const national = read('national/index.json');
const locationIndex = read('locations/index.json');
const neris = read('neris-stations/index.json');
const sourceInventory = JSON.parse(readFileSync(resolve('research/provider-evidence-source-inventory.json'), 'utf8'));
const states = new Set<string>(neris.chunks.map((item: { state: string }) => item.state));
if (states.size !== 51) throw Error('Expected 50 states and DC.');
const counties = new Map<string, string>(Object.entries(national.countyNames));
const boundaries = JSON.parse(readFileSync(resolve(registry, '../data/us-counties-boundaries.json'), 'utf8'));
const { countyAtPoint, prefixes } = createSourceCoverageGeography(boundaries.features, counties, states);
const aedContext = read('../data/national-public-aed-coverage.json');
const procurement = read('../data/national-aed-procurement.json');
const portals = read('../data/state-procurement-portals.json');
const procurementCountsByCounty = new Map<string, number>();
const procurementScopes = Object.values(procurement.byState) as { awards: { county: string }[] }[];
for (const scope of procurementScopes) {
  for (const { county } of scope.awards) if (county) {
    procurementCountsByCounty.set(county, (procurementCountsByCounty.get(county) ?? 0) + 1);
  }
}
function regionalCounts(state: string, county?: string) {
  return {
    public_aed_locations_in_area: county ? aedContext.byCounty[county] ?? '' : aedContext.byState[state] ?? '',
    public_aed_geography: county ? 'County' : 'State',
    federal_aed_award_candidates_in_area: county
      ? procurementCountsByCounty.get(county) ?? 0 : procurement.byState[state]?.awards.length ?? '',
    federal_aed_award_count_basis: 'Federal recipient address, bounded keyword search',
    state_procurement_portal: portals.byState[state]?.[0]?.url ?? '',
  };
}

const records: ReturnType<typeof audit>[] = [];
const stations: Record<string, unknown>[] = [];
const stationCounties = new Map<string, number>();

function audit(ref: string, name: string, key: string | undefined, county: string, countyBasis: string, sourceStatus: string, sourceFamily: string) {
  const profile = parseProviderProfileRef(ref);
  if (!profile) throw Error('Invalid profile route: ' + ref);
  const evidence = findProviderEvidence(key, name);
  const equipment = evidence?.equipment ?? [];
  const aeds = equipment.filter(row => row.category === 'aed');
  const datedOwned = equipment.filter(row => row.status === 'In service reported' && row.owner && row.quantity !== undefined);
  const acquisitionHistory = [...new Set(equipment.flatMap(row => [row.lastPurchasedOn ? 'Purchase dated ' + row.lastPurchasedOn : '',
    row.paidOn ? 'Paid ' + row.paidOn : '', row.acquiredOn ? 'Acquired ' + row.acquiredOn : ''].filter(Boolean)))];
  const payerDenials = [...new Set(evidence?.billingDenials?.flatMap(row => row.denialPayer ? [row.denialPayer] : []) ?? [])];
  const { owned: datedOwned, acquisitions: acquisitionHistory, namedPayers: payerDenials } = publicProviderEvidenceCoverage(evidence);
  const inService = aeds.filter(row => row.status === 'In service reported');
  const scopedModelCount = inService.some(row => row.manufacturer && row.model && row.quantity !== undefined);
  const directories = providerStationDirectories(evidence);
  const stationObservations = directories.flatMap(directory => directory.stations);
  const direct = stationObservations.filter(row => row.contact?.phone || row.contact?.email);
  const sources = [...new Set([
    ...equipment.map(row => row.source.url),
    ...(evidence?.stationDirectory ? [evidence.stationDirectory.source.url] : []),
    ...(evidence?.funding?.map(row => row.source.url) ?? []),
    ...directories.map(directory => directory.source.url),
    ...(evidence?.billing?.map(row => row.source.url) ?? []),
    ...(evidence?.payerMix?.map(row => row.source.url) ?? []),
    ...(evidence?.billingDenials?.map(row => row.source.url) ?? []),
    ...(evidence?.quality?.map(row => row.source.url) ?? []),
  ])];
  return {
    state: profile.state, county_fips: counties.has(county) ? county : '', county_name: counties.get(county) ?? '',
    county_basis: countyBasis, provider: name, registry_key: key ?? '',
    source_family: sourceFamily,
    linked_evidence_key: evidence ? providerEvidenceKey(key, name) ?? '' : '',
    evidence_match_status: evidence ? (evidence.registryKey === key ? 'native-ID linked' : 'reviewed identity relationship')
      : key ? 'unmatched source identity' : 'unresolved native ID',
    source_listing_ref: ref,
    ...regionalCounts(profile.state, counties.has(county) ? county : undefined),
    profile_route: '/' + providerProfileHref(profile), source_status: sourceStatus,
    with_equipment: Number(Boolean(evidence?.equipment?.length)),
    with_funding: Number(Boolean(evidence?.funding?.length)),
    with_operations: Number(Boolean(evidence?.operations?.length)),
    with_quality: Number(Boolean(evidence?.quality?.length)),
    with_billing: Number(Boolean(evidence?.billing?.length || evidence?.billingDenials?.length || evidence?.payerMix?.length)),
    with_contacts: Number(Boolean(evidence?.contacts?.length)),
    with_stations: Number(stationObservations.length > 0),
    with_service_areas: Number(Boolean(evidence?.serviceAreas?.length)),
    with_procurement: Number(Boolean(evidence?.procurement?.length)),
    dated_owned_equipment_as_reported: datedOwned.map(row => [row.owner, row.category, row.manufacturer, row.model,
      row.quantity + ' units', row.deployment, row.source.date].filter(Boolean).join(' · ')).join(' | '),
    documented_equipment_events: acquisitionHistory.join(' | '),
    payer_names_in_published_denials: payerDenials.join(' | '),
    inventory_source_to_request: 'Dated asset register with owner, make, model and unit count by department or named subset',
    purchase_records_to_request: 'Purchase orders, receiving records and paid invoice or payment register with separate event dates',
    billing_source_to_request: 'Payer aggregate of adjudicated, initial and final denied ground-ambulance claims by matching period and definition',
    aed_inventory: scopedModelCount ? 'In-service report with model and count' : inService.length ? 'In-service report, incomplete inventory' : aeds.length ? 'Dated AED evidence only' : 'No AED evidence in audited sources',
    aed_brand_model: [...new Set(aeds.map(row => [row.manufacturer, row.model].filter(Boolean).join(' ')).filter(Boolean))].join(' | '),
    aed_evidence_as_reported: aeds.map(row => [
      row.status, [row.manufacturer, row.model].filter(Boolean).join(' '),
      row.quantity !== undefined ? String(row.quantity) + ' units in source scope' : '',
      row.deployment ?? '', row.supplier ?? '', row.source.date,
    ].filter(Boolean).join(' · ')).join(' | '),
    documented_aed_purchase_dates: aeds.flatMap(row => row.lastPurchasedOn ? [row.lastPurchasedOn] : []).sort().join(' | '),
    documented_aed_approval_dates: aeds.flatMap(row => row.approvedOn ? [row.approvedOn] : []).sort().join(' | '),
    documented_aed_payment_dates: aeds.flatMap(row => row.paidOn ? [row.paidOn] : []).sort().join(' | '),
    documented_aed_acquisition_dates: aeds.flatMap(row => row.acquiredOn ? [row.acquiredOn] : []).sort().join(' | '),
    direct_station_contact_count: direct.length,
    direct_station_contacts: direct.map(row => row.number + ': ' + [row.contact?.phone, row.contact?.email].filter(Boolean).join(' ')).join(' | '),
    // Counts source observations, not physically distinct or currently active stations.
    station_directory_count: directories.length ? stationObservations.length : '',
    department_visit_contact: [...new Set(directories.flatMap(directory => directory.visitContact?.phone ? [directory.visitContact.phone] : []))].join(' | '),
    provider_denials: evidence?.billingDenials?.length ? 'Public department figures with limited cohort' : 'No provider denials in audited sources',
    payer_breakdown: evidence?.payerMix?.length ? 'Published payer breakdown' : 'No payer breakdown in audited sources',
    department_transport_billing: evidence?.billing?.length ? 'Published program totals' : 'No program totals in audited sources',
    department_quality: evidence?.quality?.length ? 'Published measures in profile' : 'No quality report in audited sources',
    original_sources: sources.join(' | '),
  };
}

for (const chunk of national.chunks) {
  const state = chunk.state;
  if (!states.has(state)) continue;
  const rows = shard('national/' + chunk.file, chunk.sha256) as SourceDirectoryRecord[];
  if (rows.length !== chunk.count) throw Error('Invalid registry count: ' + state);
  const item = locationIndex.chunks.find((entry: { state: string }) => entry.state === state);
  let locations: LocationState | undefined;
  if (item) {
    if (item.registrySha256 !== chunk.sha256) throw Error('Location snapshot differs from registry: ' + state);
    const raw = shard('locations/' + item.file, item.sha256) as unknown[];
    if (raw.length !== item.count) throw Error('Invalid location count: ' + state);
    const entries = raw.map(entry => parseSnapshotEntry(entry, state, national.countyNames));
    locations = { generatedAt: locationIndex.generatedAt, entries: new Map(entries.map(entry => [entry.key, entry])), nppesProcessed: false };
  }
  for (const row of rows) {
    const loc = listingLocation(row, locations);
    const county = providerProfileCountyFips(row, locations, loc);
    if (county) prefixes.set(county.slice(0, 2), state);
    const identity = snapshotRegistryIdentity(row);
    records.push(audit(state + '/registry/' + row[0], row[2], identity && registryIdentityKey(identity), county,
      county ? 'App county assignment' : 'Unresolved', loc.status, row[1]));
  }
}
if (records.length !== national.statesAndDcRecords) throw Error('Unexpected national listing count.');

const linkedCounties = new Map(records.filter(row => row.registry_key && row.county_fips).map(row => [row.registry_key, row.county_fips]));
for (const chunk of neris.chunks) {
  for (const row of validateNerisShard(shard('neris-stations/' + chunk.file, chunk.sha256), chunk)) {
    const key = 'NERIS:' + row.id;
    const linked = providerEvidenceKey(key, row.name);
    const known = linked ? linkedCounties.get(linked) : undefined;
    const spatial = row.coordinates ? countyAtPoint(row.coordinates, row.state) : '';
    const conflict = Boolean(known && spatial && known !== spatial);
    const county = conflict ? '' : spatial || known || '';
    records.push(audit(row.state + '/neris/' + row.id, row.name, key, county,
      conflict ? 'Cross-registry and spatial counties disagree' : spatial ? 'NERIS headquarters point in generalized county boundary'
        : known ? 'Documented cross-registry county' : 'Department county unresolved', 'NERIS source listing', 'NERIS'));
    for (const station of row.stations) {
      const stationCounty = station.coordinates ? countyAtPoint(station.coordinates, station.address[3]) : '';
      if (stationCounty) stationCounties.set(stationCounty, (stationCounties.get(stationCounty) ?? 0) + 1);
      stations.push({
        department_state: row.state, station_address_state: station.address[3], station_county_fips: stationCounty,
        county_basis: stationCounty ? 'Station point in generalized county boundary' : 'Unresolved',
        department: row.name, neris_department_id: row.id, neris_station_id: station.id,
        station: station.name ?? '', address: station.address.filter(Boolean).join(', '),
        recorded_latitude: station.coordinates?.[0] ?? '', recorded_longitude: station.coordinates?.[1] ?? '',
        relationship_flag: station.parentNameConflict ? 'Parent name conflict' : station.sharedPoint ? 'Shared source point' : '',
        contact_lookup: '/' + providerProfileHref({ state: row.state, source: 'neris', id: row.id }) + '#stations',
      });
    }
  }
}

if (stations.length !== neris.summary.eligibleStations ||
  new Set(stations.map(row => row.neris_station_id)).size !== stations.length) {
  throw Error('Unexpected national station record count.');
}
const florida = validateFloridaRoster(read('state-ems/FL.json'));
for (const row of florida.records.filter(row => row.headquartersState === 'FL')) {
  const county = floridaCounty(row, counties)?.countyFips ?? '';
  records.push(audit('FL/state-ems/' + row.identifier, row.name, 'STATE-EMS:FL:license:' + row.identifier,
    county, county ? 'Florida roster headquarters county' : 'Unresolved', 'State license listing', 'State EMS'));
}
for (const row of read('state-ems/OH.json').records) {
  if (!parseProviderProfileRef('OH/state-ems/' + row.identifier)) continue;
  records.push(audit('OH/state-ems/' + row.identifier, row.name, 'STATE-EMS:OH:agency-code:' + row.identifier, '', 'Unresolved', 'State agency listing', 'State EMS'));
}
for (const [state, file, field] of [['TX', 'TX-review.json', 'sourceKey'], ['NY', 'NY-westchester-review.json', 'reviewKey']]) {
  for (const row of read('state-ems-review/' + file).records) {
    records.push(audit(state + '/regional-ems/' + row[field], row.name, row[field], '', 'Unresolved', 'Regional source listing', 'Regional EMS'));
  }
}

if (new Set(records.map(row => row.source_listing_ref)).size !== records.length) throw Error('Duplicate source listing route.');
const counts = () => ({ listing_rows: 0, county_assigned: 0, in_service_model_count: 0, in_service_partial: 0, dated_aed_only: 0,
  with_dated_owned_count: 0, with_dated_equipment_events: 0, with_payer_named_denials: 0,
  with_purchase_date: 0, with_payment_date: 0, with_direct_station_contact: 0, with_transport_billing: 0, with_payer_breakdown: 0, with_denials: 0, with_quality: 0 });
  with_purchase_date: 0, with_payment_date: 0, with_direct_station_contact: 0, with_transport_billing: 0,
  with_payer_breakdown: 0, with_denials: 0, with_quality: 0, with_equipment: 0, with_funding: 0,
  with_operations: 0, with_billing: 0, with_contacts: 0, with_stations: 0, with_service_areas: 0, with_procurement: 0 });
type Counts = ReturnType<typeof counts>;
function count(item: Counts, row: (typeof records)[number]) {
  item.listing_rows++;
  item.county_assigned += Number(Boolean(row.county_fips));
  item.in_service_model_count += Number(row.aed_inventory === 'In-service report with model and count');
  item.in_service_partial += Number(row.aed_inventory === 'In-service report, incomplete inventory');
  item.dated_aed_only += Number(row.aed_inventory === 'Dated AED evidence only');
  item.with_dated_owned_count += Number(Boolean(row.dated_owned_equipment_as_reported));
  item.with_dated_equipment_events += Number(Boolean(row.documented_equipment_events));
  item.with_payer_named_denials += Number(Boolean(row.payer_names_in_published_denials));
  item.with_purchase_date += Number(Boolean(row.documented_aed_purchase_dates));
  item.with_payment_date += Number(Boolean(row.documented_aed_payment_dates));
  item.with_direct_station_contact += Number(row.direct_station_contact_count > 0);
  item.with_transport_billing += Number(row.department_transport_billing === 'Published program totals');
  item.with_payer_breakdown += Number(row.payer_breakdown === 'Published payer breakdown');
  item.with_denials += Number(row.provider_denials === 'Public department figures with limited cohort');
  item.with_quality += Number(row.department_quality === 'Published measures in profile');
  item.with_equipment += row.with_equipment;
  item.with_funding += row.with_funding;
  item.with_operations += row.with_operations;
  item.with_billing += row.with_billing;
  item.with_contacts += row.with_contacts;
  item.with_stations += row.with_stations;
  item.with_service_areas += row.with_service_areas;
  item.with_procurement += row.with_procurement;
}
const byState = new Map([...states].sort().map(state => [state, counts()]));
const byCounty = new Map([...counties].filter(([id]) => prefixes.has(id.slice(0, 2))).sort().map(([id]) => [id, counts()]));
const total = counts();
for (const row of records) {
  count(total, row);
  count(byState.get(row.state)!, row);
  if (row.county_fips) count(byCounty.get(row.county_fips)!, row);
}

function writeCsv(file: string, rows: Record<string, unknown>[]) {
  const columns = Object.keys(rows[0]);
  function cell(value: unknown) {
    const text = String(value ?? '');
    const safe = /^[=+\-@\t\r\n]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  }
  writeFileSync(resolve(out, file), '\uFEFF' + [columns.join(','), ...rows.map(row => columns.map(key => cell(row[key])).join(','))].join('\r\n') + '\r\n');
}

mkdirSync(out, { recursive: true });
if (!snapshotOnly) {
  writeCsv('provider-source-coverage.csv', records.sort((a, b) => a.state.localeCompare(b.state) || a.county_fips.localeCompare(b.county_fips) || a.provider.localeCompare(b.provider)));
  writeCsv('neris-station-coverage.csv', stations);
}
const contacts = providerProfileEvidence.flatMap(evidence =>
  providerStationDirectories(evidence).flatMap(directory => directory.stations.flatMap(station => station.contact?.phone || station.contact?.email ? [{
    provider: evidence.registryName, registry_key: evidence.registryKey, neris_department_id: providerEvidenceNerisId(evidence) ?? '',
    station_number: station.number, station_address: station.address, phone: station.contact.phone ?? '',
    email: station.contact.email ?? '', source_date: station.contact.source.date, source: station.contact.source.url,
    directory_source_date: directory.source.date, directory_source: directory.source.url,
  }] : [])));
if (!snapshotOnly) {
  if (contacts.length) writeCsv('published-station-contacts.csv', contacts);
  writeCsv('state-coverage.csv', [...byState].map(([state, value]) => ({ state, ...regionalCounts(state), ...value })));
  writeCsv('county-coverage.csv', [...byCounty].map(([county_fips, value]) => ({ state: prefixes.get(county_fips.slice(0, 2)), county_fips, county: counties.get(county_fips), ...regionalCounts(prefixes.get(county_fips.slice(0, 2))!, county_fips), neris_station_rows: stationCounties.get(county_fips) ?? 0, ...value })));
}
function publishedCounts(row: Counts): EvidenceCoverageCounts {
  return { listings: row.listing_rows, owned: row.with_dated_owned_count,
    acquisitions: row.with_dated_equipment_events, payerMix: row.with_payer_breakdown, namedDenials: row.with_payer_named_denials,
    withEquipment: row.with_equipment, withFunding: row.with_funding, withOperations: row.with_operations,
    withQuality: row.with_quality, withBilling: row.with_billing, withContacts: row.with_contacts,
    withStations: row.with_stations, withServiceAreas: row.with_service_areas, withProcurement: row.with_procurement };
}
const listingsBySource = Object.fromEntries([...new Set(records.map(row => row.source_family))].sort().map(source => [
  source, records.filter(row => row.source_family === source).length,
]));
const distinctNativeRecordIds = new Set(records.map(row => row.registry_key).filter(Boolean)).size;
const evidenceMatchStatusCounts = Object.fromEntries([...new Set(records.map(row => row.evidence_match_status))].sort().map(status => [
  status, records.filter(row => row.evidence_match_status === status).length,
]));
function countByDimension(rows: typeof records, dimension: 'source_family' | 'evidence_match_status') {
  return Object.fromEntries([...new Set(rows.map(row => row[dimension]))].sort().map(value => [
    value, rows.filter(row => row[dimension] === value).length,
  ]));
}
function groupedListingCounts(
  keyOf: (row: typeof records[number]) => string | undefined,
  dimension: 'source_family' | 'evidence_match_status',
) {
  const groups = new Map<string, typeof records>();
  for (const row of records) {
    const key = keyOf(row);
    if (!key) continue;
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  return Object.fromEntries([...groups].sort(([a], [b]) => a.localeCompare(b)).map(([key, rows]) => [
    key, countByDimension(rows, dimension),
  ]));
}
const listingsBySourceByState = groupedListingCounts(row => row.state, 'source_family');
const listingsBySourceByCounty = groupedListingCounts(row => row.county_fips || undefined, 'source_family');
const evidenceMatchStatusByState = groupedListingCounts(row => row.state, 'evidence_match_status');
const evidenceMatchStatusByCounty = groupedListingCounts(row => row.county_fips || undefined, 'evidence_match_status');
const documentedServiceAreaRelationships = providerProfileEvidence.reduce((total, row) => total + (row.serviceAreas?.length ?? 0), 0);
const attachedFactObservations = providerProfileEvidence.reduce((total, row) => total +
  (row.equipment?.length ?? 0) + (row.funding?.length ?? 0) + (row.operations?.length ?? 0) +
  (row.quality?.length ?? 0) + (row.billing?.length ?? 0) + (row.billingDenials?.length ?? 0) +
  (row.payerMix?.length ?? 0) + (row.accountContext?.length ?? 0) + (row.contacts?.length ?? 0) +
  providerStationDirectories(row).reduce((n, item) => n + item.stations.length, 0) +
  (row.serviceAreas?.length ?? 0) + (row.identitySources?.length ?? 0) + (row.procurement?.length ?? 0), 0);
const publishedCoverage: EvidenceCoverageSnapshot = {
  schemaVersion: 2,
  source: 'Bundled source audit',
  snapshotDate: new Date().toISOString().slice(0, 10),
  coverageScope: 'Bundled public source listings and profile-attached public evidence only; not production database data or a census of active providers.',
  geography: {
    statesAndDistricts: byState.size,
    countyEquivalents: counties.size,
    countyEquivalentsWithListings: [...byCounty.values()].filter(row => row.listing_rows > 0).length,
    listingRowsWithCountyAssignment: records.filter(row => !!row.county_fips).length,
    listingRowsWithoutCountyAssignment: records.filter(row => !row.county_fips).length,
  },
  directory: {
    listingRows: records.length,
    distinctNativeRecordIds,
    listingsBySource,
    evidenceMatchStatusCounts,
    listingsBySourceByState,
    listingsBySourceByCounty,
    evidenceMatchStatusByState,
    evidenceMatchStatusByCounty,
    operatingOrganizationDenominator: null,
    operatingOrganizationLimit: 'A source record is not necessarily a distinct operating organization. Cross-registry duplicates, inactive records and directory-only listings are retained; active operating organizations have not been independently enumerated.',
  },
  stations: {
    departmentIdentities: neris.summary.eligibleDepartments,
    stationIdentities: neris.summary.eligibleStations,
    sourceCoordinates: neris.summary.sourceCoordinates,
    independentlyVerifiedOperatingStations: 0,
    verificationNote: 'NERIS station identities and coordinates are source listings, not confirmation of current operation, ownership, dispatch role or service area. No station was independently verified as currently operating in this audit.',
  },
  serviceAreas: {
    documentedRelationships: documentedServiceAreaRelationships,
    completeUniverseMeasured: false,
    note: 'These are explicit profile evidence relationships only. A located-at or headquarters county is not a service area; no complete national service-area universe is available.',
  },
  sourceInventory: {
    researchDate: sourceInventory.researchDate,
    entries: sourceInventory.sources.length,
    profileEvidenceIdentityKeys: providerProfileEvidence.length,
    attachedFactObservations,
    separationNote: 'Inventory entries describe candidate sources and limitations. Attached fact counts include only observations already linked to a profile identity in the bundled public evidence; the research inventory itself is not imported provider fact data.',
  },
  feeds: [
    { name: 'CMS NPPES ambulance-taxonomy snapshot', status: 'Bundled identity candidates', observedDate: national.sources.NPPES.reportingPeriod,
      connection: 'National snapshot in the public directory', attribution: 'NPI identifies a health-provider entity; it does not establish an operating EMS/fire agency or service area.' },
    { name: 'USFA fire department registry snapshot', status: 'Bundled legacy listings', observedDate: national.sources.USFA.retrievedAt,
      connection: 'National snapshot in the public directory; registry updates are retired', attribution: 'FDID is state-scoped; a listing does not confirm current operation, equipment or service area.' },
    { name: 'USFA NERIS department and station catalog', status: 'Bundled source review catalog', observedDate: neris.retrievedAt,
      connection: `${neris.summary.eligibleDepartments.toLocaleString()} department IDs and ${neris.summary.eligibleStations.toLocaleString()} station IDs`, attribution: 'Native NERIS IDs and parent links are retained; the catalog is not an operating-station verification.' },
    { name: 'State EMS provider sources', status: 'Three staged official rosters; three additional official lookup references; other jurisdictions use discovery routes',
      observedDate: 'See the state EMS source directory for source-specific dates',
      connection: 'Florida, Massachusetts and Ohio source listings are connected; Texas, Pennsylvania and Virginia have manual/source-directory references; New York includes a Westchester regional catalog.',
      attribution: 'State-licensed EMS identity is not a fire-department match, physical station or service-area record. Other state and district roster feeds are not connected.' },
    { name: 'Public clinical outcomes', status: 'No complete named-provider national feed',
      observedDate: 'Source-specific periods are retained on individual reports',
      connection: 'Selected agency publications are attached to exact reviewed identities; NEMSIS public research data is not named-agency data.',
      attribution: 'Regional or statewide outcomes remain at that source geography; restricted agency reports require authorized access.' },
    { name: 'Provider equipment and AED inventory', status: 'No complete national owner-attributed feed',
      observedDate: 'Source-specific dates are retained on individual observations',
      connection: 'Selected public agency reports and transactions are attached where the provider identity is explicit; public AED location directories remain location evidence.',
      attribution: 'A public AED location does not establish EMS/fire ownership. Agency inventory evidence or an explicitly authorized agency record may be required.' },
    { name: 'Local purchasing and grants', status: 'No complete national provider transaction feed',
      observedDate: 'Source-specific event and retrieval dates are retained',
      connection: 'Selected public records are reviewed individually and attached only to the named buyer/recipient when supported.',
      attribution: 'Awards, authorizations and contract ceilings do not establish delivery, current inventory or countywide provider ownership.' },
    { name: 'Authorized agency-only data', status: 'Not included in this public audit',
      observedDate: 'Not applicable',
      connection: 'Existing Replit role-gated source-record workflows remain separate from public evidence.',
      attribution: 'Agency input requires explicit authorization; no private source records or production database were read or changed.' },
  ],
  national: publishedCounts(total),
  byState: Object.fromEntries([...byState].map(([id, row]) => [id, publishedCounts(row)])),
  byCounty: Object.fromEntries([...byCounty].map(([id, row]) => [id, publishedCounts(row)])),
};
writeFileSync(resolve(out, 'public-provider-evidence-coverage.json'), JSON.stringify(publishedCoverage) + '\n');
if (!snapshotOnly) writeFileSync(resolve(out, 'summary.json'), JSON.stringify({ ...total, states: byState.size, counties: byCounty.size, distinct_mapped_station_contacts: contacts.length, neris_station_rows: stations.length, neris_station_rows_with_county: [...stationCounties.values()].reduce((a, b) => a + b, 0), public_aed_source_date: aedContext.sourceDate, public_aed_locations: aedContext.sourceRows - aedContext.unassigned,
  public_aed_unassigned: aedContext.unassigned, counties_with_public_aed_locations: Object.values(aedContext.byCounty).filter(Boolean).length,
  federal_award_query_through: procurement.throughDate, federal_award_query_states: Object.keys(procurement.byState).length,
  federal_award_candidates: procurementScopes.reduce((total, scope) => total + scope.awards.length, 0),
  counties_with_federal_award_candidates: procurementCountsByCounty.size, revision: process.env.PROVIDER_COVERAGE_REVISION ?? null }, null, 2) + '\n');
console.log(total);

// Optional runtime lookup for NERIS listings whose roster has a headquarters point but no county field.
const countyLookup = process.argv[3];
if (countyLookup) {
  const byDepartment = Object.fromEntries(records.flatMap(row =>
    row.registry_key.startsWith('NERIS:') && row.county_fips
      ? [[row.registry_key.slice('NERIS:'.length), row.county_fips]] : []));
  writeFileSync(countyLookup, JSON.stringify({ schemaVersion: 1, source: 'NERIS',
    retrievedAt: neris.retrievedAt, byDepartment }) + '\n');
}
