import {serviceTrace} from './serviceReviewTrace';
import {emptyReview,serviceReview,reviewKeys,type ReviewCount,type ServiceTrace} from '../src/services/serviceReviewEvidence';
import {operatingName} from '../src/services/rosterOperatingNames';
import {measureCoverage,nationalCoverage,type CoverageRow} from '../src/services/physicalCoverage';
import {buildProviderCardFacts} from '../src/services/providerCardIntelligence';
import {RetainedPathReview} from './retainedPathReview';
import {measureCommercialCoverage} from '../src/services/commercialCoverage';
import {segmentationByGeography} from '../src/services/providerSegmentationCoverage';
import {portfolioVendorPenetrationByGeography} from '../src/services/portfolioVendorPenetration';
import {authorityCoverage,providerAuthorityLinks} from '../src/services/procurementAuthorityInventory';
import {commercialPartyEvidence} from '../src/services/commercialPartyEvidence';
import reviewedOhioAgencyLinks from '../src/data/reviewedOhioAgencyLinks.json';
import northCarolinaCountyEms from '../src/data/northCarolinaCountyEms.json';
import northCarolinaRescueRoster from '../src/data/northCarolinaRescueRoster.json';
import nationalAmbulance from '../src/data/nationalAmbulanceReconciliation.json' with { type: 'json' };
import fireBillingIdentities from '../src/data/fireBillingIdentityMatches.json';
import {loadNativeBillingPairs,reviewReciprocalBilling,reciprocalBillingReportSha,reciprocalBillingCorroborationUrl,type ReciprocalBillingDecision} from './reciprocalBillingRecovery';
import { retainedPracticeCounty, retainedContactCounty, type RetainedContactLocality, type CountyPracticeLocation } from '../src/services/countyPracticeLocations';
import { loadAllMonthlySecondaryRows, practiceSourceObservation } from '../src/services/nppesMonthlySecondary';
import { joinMonthlyGeocodes, loadAllMonthlyGeocodeRows } from '../src/services/nppesMonthlyGeocode';
import { addressText } from '../src/services/providerLocationContract';
import {clinicalGeographyProfile,type ClinicalGeographyProfile} from '../src/services/clinicalGeographyEvidence';
import {buildPhysicianCandidateCoverage} from './physicianCandidateCoverage';
import {buildHeldClinicalRoster} from './clinicalRosterEvidence';
import { addOfficialSourceCoverage, accumulateProviderCoverage, profileEvidenceCategories, countDepartment, emptyCoverage, type Coverage, type EvidenceCategory } from '../src/services/departmentCoverage';
import {providerEquipmentReferenceRows,federalContractEquipmentNarratives,federalConflictEquipmentNarratives} from '../src/services/equipmentSourceRecovery';
import {stateEmsSourceObservation,retainedFederalRecipientCounty} from '../src/services/retainedFundingSource';
import {federalAwardDetailEdition} from './federalAwardDetails';
import { departmentAwards, openFemaAfgEdition, federalGrantDetailEdition, federalGrantDetailBySource, federalGrantArchiveEdition, federalGrantArchiveBySource } from './departmentAwards';
import { afgSourceObservation, retainedAfgRecipientCounty } from '../src/services/openFemaAfgAwards';
const retainedAfgRows=new Map(openFemaAfgEdition.records.map(row=>[row.id,row]));
import { femaPublicAssistanceEdition } from './femaPublicAssistanceAwards';
import { paSourceObservation } from '../src/services/femaPublicAssistance';
const retainedPaRows=new Map(femaPublicAssistanceEdition.records.map(row=>[row.id,row]));
assert.equal(retainedPaRows.size,femaPublicAssistanceEdition.uniqueSourceRows,'Duplicate or missing retained FEMA PA source IDs');
import { loadNerisMapState } from '../src/services/nerisStationMap';
import {medicareBillingShard,medicaidBillingShard,type OrganizationBillingReference} from '../src/services/retainedOrganizationBilling';
import {retainedNerisObservation,retainedNfirsObservation} from '../src/services/retainedOperationalEvidence';
import { archivedContactObservation, factSection, loadDepartmentBrief } from '../src/services/departmentBrief';
import { OperatorIndex, historicSites, historicStationObservation, matchHistoricStations, reportedStationCounty, corroboratedHistoricalStationCounty, type HistoricStationDisposition, type HistoricReportedPoint, type NativeUsfaHeadquarters } from './stationHistory';
import {createSourceCoverageGeography} from '../../../scripts/lib/sourceCoverageGeography.mts';
import { archivedContacts } from './archivedContacts';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { readFile as readSharedAsset, writeFile, mkdir } from 'node:fs/promises';
import {readFile,directBuildReadSnapshot} from './directBuildReads';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  departmentProfile,
  departmentKey,
  departmentAliases,
  isCombinedDepartment,
  profileSourceKey,
} from '../src/services/departmentIdentity';
import {
  parseProviderProfileRef,
  providerProfileHref,
  type ProviderProfileRef,
} from '../src/navigation/providerProfileUrl';
import {
  loadSourceDirectoryManifest,
  loadSourceDirectoryState,
  type SourceDirectoryRecord,
} from '../src/services/nationalSourceDirectory';
import { loadNationalLocationState } from '../src/services/nationalLocationSnapshot';
import { loadLegacyStationState } from '../src/services/usfaStationCatalog';
import { loadNerisStateCatalog } from '../src/services/nerisStationCatalog';
import { loadFloridaRoster } from '../src/services/floridaEmsRoster';
import { loadOhioRoster } from '../src/services/stateEmsRoster';
import { loadMassachusettsRoster } from '../src/services/massachusettsEmsRoster';
import { loadTexasReviewRoster } from '../src/services/texasEmsReviewRoster';
import { loadWestchesterCatalog } from '../src/services/westchesterEmsReview';
import { buildExactBillingIdentityLinks, type BillingIdentityCandidate, type BillingIdentityLink } from '../src/services/providerBillingIdentity';
import {
  loadPublicProviderProfile,
  type PublicProviderProfile,
} from '../src/services/publicProviderProfile';
import { retainedStreetCounty, sharedAddressCounty, reviewedLocalityCounty } from './retainedStreetCounty';
import type { DirectoryProvider } from '../src/services/providerCatalog';
import { findProviderEvidenceByConfirmedKeys, linkedBillingOrganization, providerProfileEvidence } from '../src/data/providerProfileEvidence';
import { loadUsfaProfileOperations } from '../src/services/usfaProfileOperations';
import {packUsfaGeographicRow,summarizeUsfaGeographicOperations,mergeUsfaStateSummaries,type UsfaGeographicRow,type UsfaGeographicSummary} from '../src/services/usfaGeographicOperations';
import {collectProductAccountEvidence,productAccountPlans} from '../src/services/productAccountQualification';
import {tpsPreparation as serviceCards} from '../src/services/tpsPreparation';
import {makeContext as serviceContext,routeKey as serviceKey} from '../src/services/providerSourceContextCore';
import {tpsServicePreparation} from '../src/services/tpsPreparation';
import {coachingWorkflowOptions as serviceCoaching} from '../src/services/fieldCoaching';
import {mergeDiscoverySourceContext as serviceDiscovery} from '../src/services/discoverySourceContextCore';
import { classifyProviderServices, mergeReportedCredentialServices } from '../src/services/providerServiceClassification';
import { buildPortfolioEquipmentPriority,portfolioPurchasingEvidence,portfolioDocumentaryPurchasingRecords, type PortfolioEquipmentProviderInput } from '../src/services/portfolioEquipmentPriority';
import { providerIntelligenceScopeFacts } from './intelligenceScopeFacts';
import { loadOfficialEligibilityInputs, buildOfficialEligibilityState } from './officialEligibilityInputs';
import { enrollmentSourceObservation, type MatchCandidate } from '../src/services/officialEligibilityEvidence';
import { reconcileWaRates, waRateObservation, waReportedServiceCounties, type WaRate, type WaRateShard } from '../src/services/waAmbulanceRates';
import { clinicalCoverageFlags, physicianCmsRecord, physicianCmsSnapshot, retainedPhysicianApiReceipts } from '../src/services/physicianCmsEvidence';
import { assertRetainedEvidence, observationKey } from '../src/services/reconcileProviderEvidence';
import type { FundingDisposition } from '../src/services/openFemaAfgAwards';
import { NationalReconciliation, fundingStatus, holdStatus, reportedFundingCountyIndex, type Route } from './nationalReconciliation';

import {retainedPhysicianRows,providerPhysicianRows,physicianSourceState} from '../src/services/providerPhysicianRelationships';
import {FieldLineageCatalog} from './fieldLineageCatalog';
import {verifySupplementalIntegration} from './integrationVerification';
const integrationEntries:{ref:ProviderProfileRef;counties:string[]}[]=[];
const fieldLineage=new FieldLineageCatalog();
const root = fileURLToPath(new URL('../public/', import.meta.url));
// Exercise exactly the same identity, location, checksum and roster loaders as a browser,
// using the assets being shipped in this build. A broken route fails the build.
const generatedFiles = new Map<string, string>();
// CI-only runtime receipt for the actual shared loader calls during the national
// assembly. Only relative asset names and counts; never payloads or query values.
const buildReceiptPath=process.env.ATLAS_BUILD_LOADER_RECEIPT;
type LoaderReceipt={asset:string;kind:'generated'|'retained';success:number;missing:number;failed:number};
const loaderReads=new Map<string,LoaderReceipt>();
function recordLoaderRead(asset:string,kind:LoaderReceipt['kind'],status:'success'|'missing'|'failed'){
 if(!buildReceiptPath)return;
 if(!/^[A-Za-z0-9_.\/-]+$/.test(asset)||asset.split('/').some(v=>v==='..'||v===''))throw Error('Unexpected build loader asset name');
 const key=kind+':'+asset;const record=loaderReads.get(key)??{asset,kind,success:0,missing:0,failed:0};record[status]++;loaderReads.set(key,record);
}
globalThis.fetch = async (input) => {
  const url = new URL(String(input), 'https://build.local');
  assert.equal(url.origin, 'https://build.local');
  // Use the exact newly built payload for compressed state ledger requests.
  const compressedGenerated=url.pathname.endsWith('.json.gz')?generatedFiles.get(url.pathname.slice(0,-3)):undefined;
  const generated = generatedFiles.get(url.pathname)??compressedGenerated;
  if (generated !== undefined) {recordLoaderRead(url.pathname.slice(1),'generated','success');return new Response(compressedGenerated!==undefined?gzipSync(generated):generated);}
  const file = path.resolve(root, '.' + url.pathname);
  assert.ok(file.startsWith(root));
  const asset='artifacts/ems-territory-intelligence/public/'+path.relative(root,file).split(path.sep).join('/');
  try {
    const bytes=await readSharedAsset(file);recordLoaderRead(asset,'retained','success');return new Response(bytes);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {recordLoaderRead(asset,'retained','missing');return new Response(null,{status:404});}
    recordLoaderRead(asset,'retained','failed');throw err;
  }
};

async function publishSnapshot(name: string, payload: string) {
  generatedFiles.set('/data/providers/' + name, payload);
  if (process.argv[2]) {
    const output = path.join(process.argv[2], name);
    // State-scoped ledger copies are served compressed only; keep the national originals unchanged.
    if (name.startsWith('reconciliation-scope-') || name.startsWith('reconciliation-research-')) {
      await writeFile(output + '.gz', gzipSync(payload));
      return;
    }
    await writeFile(output, payload);
    if (name === 'equipment-evidence-priority.json' || name.startsWith('reconciliation-source-')) {
      await writeFile(output + '.gz', gzipSync(payload));
    }
  }
}
await publishSnapshot('federal-award-details.json',JSON.stringify(federalAwardDetailEdition));
// Retain each exact original contract narrative at its existing funding-ledger
// destination. A legal recipient, historical action or text mention is not an
// installed asset, a verified end user, or an active purchasing opportunity.
const federalContractResearchById=new Map([
 ...federalAwardDetailEdition.records.map(r=>[r.id,federalContractEquipmentNarratives(r)] as const),
 ...(federalAwardDetailEdition.heldCountyConflicts??[]).map(r=>[r.id,federalConflictEquipmentNarratives(r)] as const),
]);
await publishSnapshot('federal-afg-award-details.json',JSON.stringify(federalGrantDetailEdition));
await publishSnapshot('federal-afg-archive.json',JSON.stringify(federalGrantArchiveEdition));
function afgWithFederalDetail(row:Parameters<typeof afgSourceObservation>[0]){const o=afgSourceObservation(row,openFemaAfgEdition.checked);const detail=federalGrantDetailBySource.get(o.sourceUrl),archive=federalGrantArchiveBySource.get(o.sourceUrl);return {...o,...(detail?{federalGrantDetail:detail}:{}),...(archive?{federalGrantArchive:archive}:{})};}
const readArchive = async (filename: string) =>
  gunzipSync(await readFile(new URL('./data/' + filename + '.json.gz', import.meta.url))).toString();
const nationalReview=emptyReview();
const stateReviews:Record<string,{total:ReviewCount;counties:Record<string,ReviewCount>}>={};
const nfirsArchive=await readFile(new URL('./data/nfirs-2024.json.gz',import.meta.url));
const nfirsArchiveSha256=createHash('sha256').update(nfirsArchive).digest('hex');
const nfirs = JSON.parse(gunzipSync(nfirsArchive).toString()) as Record<string, Record<string, [number, number]>>;
const emergencyServiceCodes = new Set(['A0427', 'A0429', 'A0430', 'A0431', 'A0433']);
const cmsAmbulanceOperators = new Map<string, string[]>();
const retainedOrganizationClaims=new Map<string,{medicareRows:number;medicaidYears:number}>();
const positiveRetainedMedicaidNpis=new Set<string>();
const retainedBillingReferences=new Map<string,OrganizationBillingReference>();
function billingReference(npi:string):OrganizationBillingReference{const ref=retainedBillingReferences.get(npi)??{npi};retainedBillingReferences.set(npi,ref);return ref;}
// CMS address state is source geography, not an operating county or service area.
const retainedMedicareIdentity=new Map<string,{name:string;city:string;state:string;groundEmergency2024:boolean}>();
const groundEmergencyCodes=new Set(['A0427','A0429','A0433']);
const retainedClaimCounts=(npi:string)=> {
  const entry=retainedOrganizationClaims.get(npi)??{medicareRows:0,medicaidYears:0};
  retainedOrganizationClaims.set(npi,entry);
  return entry;
};
for (let digit = 0; digit < 10; digit++) {
  const name = 'medicare-2024-' + digit;
  const data = await readArchive(name);
  await publishSnapshot(name + '.json', data);
  const edition = JSON.parse(data) as {checked:string;dataset:string;providers: Record<string, [string, string, string, string, [string, string, number, number | null][]]> };
  for (const [npi, [name, city, state, providerType, rows]] of Object.entries(edition.providers)) {
    assert.ok(!retainedMedicareIdentity.has(npi),'Duplicate retained Medicare NPI '+npi);
    retainedMedicareIdentity.set(npi,{name,city,state,groundEmergency2024:providerType==='Ambulance Service Provider'&&rows.some(([code,,,units])=>groundEmergencyCodes.has(code)&&units!==null&&units>0)});
    retainedClaimCounts(npi).medicareRows=rows.length;
    billingReference(npi).medicare={shard:medicareBillingShard(npi),dataset:edition.dataset,checked:edition.checked,rowCount:rows.length};
    if (providerType !== 'Ambulance Service Provider') continue;
    if (!rows.some(([code, , , units]) => emergencyServiceCodes.has(code) && units !== null && units > 0)) continue;
    const operators = cmsAmbulanceOperators.get(state) ?? [];
    operators.push(npi);
    cmsAmbulanceOperators.set(state, operators);
  }
}
for(let prefix=10;prefix<=19;prefix++){
  const entries=JSON.parse(await readFile(new URL('../public/data/medicaid/'+prefix+'.json',import.meta.url),'utf8')) as Record<string,Record<string,[number,number]>>;
  for(const [npi,years] of Object.entries(entries)){
    retainedClaimCounts(npi).medicaidYears=Object.keys(years).length;
    if(Object.values(years).some(row=>row[0]>0))positiveRetainedMedicaidNpis.add(npi);
    const ref=billingReference(npi);assert.ok(!ref.medicaid,'Duplicate retained Medicaid NPI '+npi);
    ref.medicaid={shard:medicaidBillingShard(npi),years:Object.keys(years).sort()};
  }
}
const zctaCounty = JSON.parse(await readArchive('single-county-zcta')) as Record<string, string>;
const censusCounties = JSON.parse(await readFile(new URL('../../../scripts/fixtures/census-2026-county-identities.json', import.meta.url), 'utf8')) as {
  counties: { GEOID: string; USPS: string; NAME: string }[];
};
const censusCountyState = new Map(censusCounties.counties.map(({ GEOID, USPS }) => [GEOID, USPS]));
const manifest = await loadSourceDirectoryManifest();
const nativeBillingPairs=await loadNativeBillingPairs();
const reciprocalBillingAudit=new Map<string,ReciprocalBillingDecision>();
const reciprocalTargetCounts=new Map<string,number>();
for(const p of nativeBillingPairs)reciprocalTargetCounts.set(p.donorPrimaryKey,(reciprocalTargetCounts.get(p.donorPrimaryKey)??0)+1);
const reservedExplicitBillingNpis=new Set<string>(Object.values(fireBillingIdentities));
for(const e of providerProfileEvidence){const n=linkedBillingOrganization(e.registryKey,e);if(n)reservedExplicitBillingNpis.add(n);}
const jurisdictionCodes=Object.keys(manifest.byState);
assert.ok(nativeBillingPairs.every(p=>jurisdictionCodes.includes(p.state)),'Unsupported native billing pair state');
const fundingCountyLookup=reportedFundingCountyIndex(censusCounties.counties.filter(c=>manifest.countyNames[c.GEOID]));
const ohioLocalityCounties = JSON.parse(await readFile(
  new URL('./data/ohio-place-counties.json', import.meta.url), 'utf8',
)).places as Record<string, string>;
const providerLocalities = JSON.parse(await readArchive('provider-locality-counties')) as {
  zipLocalities: Record<string, string>;
  ohioLocalities: Record<string, string>;
  massachusettsAddressEvidence: {
    matches: Record<string, { countyFips: string; matchedAddress: string }>;
    unresolved: Record<string, string>;
  };
};
const normalizedLocality = (city?: string) => city?.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '') ?? '';
const countyNameKey = (name: string) => normalizedLocality(name.replace(/ County$/i, ''));
const ohioRosterName = (name: string) => normalizedLocality(name.toLowerCase()
  .replace(/&/g, ' and ')
  .replace(/\b(?:twp|tp)\b/g, 'township')
  .replace(/\bdept\b/g, 'department')
  .replace(/\bdiv\b/g, 'division')
  .replace(/\bvol\b/g, 'volunteer')
  .replace(/\bmt\b/g, 'mount')
  .replace(/\b(?:inc|of|the|city|village)\b/g, ' '));
const ohioRosterCity = (city: string) => normalizedLocality(city.toLowerCase()
  .replace(/\bmt\b/g, 'mount').replace(/\bst\b/g, 'saint').replace(/\btwp\b/g, 'township'));
const ohioRosterKey = (name: string, city: string) => ohioRosterName(name) + ':' + ohioRosterCity(city);
const westchesterMailingCounties = new Map([
  // The regional council and the municipalities identify these Pelham headquarters in Westchester.
  ['NY-WREMSCO:row:59:37dbdee86094829c', '36119'],
  ['NY-WREMSCO:row:75:c6717bb55281bc15', '36119'],
]);
const texasCountyByName = new Map([...censusCountyState].flatMap(([fips, state]) =>
  state === 'TX' && manifest.countyNames[fips]
    ? [[countyNameKey(manifest.countyNames[fips]), fips] as const]
    : [],
));
const texasRows=(await loadTexasReviewRoster()).records;
const texasMailingCounties = new Map(texasRows.flatMap((row) => {
  const fips = row.state.trim().toUpperCase() === 'TX' &&
    texasCountyByName.get(countyNameKey(row.mailingCounty?.trim() ?? ''));
  return fips ? [[row.sourceKey, fips] as const] : [];
}));
const [secondaryRows, allPracticeGeocodes] = await Promise.all([
  loadAllMonthlySecondaryRows(),
  loadAllMonthlyGeocodeRows(),
]);
function groupByNpi<T extends { parentNpi: string }>(rows: T[]) {
  const result = new Map<string, T[]>();
  for (const row of rows) {
    const values = result.get(row.parentNpi) ?? [];
    values.push(row);
    result.set(row.parentNpi, values);
  }
  return result;
}
const practicesByNpi = groupByNpi(secondaryRows);
const coordinatesByNpi = groupByNpi(allPracticeGeocodes);
const countyPracticeLocations = new Map<string, CountyPracticeLocation[]>();
const linkedPracticeRows = new Set<string>();
// Billing identity routes are retained separately from operational county membership.
const billingPracticeCandidates=new Map<string,Map<string,{ref:ProviderProfileRef;name:string}>>();
const practiceDisposition=new Map<string,{status:'linked_operating_identity'|'linked_billing_identity'|'ambiguous_billing_identity'|'no_verified_provider_route';ref?:ProviderProfileRef;county?:string;candidateRefs?:ProviderProfileRef[]}>();
const archivedContactLocalities=new Map<string,RetainedContactLocality>();
const usfaHeadquarters=new Map<string,NativeUsfaHeadquarters>();
const operatorIndex=new OperatorIndex();
const allContacts = await archivedContacts(archivedContactLocalities,usfaHeadquarters,operatorIndex);
const historicalStationPoints=new Map<string,HistoricReportedPoint>();
const siteArchive = await historicSites(historicalStationPoints);
const stationBoundaries=JSON.parse(await readFile(new URL('../public/data/us-counties-boundaries.json',import.meta.url),'utf8')) as {features:Parameters<typeof createSourceCoverageGeography>[0]};
const stationBoundaryFeatures=stationBoundaries.features.filter(f=>censusCountyState.has(f.id));
assert.equal(stationBoundaryFeatures.length,censusCountyState.size,'Historical source county boundary coverage');
assert.equal(new Set(stationBoundaryFeatures.map(f=>f.id)).size,censusCountyState.size);
assert.ok(stationBoundaryFeatures.every(f=>censusCountyState.get(f.id)===f.properties.STATE_CODE),'Historical source county boundary state mismatch');
const {countyAtPoint:stationCountyAtPoint}=createSourceCoverageGeography(stationBoundaryFeatures,censusCountyState,new Set(censusCountyState.values()));
const historicSiteRows=new Map([...siteArchive].flatMap(([state,sites])=>sites.map(site=>[state+'/'+site.OBJECTID,site] as const)));
assert.equal(historicSiteRows.size,[...siteArchive.values()].reduce((n,sites)=>n+sites.length,0));
const operationsByState:Record<string,Record<string,number>>={};
const usfaOperationsByState:Record<string,UsfaGeographicSummary>={};
const linkedContactKeys=new Set<string>();
const counts = {
  renderableBriefs: 0,
  equipment: 0,
  quality: 0,
  funding: 0,
  medicaid: 0,
  medicare: 0,
  nfirs: 0,
  historicStationRecords: 0,
  historicStationPhones: 0,
  withPublishedPhone: 0,
  states: 0,
  sourceRoutes: 0,
  profiles: 0,
  countyAssigned: 0,
  countyFromZcta: 0,
  countyFromMailingRoster: 0,
  countyFromLocality: 0,
  countyFromFederalLocality: 0,
  countyFromCensusAddress: 0,
  countyFromCorroboratedRoster: 0,
  countyFromRegionalDirectory: 0,
  countyConflicts: 0,
  noCountyDirectory: 0,
  secondaryPracticeRows: 0,
  secondaryPracticeCountyRows: 0,
  secondaryPracticeCountyFromZcta: 0,
  secondaryPracticeCountyFromLocality: 0,
  secondaryPracticeProfiles: 0,
  mappedLocations: 0,
  staffing: 0,
  agencyEvidence: 0,
  nerisIncidentProfiles: 0,
  nerisDepartmentFactProfiles: 0,
  nerisCapabilityProfiles: 0,
  nppesIdentityLinks: 0,
};
const equipmentEvidencePriorityInputs: PortfolioEquipmentProviderInput[] = [];
const counties = new Set<string>();
const attachedEvidence = new Set<string>();
const commercialDeliveryChecks={profiles:0,funding:0,serviceCapabilities:0};
const retainedPathReview = buildReceiptPath ? new RetainedPathReview() : undefined;
if(retainedPathReview)for(const evidence of providerProfileEvidence)retainedPathReview.provider(evidence);
type PhysicianRoute = {state:string;route:string;counties:string[]};
const physicianRoutes = new Map<string, PhysicianRoute[]>();
const clinicalProfiles:ClinicalGeographyProfile[]=[];
const organizationClaimRoutes = new Map<string, PhysicianRoute[]>();
const physicianRowCounts = (npi:string) => {
  const record=physicianCmsRecord(npi);
  return {annual:record?.annual ? 1 : 0,procedures:record?.procedures?.length??0,measures:record?.measures?.length??0,scores:record?.scores?.length??0};
};
type PhysicianRowCounts=ReturnType<typeof physicianRowCounts>;
const retainedEvidenceByKey = new Map(providerProfileEvidence.map(entry => [entry.registryKey, entry]));
const fundingReconciliationByState:Record<string,Record<string,Record<string,number>>>={};
let duplicatePublicAssistanceRows=0;
const publicAssistanceTotals = {
  sourceRows: 0,
  eligibleAndObligatedRows: 0,
  attachedRows: 0,
  ambiguousRows: 0,
  unmatchedRows: 0,
  profileCount: 0,
};
const openFemaAfgTotals = {
  sourceRows: 0,
  attachedRows: 0,
  ambiguousRows: 0,
  unmatchedRows: 0,
  profileCount: 0,
};
type Member = { ref: ProviderProfileRef; profile: PublicProviderProfile };
assert.deepEqual(Object.keys(nationalAmbulance.states).sort(), Object.keys(manifest.byState).sort(), 'Nationwide ambulance reconciliation scope');
await publishSnapshot('national-ambulance-reconciliation.json', JSON.stringify({
  schemaVersion: nationalAmbulance.schemaVersion,
  baseline: nationalAmbulance.baseline,
  nppesEdition: nationalAmbulance.nppesEdition,
  medicareYear: nationalAmbulance.medicareYear,
  states: nationalAmbulance.states,
}));
const officialEligibility = await loadOfficialEligibilityInputs();
const waRateEdition = JSON.parse(await readFile(new URL('../../../research/financial-intelligence/wa-ground-ambulance-locally-set-rates-2026-12-02.json', import.meta.url), 'utf8')) as {observedOn:string;sourceUrl:string;count:number;rows:Omit<WaRate,'sourceRow'>[]};
assert.equal(waRateEdition.count,643);
assert.equal(waRateEdition.rows.length,waRateEdition.count);
assert.equal(waRateEdition.observedOn,'2026-12-02');
assert.equal(waRateEdition.sourceUrl,'https://data.wa.gov/d/r9b2-b8ff');
const reconciliation=new NationalReconciliation(Object.keys(manifest.byState).sort(),censusCountyState);
const datasets=[
  ['provider-geography','Provider geographic placement','Canonical provider route','{state}.json'],
  ['neris-incidents','NERIS incident summaries','Department source row','registry/neris-incidents/index.json'],
  ['neris-departments','NERIS department facts','Department source row','registry/neris-department-facts/index.json'],
  ['nfirs-incidents','NFIRS incident summaries','Department source row','nfirs-{state}.json'],
  ['provider-identities','Canonical source identities','Source identity association','clinical-linkage-{state}.json'],
  ['provider-facts','Rendered provider evidence','Provider and fact category','clinical-linkage-{state}.json'],
  ['physician-cms','Physician CMS','Physician NPI','clinical-coverage-national.json'],
  ['physician-annual','Physician annual utilization','Retained physician source row','providerPhysicianCmsSnapshot.json + providerSupplementalPhysicianCmsSnapshot.json'],
  ['physician-procedures','Physician procedures','Retained physician source row','providerPhysicianCmsSnapshot.json + providerSupplementalPhysicianCmsSnapshot.json'],
  ['physician-measures','Physician quality measures','Retained physician source row','providerPhysicianCmsSnapshot.json + providerSupplementalPhysicianCmsSnapshot.json'],
  ['physician-scores','Physician MIPS scores','Retained physician source row','providerPhysicianCmsSnapshot.json + providerSupplementalPhysicianCmsSnapshot.json'],
  ['organization-billing','Medicare and Medicaid','Billing NPI','billing-reconciliation-national.json'],
  ['nppes-practices','NPPES secondary practices','Source address row','practice-reconciliation-national.json'],
  ['funding-afg','FEMA firefighter grants','Source award row','funding-reconciliation-{state}.json'],
  ['funding-pa','FEMA public assistance','Source project row','funding-reconciliation-{state}.json'],
  ['funding-other','Federal contracts and Texas grants','Source award row','funding-reconciliation-{state}.json'],
  ['funding-state-ems','State EMS awards','Source award row','funding-reconciliation-{state}.json'],
  ['historical-stations','Historical stations','Source station row','operations-reconciliation-{state}.json'],
  ['archive-contacts','Archived provider contacts','Source identity contact','operations-reconciliation-national.json'],
  ['official-enrollment','Official Medicare enrollment','Enrollment row','official-eligibility-reconciliation.json'],
  ['official-credential','Missouri credentials','Credential row','official-eligibility-reconciliation.json'],
  ['wa-rates','Washington ambulance rates','Rate source row','wa-ambulance-rate-reconciliation.json'],
  ['wa-contractors','Washington contractor links','Contractor relationship','wa-ambulance-rate-reconciliation.json'],
] as const;
for(const [id,label,grain,source] of datasets)reconciliation.register(id,label,grain,source);
const contactRoutes=new Map<string,Route[]>();
const nativeRoutes=new Map<string,Route[]>();
const nfirsRendered=new Set<string>();
const nerisRendered=new Set<string>();
const sourceRouteKey=(state:string,key:string)=>state+'/'+key;
const fundIds={afg:'funding-afg',publicAssistance:'funding-pa',other:'funding-other',stateEms:'funding-state-ems'} as const;
const officialAudit: Record<string, ReturnType<typeof buildOfficialEligibilityState>['audit']> = {};
const nationalClinicalCoverage=emptyCoverage();
const locationCoverage:Record<string,CoverageRow>={};
const stateClinicalCoverage:Record<string,Coverage>={};
type PartyCounts={profilesEvaluated:number;profilesWithParties:number;relationships:number;byRole:Record<string,number>};
const emptyPartyCounts=():PartyCounts=>({profilesEvaluated:0,profilesWithParties:0,relationships:0,byRole:{}});
const partyNational=emptyPartyCounts(),partyStates:Record<string,PartyCounts>={};
for (const state of Object.keys(manifest.byState).sort()) {
  const stateEquipmentStart=equipmentEvidencePriorityInputs.length;
  fieldLineage.start(state);
  const partyState=partyStates[state]=emptyPartyCounts();
  await publishSnapshot('ambulance-operators-' + state + '.json', JSON.stringify(cmsAmbulanceOperators.get(state) ?? []));
  const [registry, neris, locations] = await Promise.all([
    loadSourceDirectoryState(state),
    loadNerisStateCatalog(state),
    loadNationalLocationState(state),
  ]);
  assert.ok(locations, 'Location edition failed validation for ' + state);
  const refs: ProviderProfileRef[] = [];
  const add = (source: ProviderProfileRef['source'], ids: string[]) =>
    refs.push(...ids.map((id) => ({ source, id, state })));
  add(
    'registry',
    registry.map((r) => r[0]),
  );
  add(
    'neris',
    neris.departments.map((r) => r.id),
  );
  if (state === 'FL')
    add(
      'state-ems',
      (await loadFloridaRoster()).records
        .filter((r) => r.headquartersState === state)
        .map((r) => r.identifier),
    );
  if (state === 'OH')
    add(
      'state-ems',
      (await loadOhioRoster()).records.map((r) => r.identifier),
    );
  if (state === 'MA')
    add(
      'state-ems',
      (await loadMassachusettsRoster()).records.map((r) => r.identifier),
    );
  if (state === 'TX')
    add(
      'regional-ems',
      (await loadTexasReviewRoster()).records.map((r) => r.sourceKey),
    );
  if (state === 'NY')
    add(
      'regional-ems',
      (await loadWestchesterCatalog()).records.map((r) => r.reviewKey),
    );
  const byAccount = new Map<string, Member[]>();
  for (const ref of refs) {
    const canonical = departmentProfile(ref);
    const url = providerProfileHref(ref);
    const parsed = parseProviderProfileRef(new URLSearchParams(url.slice(1)).get('profile')!);
    assert.deepEqual(parsed, canonical, 'Unreachable route ' + url);
    const profile = await loadPublicProviderProfile(ref);
    assert.ok(
      profile?.name && profile.stateCode === state && profile.identifier && profile.source.name,
      'No source detail for ' + url,
    );
    if (profile.identity?.sourceName === 'NPPES') {
      assert.ok(manifest.sources.NPPES.stagedAt, 'Missing NPPES edition timestamp');
      assert.equal(profile.identity.retrievedAt, manifest.sources.NPPES.stagedAt, 'NPPES retrieval time drift on ' + url);
      assert.equal(profile.identity.sourceDate, manifest.sources.NPPES.reportingPeriod);
    }
    const siblings = byAccount.get(url) ?? [];
    siblings.push({ ref, profile });
    byAccount.set(url, siblings);
  }
  if (state === 'OH') {
    for (const [code, link] of Object.entries(reviewedOhioAgencyLinks)) {
      const ref: ProviderProfileRef = { state, source: 'state-ems', id: code };
      assert.equal(profileSourceKey(departmentProfile(ref)), link.canonicalKey, 'Ohio alias destination changed: ' + code);
      const members = byAccount.get(providerProfileHref(ref)) ?? [];
      const source = members.find(member => member.ref.id === code);
      const target = members.find(member => profileSourceKey(member.ref) === link.canonicalKey);
      assert.equal(source?.profile.name, link.stateRosterName, 'Ohio roster identity needs review: ' + code);
      assert.equal(target?.profile.name, link.registryName, 'Federal registry identity needs review: ' + link.canonicalKey);
    }
  }
  // County navigation only. No identity merge, operating coverage or map pin.
  const addressContext=new Map<string,Set<string>>();
  const addressKey=(name:string,street:string,city:string,zip:string)=>
    [name,street,city,zip].map(v=>v.toUpperCase().replace(/[.,]/g,'').replace(/\s+/g,' ').trim()).join('|');
  const recordCounty=(k:string,fips:string)=>{
    if(censusCountyState.get(fips)!=='TX'||!manifest.countyNames[fips])return;
    const values=addressContext.get(k)??new Set<string>();values.add(fips);addressContext.set(k,values);
  };
  const texasAddresses=new Map<string,string>();
  if(state==='TX'){
    for(const row of texasRows){
      if(row.state!=='TX'||!row.city||!row.addressAsReported||row.mailingAddress2||!row.zip)continue;
      const k=addressKey(row.name,row.addressAsReported,row.city,row.zip);
      texasAddresses.set(row.sourceKey,k);
      const county=texasMailingCounties.get(row.sourceKey);
      if(county)recordCounty(k,county);
    }
    for(const loc of locations.entries.values()){
      if(loc.source!=='NPPES'||loc.status!=='mapped'||!loc.match||loc.match.method!=='census-address-range'||!loc.countyFips||
        (loc.sourceCounty&&loc.sourceCounty!==loc.countyFips)||loc.address.state!=='TX')continue;
      recordCounty(addressKey(loc.name,loc.address.street,loc.address.city,loc.address.zip),loc.countyFips);
    }
  }
  const ohioCorroboration = new Map<string, Set<string>>();
  if (state === 'OH') {
    for (const members of byAccount.values()) {
      for (const { ref, profile } of members) {
        if (ref.source !== 'registry' && ref.source !== 'neris') continue;
        if (!profile.countyFips || !profile.city || profile.withholdGeography) continue;
        const aliases = [profile.name, ...(profile.registryFields ?? [])
          .filter(field => ['Registered name', 'Other organization name', 'Operating name'].includes(field.label))
          .map(field => field.value)];
        for (const name of aliases) {
          const key = ohioRosterKey(name, profile.city);
          const observed = ohioCorroboration.get(key) ?? new Set<string>();
          observed.add(profile.countyFips);
          ohioCorroboration.set(key, observed);
        }
      }
    }
  }
  const registryById = new Map(registry.map(row => [row[0], row]));
  const rawRegistry = JSON.parse(await readFile(
    new URL('../public/registry/national/' + state + '.json', import.meta.url), 'utf8',
  )) as SourceDirectoryRecord[];
  const billingCandidates: BillingIdentityCandidate[] = [...byAccount.values()].flatMap((members) => {
    const ref = departmentProfile(members[0].ref);
    if (members.some((member) => member.ref.source === 'registry' && member.ref.id.startsWith('nppes:'))) return [];
    const profileKey = profileSourceKey(ref);
    const identities = members.flatMap(({ profile }) => {
      const names = new Set([
        profile.identity?.name,
        profile.name,
        ...(profile.registryFields ?? [])
          .filter((field) => ['Legal name', 'Registered name', 'License name as reported'].includes(field.label))
          .map((field) => field.value),
      ].filter((value): value is string => !!value?.trim()));
      if (!profile.city || !profile.zip) return [];
      return [...names].map((name) => ({ name, city: profile.city!, postalCode: profile.zip! }));
    });
    return identities.length ? [{ profileKey, stateCode: state, identities }] : [];
  });
  const billingIdentityLinks = buildExactBillingIdentityLinks(
    billingCandidates,
    rawRegistry.filter((row) => row[1] === 'NPPES'),
  );
  const federalBilling = nationalAmbulance.billing[state as keyof typeof nationalAmbulance.billing] ?? [];
  const federalOperating = nationalAmbulance.operating[state as keyof typeof nationalAmbulance.operating] ?? [];
  const usedBillingNpis = new Set(Object.values(billingIdentityLinks).map(link => link.npi));
  for (const link of federalBilling) {
    const ref = { state, source: 'registry', id: 'usfa:' + link.target.slice(5) } as const;
    const members = byAccount.get(providerProfileHref(ref));
    const member = members?.find(item => item.ref.id === ref.id);
    const raw = rawRegistry.find(row => row[0] === 'nppes:' + link.npi);
    assert.ok(members && member && profileSourceKey(departmentProfile(ref)) === link.target, 'Missing matched public billing target ' + link.target);
    assert.equal(member.profile.name, link.providerName, 'Billing target name changed for ' + link.target);
    assert.ok(raw && raw[2] === link.legalName && !raw[9], 'Billing organization changed for ' + link.target);
    assert.ok(!billingIdentityLinks[link.target] && !usedBillingNpis.has(link.npi), 'Existing billing association for ' + link.target);
    assert.ok(!linkedBillingOrganization(link.target, findProviderEvidenceByConfirmedKeys([link.target])),
      'Existing explicit billing association for ' + link.target);
    assert.ok(!members.some(item => item.ref.id.startsWith('nppes:'))
      && !byAccount.has(providerProfileHref({ state, source: 'registry', id: 'nppes:' + link.npi })),
      'An NPPES route is already present for ' + link.target);
    billingIdentityLinks[link.target] = {
      npi: link.npi, sourceUrl: raw[11], matchBasis: link.basis as BillingIdentityLink['matchBasis'],
      ...('corroborationUrl' in link ? { corroborationUrl: link.corroborationUrl } : {}),
    };
    usedBillingNpis.add(link.npi);
  }
  // Reuse the independently retained native reciprocal identity population,
  // not just the original December 1 ground-Medicare cohort. Never replace a
  // billing link, merge an operating identity, or borrow source geography.
  const rawById=new Map(rawRegistry.map(r=>[r[0],r]));
  for(const pair of nativeBillingPairs.filter(p=>p.state===state)){
    const npi=pair.cmsNativeRecord.npi,target=pair.donorPrimaryKey;
    const ref={state,source:'registry',id:'usfa:'+target.slice(5)} as const;
    const members=byAccount.get(providerProfileHref(ref));
    const member=members?.find(m=>m.ref.source==='registry'&&m.ref.id===ref.id);
    const aliases=departmentAliases(state,target);
    const explicit=linkedBillingOrganization(target,findProviderEvidenceByConfirmedKeys([target,...aliases]));
    const existing=billingIdentityLinks[target]?.npi;
    const existingSame=existing===npi||explicit===npi||aliases.includes('NPI:'+npi);
    const reserved=!!existing||!!explicit||usedBillingNpis.has(npi)||reservedExplicitBillingNpis.has(npi)||
      aliases.some(k=>k.startsWith('NPI:'))||!!members?.some(m=>m.ref.id.startsWith('nppes:'))||
      registryById.has('nppes:'+npi)||jurisdictionCodes.some(st=>!!departmentKey(st,'NPI:'+npi));
    const decision=reviewReciprocalBilling({pair,nppes:rawById.get('nppes:'+npi),usfa:rawById.get(ref.id),
      target:member&&profileSourceKey(departmentProfile(ref))===target?{name:member.profile.name,county:member.profile.countyFips,route:'registry/'+ref.id}:undefined,
      activeNppesName:allContacts.get('NPI:'+npi)?.state===state?allContacts.get('NPI:'+npi)?.agency:undefined,
      hasRetainedPayer:retainedOrganizationClaims.has(npi),medicare:retainedMedicareIdentity.get(npi),positiveMedicaid:positiveRetainedMedicaidNpis.has(npi),
      targetPairCount:reciprocalTargetCounts.get(target)??0,existingSame,reserved});
    assert.ok(!reciprocalBillingAudit.has(npi));reciprocalBillingAudit.set(npi,decision);
    if(decision.status!=='linked')continue;
    billingIdentityLinks[target]={npi,sourceUrl:'https://npiregistry.cms.hhs.gov/provider-view/'+npi,
      matchBasis:'Reciprocal CMS and USFA source identity',corroborationUrl:reciprocalBillingCorroborationUrl};
    usedBillingNpis.add(npi);
  }
  await publishSnapshot('billing-links-' + state + '.json', JSON.stringify(billingIdentityLinks));
  counts.nppesIdentityLinks += Object.keys(billingIdentityLinks).length;
  const byParent = new Map<string, Map<string, { county: string; city: string; basis: string }>>();
  const stationMap = await loadNerisMapState(state);
  for (const station of stationMap.rows) {
    if (station.parentNameConflict || !station.countyFips) continue;
    const key = profileSourceKey(departmentProfile({ state, source: 'neris', id: station.parentId }));
    const places = byParent.get(key) ?? new Map();
    const city = station.address[2] || '';
    places.set(station.countyFips + '/' + city.toLowerCase(), {
      county: station.countyFips,
      city,
      basis: 'Reported station',
    });
    byParent.set(key, places);
  }
  const rows: DirectoryProvider[] = [];
  const stationOperatingNames=new Map<string,string[]>();
  const contacts: Record<string, NonNullable<ReturnType<typeof allContacts.get>>> = {};
  for (const [url, members] of byAccount) {
    const ref = departmentProfile(members[0].ref);
    const main = members.find((m) => m.ref.source === ref.source && m.ref.id === ref.id);
    assert.ok(main, 'Missing canonical account ' + url);
    const p = main.profile,
      key = profileSourceKey(ref);
    let linkedPractices = 0;
    const sameStatePracticeCounties = new Map<string, { county: string; city: string; basis: string }>();
    for (const member of members) {
      if (!member.ref.id.startsWith('nppes:')) continue;
      const npi = member.ref.id.slice(6);
      const sourceRows = practicesByNpi.get(npi) ?? [];
      const geocodes = joinMonthlyGeocodes(npi, sourceRows, coordinatesByNpi.get(npi) ?? []);
      const indexedRows = new Map(geocodes.map((row) => [row.sourceKey, row]));
      for (const row of sourceRows) {
        assert.equal(row.parentState, state, 'NPPES location edition parent state mismatch');
        assert.ok(!linkedPracticeRows.has(row.sourceKey), 'Duplicate NPPES parent location link');
        linkedPracticeRows.add(row.sourceKey);
        practiceDisposition.set(row.sourceKey,{status:'linked_operating_identity',ref});
        linkedPractices++;
        const addressCounty = indexedRows.get(row.sourceKey)?.censusCountyAsReported;
        const placement=retainedPracticeCounty(row.address,addressCounty,zctaCounty,providerLocalities.zipLocalities,censusCountyState,manifest.countyNames,row.sourceKey,row.sourceRow);
        if(!placement)continue;
        const {county,countyBasis}=placement;
        const locations = countyPracticeLocations.get(county) ?? [];
        locations.push({
          key: row.sourceKey, record: ref, name: p.name, npi,
          address: addressText(row.address), city: row.address.city, reportingPeriod: row.parentSourceDate,
          countyBasis,
          ...(placement.countyEvidence?{countyEvidence:placement.countyEvidence}:{}),
        });
        if (countyBasis==='Census 2020 ZIP area') counts.secondaryPracticeCountyFromZcta++;
        if (countyBasis==='USGS and Census locality match') counts.secondaryPracticeCountyFromLocality++;
        countyPracticeLocations.set(county, locations);
        practiceDisposition.set(row.sourceKey,{status:'linked_operating_identity',ref,county});
        if (row.address.state === state) {
          const city = row.address.city;
          sameStatePracticeCounties.set(county + '/' + city.toLowerCase(), {
            county, city, basis: 'Reported NPPES practice address · ' + countyBasis,
          });
        }
        counts.secondaryPracticeCountyRows++;
      }
    }
    counts.secondaryPracticeRows += linkedPractices;
    if (linkedPractices) counts.secondaryPracticeProfiles++;
    const evidence = findProviderEvidenceByConfirmedKeys([key]);
    let hasPhone = false;
    // A retained alias can be in the verified department crosswalk without
    // possessing its own current directory row. Reuse that exact relationship.
    for (const sourceKey of new Set([...members.map(m=>profileSourceKey(m.ref)),...departmentAliases(state,key)])) {
      const info = allContacts.get(sourceKey);
      if(info&&(info.state===state||sourceKey.startsWith('NPI:'))){
        contacts[sourceKey]=info;
        hasPhone ||= info.state===state&&!!info.phone;
      }
    }
    // Retain billing-only contact records with their original organization identity.
    // Do not count them as verified operational headquarters phones.
    const billingContactNpis=[billingIdentityLinks[key]?.npi,linkedBillingOrganization(key,evidence)].filter((npi):npi is string=>!!npi);
    for(const npi of billingContactNpis){
      const sourceKey='NPI:'+npi,info=allContacts.get(sourceKey);
      if(info)contacts[sourceKey]=info;
    }
    if (hasPhone) counts.withPublishedPhone++;
    const associatedCounties = new Set(
      members.flatMap((m) => (m.profile.countyFips ? [m.profile.countyFips] : [])),
    );
    const recordedCounty =
      p.countyFips ||
      (!p.withholdGeography && associatedCounties.size === 1 ? [...associatedCounties][0] : '');
    const canUseFallback = !recordedCounty && !p.withholdGeography && !associatedCounties.size;
    const mailingCounty = canUseFallback && ref.source === 'regional-ems' && state === 'TX'
      ? texasMailingCounties.get(ref.id) : undefined;
    const ohioCounty = canUseFallback && ref.source === 'state-ems' && state === 'OH'
      ? ohioLocalityCounties[p.city?.trim().replace(/^\*\s*/, '').toLowerCase() ?? ''] : undefined;
    const zip = p.zip?.trim().match(/^(\d{5})(?:[- ]?\d{4})?$/)?.[1];
    const zipCounty = canUseFallback && zip ? zctaCounty[zip] : undefined;
    const statisticalCounty = zipCounty && censusCountyState.get(zipCounty) === state && manifest.countyNames[zipCounty]
      ? zipCounty : undefined;
    const localityCounty = ohioCounty && censusCountyState.get(ohioCounty) === 'OH' && manifest.countyNames[ohioCounty]
      ? ohioCounty : undefined;
    const cityKey = normalizedLocality(p.city);
    const federalCounty = canUseFallback && !statisticalCounty && !localityCounty && !mailingCounty
      ? ref.source === 'registry' && zip
        ? providerLocalities.zipLocalities[state + ':' + cityKey + ':' + zip]
        : ref.source === 'state-ems' && state === 'MA' && zip
          ? providerLocalities.zipLocalities[state + ':' + cityKey + ':' + zip]
          : ref.source === 'state-ems' && state === 'OH' ? providerLocalities.ohioLocalities[cityKey] : undefined
      : undefined;
    const federalLocality = federalCounty && censusCountyState.get(federalCounty) === state && manifest.countyNames[federalCounty]
      ? federalCounty : undefined;
    const censusAddressMatch =
      canUseFallback && ref.source === 'state-ems' && state === 'MA'
        ? providerLocalities.massachusettsAddressEvidence.matches[ref.id]
        : undefined;
    const censusAddressCounty = censusAddressMatch?.countyFips;
    const ohioMatches = canUseFallback && ref.source === 'state-ems' && state === 'OH' && p.city
      ? ohioCorroboration.get(ohioRosterKey(p.name, p.city)) : undefined;
    const confirmedRoster = ohioMatches?.size === 1 ? [...ohioMatches][0] : undefined;
    const regionalCounty = canUseFallback && ref.source === 'regional-ems' && state === 'NY'
      ? westchesterMailingCounties.get(ref.id) : undefined;
    const addressIdentity=state==='TX'&&canUseFallback?(ref.source==='regional-ems'?texasAddresses.get(ref.id):
      ref.source==='registry'&&ref.id.startsWith('nppes:')&&p.city&&zip&&p.address?.toUpperCase().endsWith(', '+p.city.toUpperCase()+', TX '+zip)
        ?addressKey(p.name,p.address.slice(0,-(p.city.length+7+zip.length)),p.city,zip):undefined):undefined;
    const matches=addressIdentity?addressContext.get(addressIdentity):undefined;
    const addressCounty=matches?.size===1?[...matches][0]:undefined;
    const existingCounty = recordedCounty || mailingCounty || localityCounty || statisticalCounty || federalLocality || censusAddressCounty || confirmedRoster || regionalCounty || addressCounty || '';
    const compareStreet = canUseFallback && !existingCounty && ref.source === 'registry' &&
      !byParent.get(key)?.size && !evidence?.serviceAreas?.length && !sameStatePracticeCounties.size;
    const localityReview = compareStreet
      ? reviewedLocalityCounty(key, state, locations.entries, censusCountyState, manifest.countyNames) : undefined;
    const streetReview = compareStreet
      ? localityReview ?? retainedStreetCounty(key, state, locations.entries, censusCountyState, manifest.countyNames)
        ?? sharedAddressCounty(key, state, locations.entries, censusCountyState, manifest.countyNames) : undefined;
    const county = existingCounty || streetReview?.county || '';
    const native = ref.source === 'registry' ? registryById.get(ref.id) : undefined;
    const location = native?.[1] === 'USFA' ? locations.entries.get(key) : undefined;
    const registeredFips = native?.[6];
    const locatedFips = location?.countyFips;
    const countyConflict = !county && p.withholdGeography && registeredFips && locatedFips &&
      location?.status === 'mapped' && location.match && location.sourceCounty === registeredFips &&
      registeredFips !== locatedFips && censusCountyState.get(registeredFips) === state &&
      censusCountyState.get(locatedFips) === state && manifest.countyNames[registeredFips] && manifest.countyNames[locatedFips]
      ? { registry: registeredFips, streetMatch: locatedFips }
      : undefined;
    const countyBasis: DirectoryProvider['countyBasis'] = p.countyBasis ?? (mailingCounty
      ? 'Texas DSHS mailing county'
      : localityCounty ? 'Census 2024 Ohio roster locality'
        : statisticalCounty ? 'Census 2020 ZIP area'
          : federalLocality ? 'USGS and Census locality match'
            : censusAddressCounty ? 'Census street address match'
            : confirmedRoster ? 'Ohio roster corroborated by federal directory'
              : regionalCounty ? 'Westchester regional EMS directory' : addressCounty ? 'Texas matching legal name and mailing address' : undefined);
    if (countyBasis === 'Texas DSHS mailing county') counts.countyFromMailingRoster++;
    if (countyBasis === 'Census 2024 Ohio roster locality') counts.countyFromLocality++;
    if (countyBasis === 'Census 2020 ZIP area') counts.countyFromZcta++;
    if (countyBasis === 'USGS and Census locality match') counts.countyFromFederalLocality++;
    if (countyBasis === 'Census street address match') counts.countyFromCensusAddress++;
    if (countyBasis === 'Ohio roster corroborated by federal directory') counts.countyFromCorroboratedRoster++;
    if (countyBasis === 'Westchester regional EMS directory') counts.countyFromRegionalDirectory++;
    if (countyConflict) counts.countyConflicts++;
    const site =
      ref.source === 'state-ems' && state === 'MA'
        ? undefined
        : !p.withholdGeography
          ? p.coordinates
            ? p
            : members.find((m) => m.profile.coordinates && county && m.profile.countyFips === county)?.profile
          : undefined;
    const operatingNames=members.filter(m=>m.ref.source!=='registry'||m.ref.id.startsWith('usfa:')).flatMap(m=>[m.profile.name,...(m.profile.registryFields??[]).filter(f=>f.label==='Operating name').map(f=>f.value)]);
    stationOperatingNames.set(key,[...new Set(operatingNames.filter(Boolean))]);
    const alias = new Set<string>();
    for (const m of members) {
      if (m.profile.name !== p.name) alias.add(m.profile.name);
      if (m.ref.id !== ref.id) alias.add(m.ref.id);
      for (const field of m.profile.registryFields ?? [])
        if (
          ['Registered name', 'Other organization name', 'Operating name'].includes(field.label) &&
          field.value !== p.name
        )
          alias.add(field.value);
    }
    const fire = p.kind === 'Fire department' || /\bfire\b/i.test(p.name);
    const ems =
      members.some((m) => m.profile.kind === 'EMS organization') ||
      /\b(?:EMS|emergency medical services)\b/i.test(p.name);
    const kind =
      isCombinedDepartment(key) || evidence?.combinedServices || (fire && (ems || members.some(({ profile }) =>
        ['Paramedic', 'EMT', 'AEMT', 'EMR'].includes(profile.identity?.serviceLevel ?? ''),
      )))
        ? 'combined'
        : fire
          ? 'fire'
          : 'ems';
    if (county) {
      assert.ok(manifest.countyNames[county], 'Unknown county ' + county);
      counties.add(county);
      counts.countyAssigned++;
    }
    if (site?.coordinates) counts.mappedLocations++;
    if (evidence) counts.agencyEvidence++;
    if (
      key.startsWith('FDID:') &&
      (await loadUsfaProfileOperations(state, key))?.metrics.some((m) => /firefighters/.test(m.label))
    )
      counts.staffing++;
    const places = byParent.get(key) ?? new Map();
    for (const m of members)
      if (m.profile.countyFips) {
        const city = m.profile.city ?? '';
        places.set(m.profile.countyFips + '/' + city.toLowerCase(), {
          county: m.profile.countyFips,
          city,
          basis: 'Registry address',
        });
      }
    for (const area of evidence?.serviceAreas ?? []) {
      assert.equal(censusCountyState.get(area.countyFips), state, 'Service area jurisdiction mismatch for ' + key);
      places.set(area.countyFips + '/' + area.city.toLowerCase(), {
        county: area.countyFips, city: area.city, basis: 'Documented service area',
      });
    }
    if (!county && !places.size && !p.withholdGeography && !(ref.source === 'state-ems' && state === 'MA')) {
      for (const [locationKey, location] of sameStatePracticeCounties) places.set(locationKey, location);
    }
    const dba=operatingName(ref);
    if(dba)alias.add(dba);
    if (!county && !places.size) counts.noCountyDirectory++;
    places.delete(county + '/' + (p.city ?? '').toLowerCase());
    for (const place of places.values()) counties.add(place.county);
    rows.push({
      ...(places.size ? { otherPlaces: [...places.values()] } : {}),
      ref,
      name: p.name,
      city: p.city ?? '',
      zip: p.zip ?? '',
      county,
      ...(streetReview ? { countyBasis: localityReview ? 'Street and ZIP match · directory only' as const
        : 'Street and city match · directory only' as const, countyReviewNote: streetReview.note }
        : countyBasis ? { countyBasis } : {}),
      ...(censusAddressMatch ? { countyMatchAddress: censusAddressMatch.matchedAddress } : {}),
      ...(countyConflict ? { countyConflict } : {}),
      kind,
      ...(p.address ? { address: p.address } : {}),
      ...(site?.coordinates
        ? {
            point: [site.coordinates.latitude, site.coordinates.longitude] as [number, number],
            pointBasis: site.locationLabel || site.source.name,
            pointAddress: site.address,
          }
        : {}),
      ...(alias.size ? { aliases: [...alias] } : {}),
    });
  }
  const stationDispositions:HistoricStationDisposition[]=[];
  const stationHistory = matchHistoricStations(
    state,
    siteArchive.get(state) ?? [],
    neris.departments,
    new Map(rows.map((row) => [profileSourceKey(row.ref), row.name])),
    stationDispositions,
    stationOperatingNames,
    usfaHeadquarters,
    await loadLegacyStationState(state),
    operatorIndex,
  );
  assert.equal(stationDispositions.length,(siteArchive.get(state)??[]).length);
  assert.equal(stationDispositions.filter(row=>row.status==='linked').length,Object.values(stationHistory).flat().length);
  for (const sites of Object.values(stationHistory)) {
    counts.historicStationRecords += sites.length;
    counts.historicStationPhones += sites.filter((s) => s.phone).length;
  }
  rows.sort((a, b) => a.name.localeCompare(b.name, 'en-US') || a.ref.id.localeCompare(b.ref.id));
  for (const link of federalBilling) {
    const row = rows.find(item => profileSourceKey(item.ref) === link.target);
    assert.equal(row?.county, link.countyFips, 'Matched billing county changed for ' + link.target);
  }
  for (const link of federalOperating) {
    const row = rows.find(item => item.ref.source === 'registry' && item.ref.id === 'nppes:' + link.npi);
    assert.ok(row?.kind === 'ems' && row.name === link.serviceName && row.county === link.countyFips,
      'New transport profile identity or county changed for ' + link.npi);
  }
  if (state === 'NC') {
    for (const match of [...northCarolinaCountyEms.linked, ...northCarolinaRescueRoster.linked]) {
      const row = rows.find(({ ref }) => ref.source === 'registry' && ref.id === 'nppes:' + match.npi);
      assert.ok(row, 'Missing North Carolina EMS route for state ID ' + match.fdid);
      assert.equal(row.name, match.serviceName, 'North Carolina EMS name mismatch for ' + match.fdid);
      assert.equal(row.county, match.countyFips, 'North Carolina EMS county mismatch for ' + match.fdid);
      assert.equal(row.kind, 'ems', 'North Carolina EMS category mismatch for ' + match.fdid);
    }
  }
  if (state === 'MA') {
    const maLicenseMembers = [...byAccount.values()].flatMap((members) =>
      members.filter((member) => member.ref.source === 'state-ems' && member.ref.state === 'MA'),
    );
    assert.equal(
      maLicenseMembers.length,
      305,
      'Massachusetts license source records must match the current in-state source roster',
    );
    assert.equal(
      new Set(maLicenseMembers.map((member) => member.ref.id)).size,
      305,
      'Every Massachusetts license record must appear exactly once',
    );
    assert.ok(
      maLicenseMembers.every((member) => !member.profile.coordinates),
      'A reported license address must not create a station pin',
    );
    const maLicenses = rows.filter((row) => row.ref.source === 'state-ems');
    assert.ok(maLicenses.every((row) => !row.point), 'A reported license address must not create a station pin');
    assert.ok(
      maLicenses.every((row) => !row.county || ['Census 2020 ZIP area', 'USGS and Census locality match', 'Census street address match'].includes(row.countyBasis ?? '')),
      'Massachusetts county placement must retain its ZIP-area, exact locality, or street-address basis',
    );
    assert.equal(
      maLicenses.filter((row) => row.countyBasis === 'Census street address match').length,
      Object.keys(providerLocalities.massachusettsAddressEvidence.matches).length,
      'Every unique Massachusetts Census street-address match must be assigned once',
    );
    assert.ok(
      Object.entries(providerLocalities.massachusettsAddressEvidence.matches).every(([identifier, match]) =>
        maLicenses.some((row) => row.ref.id === identifier && row.county === match.countyFips && row.countyMatchAddress === match.matchedAddress) &&
        censusCountyState.get(match.countyFips) === 'MA',
      ),
      'Massachusetts address matches must map to their unique in-state Census county',
    );
    assert.ok(
      Object.keys(providerLocalities.massachusettsAddressEvidence.unresolved ?? {}).every((identifier) =>
        maLicenses.some((row) => row.ref.id === identifier && !row.county),
      ),
      'Unresolved Massachusetts address matches must remain statewide',
    );
    assert.deepEqual(
      maLicenses.filter((row) => !row.county).map((row) => row.ref.id).sort(),
      Object.keys(providerLocalities.massachusettsAddressEvidence.unresolved).sort(),
      'Only Massachusetts licenses without unique source-matched addresses may remain statewide',
    );
  }
  locationCoverage[state]=measureCoverage(state,locations.entries.values(),rows);
  if (process.argv[2]) {
    await writeFile(path.join(process.argv[2], state + '.json'), JSON.stringify(rows));
    // Station shard is published below for both build-time and runtime consumers.
    await writeFile(path.join(process.argv[2], 'contacts-' + state + '.json'), JSON.stringify(contacts));
  }
  await publishSnapshot('stations-'+state+'.json',JSON.stringify(stationHistory));
  const awards = departmentAwards(state,rows,manifest.countyNames);
  for (const key of Object.keys(openFemaAfgTotals) as (keyof typeof openFemaAfgTotals))
    openFemaAfgTotals[key] += awards.counters.afg[key];
  for (const key of Object.keys(publicAssistanceTotals) as (keyof typeof publicAssistanceTotals)[])
    publicAssistanceTotals[key] += awards.counters.publicAssistance[key];
  assert.ok(awards.stateEms.counters.attached <= awards.stateEms.counters.rows);
  const invalidAwardReviews=awards.stateEms.candidates.filter(candidate => candidate.reason === 'invalid-review');
  assert.deepEqual(invalidAwardReviews,[],
    'A reviewed state EMS award identity no longer resolves uniquely in ' + state + ': ' +
    JSON.stringify(invalidAwardReviews));
  const directoryByKey=new Map(rows.map(row=>[profileSourceKey(row.ref),row]));
  const asRoute=(key:string)=>{
    const row=directoryByKey.get(key);
    assert.ok(row,'Funding identity missing canonical provider route: '+state+' '+key);
    return {route:row.ref.source+'/'+row.ref.id,counties:[...new Set([row.county,...(row.otherPlaces??[]).map(place=>place.county)].filter(Boolean))].sort()};
  };
  const stateEmsAttached=new Map<string,string>();
  for(const [key,events] of Object.entries(awards.stateEms.byProvider))
    for(const event of events)if(event.evidenceId)stateEmsAttached.set(event.evidenceId,key);
  const stateEmsCandidates=new Map(awards.stateEms.candidates.map(c=>[c.recordId,c]));
  const stateEmsDuplicates=new Set(awards.stateEms.duplicateRecords.map(c=>c.recordId));
  const seenStateEms=new Set<string>();
  const stateEms:FundingDisposition[]=awards.stateEms.records.map(row=>{
    const sourceId=row.recordId,recipient=row.recipient,entry={sourceId,recipient,...(row.reportedCounty?{sourceCounty:row.reportedCounty}:{})};
    const candidate=stateEmsCandidates.get(sourceId);
    const key=stateEmsAttached.get(sourceId);
    const repeated=seenStateEms.has(sourceId);
    seenStateEms.add(sourceId);
    if(candidate?.reason==='conflicting-row')return {...entry,status:'ambiguous',providerKeys:[]};
    if(repeated||stateEmsDuplicates.has(sourceId))return {...entry,status:'duplicate_observation',providerKeys:key?[key]:[]};
    if(key)return {...entry,status:'linked',providerKeys:[key],evidenceId:sourceId};
    return {...entry,status:candidate?.reason==='ambiguous-recipient'?'ambiguous':candidate?.reason==='unmatched-recipient'?'unmatched':'review_required',providerKeys:candidate?.providerKeys??[],reason:candidate?.reason??'unclassified-source-record'};
  });
  assert.equal(awards.otherObservations.length,awards.dispositions.other.length,'Every retained other funding record needs its source observation');
  const sources={...awards.dispositions,stateEms};
  const stateSummary:Record<string,Record<string,number>>={};
  const sourceLedger=Object.fromEntries(Object.entries(sources).map(([source,entries])=>{
    const counts:Record<string,number>={sourceRows:entries.length,linked:0,ambiguous:0,unmatched:0,outside_eligible_scope:0,duplicate_observation:0,review_required:0};
    const ledger=entries.map(entry=>{
      counts[entry.status]++;
      if(entry.status==='linked')assert.equal(entry.providerKeys.length,1);
      return {...entry,routes:entry.providerKeys.map(asRoute)};
    });
    assert.equal(counts.sourceRows,counts.linked+counts.ambiguous+counts.unmatched+counts.outside_eligible_scope+counts.duplicate_observation+counts.review_required);
    stateSummary[source]=counts;
    ledger.forEach((entry,index)=>{
      const status=fundingStatus(entry.status);
      const targets=entry.routes.map(route=>({state,route:route.route}));
      const otherObservation=source==='other'?awards.otherObservations[index]:undefined;
      if(source==='other'){
        assert.ok(otherObservation&&otherObservation.state===state&&otherObservation.record.recipient===entry.recipient,'Other funding source mismatch');
        assert.equal(entry.sourceId,otherObservation.kind==='federal-contract'?'usaspending:'+otherObservation.record.id:'texas:'+otherObservation.editionDate+':'+otherObservation.record.index+':'+otherObservation.record.page);
      }
      const stateEmsRow=source==='stateEms'?awards.stateEms.records[index]:undefined;
      if(source==='stateEms')assert.ok(stateEmsRow&&stateEmsRow.state===state&&stateEmsRow.recordId===entry.sourceId&&stateEmsRow.recipient===entry.recipient,'State EMS source mismatch');
      const afgRow=source==='afg'?retainedAfgRows.get(entry.sourceId):undefined;
      if(source==='afg')assert.ok(afgRow&&afgRow.vendorState===state&&afgRow.vendorName===entry.recipient,'AFG source identity mismatch');
      const afgObservation=afgRow?afgWithFederalDetail(afgRow):undefined;
      const recipientCounty=retainedFederalRecipientCounty(otherObservation,state,censusCountyState,manifest.countyNames)
        ??retainedAfgRecipientCounty(afgObservation,state,censusCountyState,manifest.countyNames);
      const sourceCounty=recipientCounty??(entry.sourceCounty?fundingCountyLookup(state,entry.sourceCounty):undefined);
      const paRow=source==='publicAssistance'?retainedPaRows.get(entry.sourceId):undefined;
      if(source==='publicAssistance')assert.ok(paRow&&paRow.stateAbbreviation===state&&paRow.applicantName===entry.recipient,'PA source identity mismatch');
      const contractNarratives=otherObservation?.kind==='federal-contract'?federalContractResearchById.get(otherObservation.record.id):undefined;
      reconciliation.add(fundIds[source as keyof typeof fundIds],{...(contractNarratives?.length?{equipmentNarratives:contractNarratives}:{}),...(otherObservation?{otherFundingObservation:otherObservation}:{}),...(stateEmsRow?{stateEmsObservation:stateEmsSourceObservation(stateEmsRow)}:{}),...(paRow?{paObservation:paSourceObservation(paRow,femaPublicAssistanceEdition)}:{}),...(afgObservation?{fundingObservation:afgObservation}:{}),id:state+'/'+index+'/'+entry.sourceId,status,reason:entry.reason??entry.status,label:entry.recipient,sourceState:state,...(entry.sourceCounty?{sourceCountyReported:entry.sourceCounty}:{}),...(sourceCounty?{sourceCounty,sourceCountyBasis:recipientCounty?'USAspending recipient-address county FIPS':'Exact reported jurisdiction / Census county equivalent'}:{}),...(status==='linked'?{routes:targets}:targets.length?{candidates:targets}:{})});
    });
    return [source,ledger];
  }));
  assert.equal(stateSummary.afg.sourceRows,awards.counters.afg.sourceRows);
  assert.equal(stateSummary.afg.linked,awards.counters.afg.attachedRows);
  assert.equal(stateSummary.publicAssistance.sourceRows,awards.counters.publicAssistance.sourceRows);
  assert.equal(stateSummary.publicAssistance.linked,awards.counters.publicAssistance.attachedRows);
  assert.equal(stateSummary.other.sourceRows,awards.counters.stateGrantRows+awards.counters.contractRows);
  assert.equal(stateSummary.stateEms.sourceRows,awards.stateEms.counters.rows);
  assert.equal(stateSummary.stateEms.linked,awards.stateEms.counters.attached);
  duplicatePublicAssistanceRows+=stateSummary.publicAssistance.duplicate_observation;
  fundingReconciliationByState[state]=stateSummary;
  await publishSnapshot('funding-reconciliation-'+state+'.json',JSON.stringify({schemaVersion:1,state,summary:stateSummary,sources:sourceLedger}));
  const awardFile = 'awards-'+state+'.json';
  const payload = JSON.stringify({byProvider:awards.byProvider,counters:awards.counters,stateEms:awards.stateEms});
  generatedFiles.set('/data/providers/'+awardFile,payload);
  if(process.argv[2]) await writeFile(path.join(process.argv[2],awardFile),payload);
  console.log('Department award matches',state,JSON.stringify(awards.counters),Object.keys(awards.byProvider).length);
  generatedFiles.set('/data/providers/contacts-' + state + '.json', JSON.stringify(contacts));
  await publishSnapshot('nfirs-' + state + '.json', JSON.stringify(nfirs[state] ?? {}));
  const coverage: Record<string, Coverage> = Object.fromEntries(
    [[state, state] as const, ...censusCountyState].flatMap(([area, jurisdiction]) =>
      jurisdiction === state && (area === state || manifest.countyNames[area]) ? [[area, emptyCoverage()]] : []),
  );
  const operationProfiles:Record<string,{counties:string[];contactSourceKeys:string[];billingContactSourceKeys:string[];historicStationIds:number[];equipmentRows:number;procurementRows:number;namedLeadershipRows:number;operationsRows:number;usfa:UsfaGeographicRow|null}>={};
  const reviewByRoute:Record<string,ServiceTrace>={};
  const presenceByProfile: Record<string, string[]> = {};
  const scopeFactsByProfile: Record<string, ReturnType<typeof providerIntelligenceScopeFacts> & {officialEnrollmentRows?: number; officialMoCredentialRows?: number;waAmbulanceRateRows?: number;waContractorRows?: number}> = {};
  const officialCandidates: MatchCandidate[] = [];
  const clinicalLinkage:Record<string,{roles:{id:string;npi:string|null;sourceUrl:string}[];agencyMeasures:{id:string;kind:string}[];organizationBillingNpis:string[];flags:ReturnType<typeof clinicalCoverageFlags>;evidenceCategories:EvidenceCategory[];sourceKeys:string[];counties:string[];factCounts:Record<string,number>;physicianCms:Record<string,PhysicianRowCounts>;organizationClaims:{npi:string;medicareRows:number;medicaidYears:number}[]}>={};
  const profileCoverageByRoute:Record<string,Coverage>={};
  for (const row of rows) {
    const brief = await loadDepartmentBrief(row.ref);
    for(const {npi} of brief.payments){
      const key='NPI:'+npi;
      const retained=allContacts.get(key);
      if(!retained)continue;
      const matches=[...brief.contacts,...brief.billingContacts].filter(contact=>contact.key===key);
      // The contact is an organization source observation, not an operating
      // provider headquarters assertion. Exactly one retained record may render.
      assert.equal(matches.length,1,'Retained NPI contact did not reach provider brief: '+profileSourceKey(row.ref)+' '+key);
      assert.equal(matches[0].phone,retained.phone);
      assert.equal(matches[0].agency,retained.agency);
      if(matches[0].billingOnly)assert.ok(brief.billingContacts.some(c=>c.key===key&&c.phone===retained.phone));
    }
    for(const {npi} of brief.payments){
      if(!practicesByNpi.has(npi))continue;
      const candidates=billingPracticeCandidates.get(npi)??new Map<string,{ref:ProviderProfileRef;name:string}>();
      candidates.set(providerProfileHref(row.ref),{ref:row.ref,name:row.name});
      billingPracticeCandidates.set(npi,candidates);
    }
    assert.ok(
      !brief.unavailable.includes('NERIS incident summaries'),
      'NERIS incident summaries failed for ' + profileSourceKey(row.ref),
    );
    assert.ok(
      !brief.unavailable.includes('NERIS department facts'),
      'NERIS department facts failed for ' + profileSourceKey(row.ref),
    );
    assert.deepEqual(brief.unavailable, [], 'Incomplete brief on ' + row.ref.id);
    const retainedAwards=awards.byProvider[profileSourceKey(row.ref)]??[];
    if(retainedPathReview){
      const cards=buildProviderCardFacts(brief.evidence);
      commercialDeliveryChecks.profiles++;
      const terms=brief.evidence?.funding??[];
      assert.equal(cards.funding.length,terms.length);
      for(const [i,term] of terms.entries()){
        const card=cards.funding[i];
        assert.equal(card.label,term.title);
        assert.deepEqual(card.source,term.source);
        if(term.amount==null)assert.equal(card.value,term.status);
        else {
          assert.equal(card.status,term.status);
          assert.equal(card.value,term.amount.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:0,maximumFractionDigits:2}));
        }
        for(const date of [term.publishedOn,term.awardedOn,term.spendBy])if(date)assert.ok(card.detail?.includes(date));
        commercialDeliveryChecks.funding++;
      }
      retainedPathReview.checkCapabilities(brief.nerisDepartmentNative ?? [],brief.evidence?.serviceCapabilities ?? []);
      for(const capability of brief.evidence?.serviceCapabilities??[]){
        assert.ok(cards.operations.some(card=>card.label===capability.label&&card.value===capability.value&&card.source.url===capability.source.url&&card.source.date===capability.source.date));
        commercialDeliveryChecks.serviceCapabilities++;
      }
      retainedPathReview.observe('retained-awards',retainedAwards);
      retainedPathReview.observe('funding',retainedAwards);
      for(const contact of brief.billingContacts){
        const original=allContacts.get(contact.key);
        assert.ok(original,'Billing contact missing original source row');
        retainedPathReview.observe('billing-contacts',original);
      }
      retainedPathReview.observe('fact-stations',brief.facts.filter(f=>f.kind==='stations'));
    }
    if(retainedAwards.length){
      const presented=new Set((brief.evidence?.funding??[]).map(observationKey));
      for(const award of retainedAwards)assert.ok(presented.has(observationKey(award)),'Retained award absent from canonical brief: '+profileSourceKey(row.ref)+' '+award.title);
    }
    if (brief.evidenceRegistryKey) {
      const retained = retainedEvidenceByKey.get(brief.evidenceRegistryKey);
      assert.ok(retained && brief.evidence, 'Missing retained provider evidence '+brief.evidenceRegistryKey);
      assertRetainedEvidence(retained,brief.evidence);
      attachedEvidence.add(brief.evidenceRegistryKey);
    }
    assert.ok(
      brief.records.length && brief.facts.some((r) => r.kind === 'identity'),
      'Empty profile ' + row.ref.id,
    );
    assert.equal(brief.facts.filter((fact) => fact.label.startsWith('NFIRS ')).length, brief.publicActivity.length);
    if(brief.publicActivity.length)nfirsRendered.add(state+'/'+profileSourceKey(row.ref));
    for(const metric of brief.nerisActivity??[]){const id=/^FD\d{8}/.exec(metric.context??'')?.[0];if(id)nerisRendered.add(state+'/NERIS:'+id);}
    assert.ok(
      brief.facts.every((f) => f.label && f.value && f.source),
      'Unsourced profile fact ' + row.ref.id,
    );
    for (const kind of ['equipment', 'funding', 'quality'] as const) {
      if (brief.evidence?.[kind]?.length) {
        assert.equal(brief.facts.filter((f) => f.kind === kind).length, brief.evidence[kind].length);
        counts[kind]++;
      }
    }
    const medicaid=brief.payments.some(p=>p.years && Object.keys(p.years).length>0);
    if (medicaid) counts.medicaid++;
    const medicare = brief.medicare.some(Boolean);
    const incidents = brief.publicActivity.length > 0;
    if (brief.nerisActivity?.length) counts.nerisIncidentProfiles++;
    const nerisDepartmentFacts = Boolean(brief.evidence?.operations?.some(
      (metric) => metric.source.label.startsWith('NERIS department directory · '),
    ));
    const serviceCapabilities = Boolean(brief.evidence?.serviceCapabilities?.length);
    if (nerisDepartmentFacts) counts.nerisDepartmentFactProfiles++;
    if (serviceCapabilities) counts.nerisCapabilityProfiles++;
    const equipment = brief.evidence?.equipment ?? [];
    const parties=commercialPartyEvidence(brief.evidence,providerAuthorityLinks(brief.evidence));
    for(const counter of [partyState,partyNational]){
      counter.profilesEvaluated++;counter.profilesWithParties+=Number(parties.length>0);counter.relationships+=parties.length;
      for(const party of parties){assert.equal(party.currentAuthorityVerified,false);assert.equal(party.currentEndUserVerified,false);counter.byRole[party.role]=(counter.byRole[party.role]??0)+1;}
    }
    {
      const documentReferences=providerEquipmentReferenceRows(brief.evidence);
      equipmentEvidencePriorityInputs.push({
        ref: row.ref,
        name: row.name,
        city: row.city,
        ...(row.county ? { countyFips: row.county, countyName: manifest.countyNames[row.county] } : {}),
        associatedCounties:[...new Set([row.county,...(row.otherPlaces??[]).map(place=>place.county)].filter(Boolean))].sort().map(fips=>({fips,name:manifest.countyNames[fips]??'FIPS '+fips})),
        kind: row.kind,
        serviceClassification:classifyProviderServices(brief.records,brief.evidence),
        documentReferenceFamilies:[...new Set(documentReferences.map(r=>r.family))].sort(),
        ...(documentReferences.length?{documentReferences,documentaryPurchasingRecords:portfolioDocumentaryPurchasingRecords(brief.evidence)}:{}),
        ...(equipment.length||documentReferences.length?{purchasingEvidence:portfolioPurchasingEvidence(brief.evidence)}:{}),
        equipment,
      });
    }
    const presence = new Set<string>();
    for (const fact of brief.facts) {
      assert.ok(factSection[fact.kind], 'No display section for ' + fact.kind);
      presence.add('brief.' + fact.kind);
    }
    const details = {
      model: equipment.some(unit => unit.model),
      manufacturer: equipment.some(unit => unit.manufacturer || unit.brand),
      aed: equipment.some(unit => unit.category === 'aed'),
      supplier: equipment.some(unit => unit.supplier),
      reportedInServiceQuantity: equipment.some(unit => unit.status === 'In service reported' && unit.quantity != null),
      historicalEquipment: equipment.some(unit => unit.status === 'Documented historically'),
      datedPurchase: equipment.some(unit => unit.lastPurchasedOn),
      paidEquipment: equipment.some(unit => unit.paidOn),
      lifecycleDate: equipment.some(unit => unit.serviceEnds || unit.warrantyEnds || unit.padsExpireOn || unit.batteriesExpireOn),
      medicalOversight: Boolean(brief.evidence?.medicalOversight?.length),
      resolvedOversightPhysician: Boolean(brief.evidence?.medicalOversight?.some(row => row.person.npi)),
      providerClinicalObservation: Boolean(brief.evidence?.quality?.some(row => row.clinicalObservation)),
      payerMix: Boolean(brief.evidence?.payerMix?.length),
      payerDenialFigure: Boolean(brief.evidence?.billingDenials?.some(metric => metric.denialPayer)),
      medicare, medicaid, nfirs: incidents, neris: Boolean(brief.nerisActivity?.length),
      nerisDepartmentFacts, serviceCapabilities,
    };
    for (const [category, present] of Object.entries(details)) if (present) presence.add(category);
    const profileRoute = row.ref.source + '/' + row.ref.id;
    presenceByProfile[profileRoute] = [...presence].sort();
    const members = byAccount.get(providerProfileHref(row.ref));
    assert.ok(members?.length, 'Missing source-native scope evidence for ' + profileRoute);
    scopeFactsByProfile[profileRoute] = providerIntelligenceScopeFacts(members, brief);
    reviewByRoute[profileRoute]=serviceTrace(row.ref,scopeFactsByProfile[profileRoute],presenceByProfile[profileRoute],nfirs[state],brief.nerisDepartmentNative??[]);
    const countyKeys=[...new Set([row.county,...(row.otherPlaces??[]).map(p=>p.county)].filter(Boolean))].sort();
    const contactSourceKeys=[...new Set(brief.contacts.map(contact=>contact.key))].sort();
    const billingContactSourceKeys=[...new Set(brief.billingContacts.map(contact=>contact.key))].sort();
    for(const sourceKey of [...contactSourceKeys,...billingContactSourceKeys])linkedContactKeys.add(sourceKey);
    operationProfiles[profileRoute]={counties:countyKeys,contactSourceKeys,billingContactSourceKeys,historicStationIds:(stationHistory[profileSourceKey(row.ref)]??[]).map(site=>site.sourceId),equipmentRows:equipment.length,procurementRows:brief.evidence?.procurement?.length??0,namedLeadershipRows:brief.evidence?.contacts?.filter(contact=>contact.name?.trim()).length??0,operationsRows:brief.evidence?.operations?.length??0,usfa:packUsfaGeographicRow(brief.ops??null,state,profileRoute)};
    const factCounts:Record<string,number>={};
    for(const fact of brief.facts)factCounts[fact.kind]=(factCounts[fact.kind]??0)+1;
    const clinicalProfile=clinicalGeographyProfile(row.ref,row.name,countyKeys,brief.evidence);
    if(clinicalProfile)clinicalProfiles.push(clinicalProfile);
    const linkedPhysicians=[...new Set((brief.evidence?.medicalOversight??[]).flatMap(role=>role.person.npi&&physicianCmsRecord(role.person.npi)?[role.person.npi]:[]))].sort();
    const physicianCms=Object.fromEntries(linkedPhysicians.map(npi=>{
      const routes=physicianRoutes.get(npi)??[];
      routes.push({state,route:profileRoute,counties:countyKeys});
      physicianRoutes.set(npi,routes);
      return [npi,physicianRowCounts(npi)];
    }));
    const organizationClaims=scopeFactsByProfile[profileRoute].billingNpis.map(npi=>({
      npi,medicareRows:brief.medicare.find(edition=>edition?.npi===npi)?.rows.length??0,
      medicaidYears:Object.keys(brief.payments.find(payment=>payment.npi===npi)?.years??{}).length,
    }));
    for(const claim of organizationClaims){
      const retained=retainedOrganizationClaims.get(claim.npi);
      if(!retained)continue;
      assert.equal(claim.medicareRows,retained.medicareRows,'Medicare evidence lost for '+claim.npi);
      assert.equal(claim.medicaidYears,retained.medicaidYears,'Medicaid evidence lost for '+claim.npi);
      const routes=organizationClaimRoutes.get(claim.npi)??[];
      routes.push({state,route:profileRoute,counties:countyKeys});
      organizationClaimRoutes.set(claim.npi,routes);
    }
    integrationEntries.push({ref:row.ref,counties:countyKeys});
    const fieldCounts=fieldLineage.add(profileRoute,countyKeys,brief);
    const physicianRows=providerPhysicianRows(brief.evidence);
    for(const kind of ['annual','procedures','measures','scores'] as const){
      const selected=physicianRows.filter(r=>r.kind===kind);
      assert.equal(new Set(selected.map(r=>r.sourceId)).size,selected.length);
      assert.equal(fieldCounts.mapped['physician-'+kind+':sourceId']??0,selected.length,'Physician row lost from field projection '+profileRoute);
      for(const r of selected){
        assert.ok(brief.evidence?.medicalOversight?.some(role=>role.person.npi===r.npi&&r.roleIds.includes(role.id)));
      }
    }
    clinicalLinkage[profileRoute]={sourceKeys:scopeFactsByProfile[profileRoute].sources.map(source=>source.key),counties:countyKeys,factCounts,physicianCms,organizationClaims,roles:(brief.evidence?.medicalOversight??[]).map(r=>({id:r.id,npi:r.person.npi??null,sourceUrl:r.source.url})),agencyMeasures:scopeFactsByProfile[profileRoute].structuredClinicalMeasures.map(m=>({id:m.id,kind:m.kind})),organizationBillingNpis:scopeFactsByProfile[profileRoute].billingNpis,flags:clinicalCoverageFlags(brief.evidence),evidenceCategories:[]};
    officialCandidates.push({
      key: profileRoute, state, billingNpis: scopeFactsByProfile[profileRoute].billingNpis,
      locations: members.flatMap(({profile:p})=>[{
        name:p.name, address:p.identity?.address ?? p.recordedAddress ?? p.address ?? '',
        city:p.city??'', zip:p.zip??p.identity?.postalCode??'',
      }]),
    });
    if (medicare) counts.medicare++;
    if (incidents) counts.nfirs++;
    const profileCoverage=countDepartment(undefined,brief.evidence,medicaid,medicare,incidents);
    if (!row.county && !row.otherPlaces?.length) profileCoverage.unassigned=1;
    profileCoverageByRoute[profileRoute]=profileCoverage;
    counts.renderableBriefs++;
  }
  const official = buildOfficialEligibilityState(officialEligibility,state,officialCandidates);
  officialAudit[state] = official.audit;
  // Reuse the same exact canonical credential associations consumed by the profile view.
  // No held candidate, new identity or inference of current operating authority enters segmentation.
  if(state==='MO')for(const input of equipmentEvidencePriorityInputs){
    if(input.ref.state!==state)continue;
    const entry=official.shard.byProfile[input.ref.source+'/'+input.ref.id];
    if(!entry?.credentials.length)continue;
    assert.ok(input.serviceClassification);
    input.serviceClassification=mergeReportedCredentialServices(input.serviceClassification,entry.credentials,official.shard.credentialObservedOn);
  }
  // Use the exact post-credential-merge classification already used by portfolio segmentation.
  const geoReview=stateReviews[state]={total:emptyReview(),counties:{} as Record<string,ReviewCount>};
  const classifications=new Map(equipmentEvidencePriorityInputs.slice(stateEquipmentStart).map(p=>[p.ref.source+'/'+p.ref.id,p.serviceClassification]));
  assert.equal(classifications.size,rows.length,'Service classification directory population '+state);
  for(const row of rows){
    const ref=row.ref,classification=classifications.get(ref.source+'/'+ref.id);
    assert.ok(classification,'Missing canonical service classification '+state+'/'+ref.id);
    const subject=ref.source+'/'+ref.id;
    const trace=reviewByRoute[subject];
    const flags=serviceReview(classification,trace);
    const areas=new Set([row.county,...(row.otherPlaces??[]).map(place=>place.county)]);
    const targets=[nationalReview,geoReview.total];
    for(const code of areas)if(code)targets.push(geoReview.counties[code]??=emptyReview());
    for(const flag of reviewKeys)if(flags[flag])for(const target of targets)target[flag]++;

    if(process.env.ATLAS_COMMERCIAL_AUDIT){
      const route=serviceKey(ref);
      const context={...serviceContext(ref,'?profile='+encodeURIComponent(route),[]),serviceClassification:classification,productAccountEvidence:collectProductAccountEvidence([])};
      const prep=tpsServicePreparation(context,ref);
      assert.ok(prep&&prep.length===classification.observations.length,route+' TPS service count');
      const discovery=serviceDiscovery([],ref,context);
      const coaching=serviceCoaching(ref,context);
      const cards=serviceCards(context,ref,Date.now());
      const plans=productAccountPlans(context);
      assert.equal(plans.length,4,route+' product coverage');
      for(const plan of plans){
        for(const q of plan.workflowQuestions){
          assert.equal(q.kind,'service-review');
          assert.ok(!classification.conflictingMedicalScope&&!classification.noMedicalReported);
          assert.ok(prep.some(p=>p.id===q.sources[0].observationId),route+' service question source');
          assert.ok(cards.find(card=>card.family===plan.family)?.questions.some(x=>x.question===q.question),route+' TPS product');
          assert.ok(discovery.some(f=>f.workflowQuestion?.id===q.id&&f.topic==='Operations'),route+' Discovery product');
          assert.ok(coaching.some(item=>item.id===q.id&&item.question===q.question),route+' coaching product');
        }
      }
      for(const [i,item] of prep.entries()){
        const raw=classification.observations[i];
        assert.ok(item.draft.includes(raw.original)&&item.draft.includes(raw.source)&&item.draft.includes(item.limitation),route+' service provenance');
        assert.ok(discovery.some(f=>f.sourceContext?.observationId===item.id&&f.detail.includes(item.question)),route+' Discovery service');
        assert.ok(coaching.some(c=>c.id==='reported-service/'+item.id&&c.question===item.question),route+' coaching service');
      }
    }
  }
  // Additive state asset preserves the original directory byte contract and its
  // existing consumers. Both assets use the same canonical provider routes.
  await publishSnapshot('service-classification-'+state+'.json',JSON.stringify({schemaVersion:1,state,byRoute:Object.fromEntries(classifications),reviewByRoute}));
  for(const [route,facts] of Object.entries(scopeFactsByProfile)){
    const entry=official.shard.byProfile[route];
    facts.officialEnrollmentRows=entry?.enrollments.length??0;
    facts.officialMoCredentialRows=entry?.credentials.length??0;
  }
  await publishSnapshot('official-eligibility-'+state+'.json',JSON.stringify(official.shard));
  if(state==='WA') {
    const wa=reconcileWaRates(waRateEdition.rows.map((row,i)=>({...row,sourceRow:i+1})),officialCandidates);
    const shard:WaRateShard={schemaVersion:2,state:'WA',observedOn:waRateEdition.observedOn,sourceUrl:waRateEdition.sourceUrl,byProfile:wa.byProfile,byContractorProfile:wa.byContractorProfile};
    assert.equal(wa.audit.length,waRateEdition.count);
    assert.equal(Object.values(wa.byProfile).flat().length,wa.audit.filter(a=>a.disposition==='mapped_exact_gaso_npi').length);
    assert.equal(wa.contractorAudit.length,waRateEdition.rows.filter(row=>row.rate_type==='contract1').length);
    assert.equal(Object.values(wa.byContractorProfile).flat().length,wa.contractorAudit.filter(row=>row.disposition==='mapped_exact_contractor_npi').length);
    for(const [route,facts] of Object.entries(scopeFactsByProfile)){
      facts.waAmbulanceRateRows=wa.byProfile[route]?.length??0;
      facts.waContractorRows=wa.byContractorProfile[route]?.length??0;
    }
    for(const [dataset,entries] of [['wa-rates',wa.audit],['wa-contractors',wa.contractorAudit]] as const)
      for(const entry of entries){
        const status=holdStatus(entry.disposition),targets=entry.candidates.map(route=>({state,route}));
        if(entry.disposition==='same_rate_setting_profile'){
          assert.equal(dataset,'wa-contractors');assert.equal(targets.length,1);
          const ownerRow=wa.byProfile[targets[0].route]?.find(row=>row.sourceRow===entry.sourceRow);
          assert.ok(ownerRow&&ownerRow.rate_type==='contract1'&&ownerRow.contracted_ambulance_provider===entry.npi,'Same-profile contractor must be delivered in the existing owner row');
          assert.ok(!wa.byContractorProfile[targets[0].route]?.some(item=>item.row.sourceRow===entry.sourceRow),'Do not duplicate same-profile rate rows');
        }
        const native={...waRateEdition.rows[entry.sourceRow-1],sourceRow:entry.sourceRow};
        const sourceCounties=waReportedServiceCounties(native,fundingCountyLookup);
        reconciliation.add(dataset,{id:String(entry.sourceRow),status,reason:entry.disposition,sourceState:state,sourceCounties,sourceCountyBasis:'Washington published rate record service counties; exact Census names, not verified provider operating territory',label:dataset==='wa-rates'?native.gaso_name:native.contracted_ambulance_provider_name,waRateObservation:waRateObservation(native,dataset==='wa-rates'?'rate-setting':'contractor',waRateEdition),...(status==='linked'?{routes:targets}:{candidates:targets})});
      }
    await publishSnapshot('wa-ambulance-rates.json',JSON.stringify(shard));
    await publishSnapshot('wa-ambulance-rate-reconciliation.json',JSON.stringify({sourceRows:waRateEdition.count,audit:wa.audit,contractorAudit:wa.contractorAudit}));
  }
  // Enrollment and state-rate evidence is reconciled only after canonical routes are built.
  // Count it on those exact routes and their existing county associations, not on names or service ZIPs.
  for (const row of rows) {
    const route=row.ref.source+'/'+row.ref.id;
    const facts=scopeFactsByProfile[route];
    const profile=profileCoverageByRoute[route];
    addOfficialSourceCoverage(profile,facts);
    clinicalLinkage[route].evidenceCategories=profileEvidenceCategories(profile);
    for(const area of new Set([state,row.county,...(row.otherPlaces??[]).map(p=>p.county)].filter(Boolean))) {
      accumulateProviderCoverage(coverage[area],profile);
    }
  }
  if (process.argv[2]) {
    await writeFile(path.join(process.argv[2], 'coverage-' + state + '.json'), JSON.stringify(coverage));
    await writeFile(path.join(process.argv[2], 'evidence-presence-' + state + '.json'), JSON.stringify(presenceByProfile));
    await writeFile(path.join(process.argv[2], 'eligibility-facts-' + state + '.json'), JSON.stringify(scopeFactsByProfile));
  }
  const clinicalFactsByRoute=new Map(clinicalProfiles.filter(p=>p.ref.state===state).map(p=>[p.ref.source+'/'+p.ref.id,p]));
  for(const [route,entry] of Object.entries(clinicalLinkage)){
    const target={state,route};
    reconciliation.profile(state,route,{counties:entry.counties,sourceKeys:entry.sourceKeys});
    reconciliation.add('provider-geography',{id:state+'/'+route,status:entry.counties.length?'linked':'geography_unresolved',reason:entry.counties.length?'Documented county association':'No verified county association',sourceState:state,routes:[target]});
    for(const key of entry.sourceKeys){
      reconciliation.add('provider-identities',{id:state+'/'+route+'/'+key,status:'linked',reason:'Verified source identity association',sourceState:state,routes:[target]});
      const nativeKey=sourceRouteKey(state,key),targets=nativeRoutes.get(nativeKey)??[];targets.push(target);nativeRoutes.set(nativeKey,targets);
    }
    const clinical=clinicalFactsByRoute.get(route);
    for(const [kind,observations] of Object.entries(entry.factCounts)){
      const clinicalFact=kind==='quality'&&clinical?.quality.length?{kind:'quality' as const,metrics:clinical.quality}:kind==='people'&&clinical?.roles.length?{kind:'medical-oversight' as const,roles:clinical.roles}:undefined;
      if(clinicalFact?.kind==='quality')assert.equal(clinicalFact.metrics.length,observations,'Clinical quality fact conservation '+route);
      reconciliation.add('provider-facts',{id:state+'/'+route+'/'+kind,status:'linked',reason:'Canonical brief fact category',sourceState:state,routes:[target],observations,...(clinicalFact?{clinicalFact}:{})});
    }
    const op=operationProfiles[route];
    for(const key of [...op.contactSourceKeys,...op.billingContactSourceKeys]){
      const targets=contactRoutes.get(key)??[];targets.push(target);contactRoutes.set(key,targets);
    }
  }
  for(const entry of stationDispositions){
    const row=entry.providerKey?directoryByKey.get(entry.providerKey):undefined;
    const target=row?{state,route:row.ref.source+'/'+row.ref.id}:undefined;
    const status=entry.status==='linked'||entry.status==='no_historical_measure'?'linked':entry.status==='identity_conflict'?'identity_conflict':entry.status==='unmatched'?'identity_unresolved':'excluded';
    const candidates=(entry.candidateKeys??[]).flatMap(key=>{
      const r=directoryByKey.get(key);return r?[{state,route:r.ref.source+'/'+r.ref.id}]:[];
    });
    const original=historicSiteRows.get(state+'/'+entry.sourceId);
    if(status==='linked')assert.ok(target&&entry.providerKey&&entry.basis,'Verified historical site lacks canonical route or basis');
    assert.ok(original,'Missing native historical station observation');
    const originalCounty=reportedStationCounty(original);
    const placement=retainedPracticeCounty({state,city:original.CITY??'',zip:original.ZIP??''},undefined,zctaCounty,providerLocalities.zipLocalities,censusCountyState,manifest.countyNames)
      ??corroboratedHistoricalStationCounty(original,historicalStationPoints.get(state+'/'+entry.sourceId),state,zctaCounty,providerLocalities.zipLocalities,censusCountyState,manifest.countyNames,stationCountyAtPoint);
    reconciliation.add('historical-stations',{...(entry.stationReviewGap?{stationReviewGap:entry.stationReviewGap}:{}),stationObservation:historicStationObservation(original),...(originalCounty!==undefined?{sourceCountyReported:originalCounty}:{}),...(status==='linked'&&entry.providerKey&&entry.basis?{stationIdentity:{providerKey:entry.providerKey,basis:entry.basis,...(entry.stationId?{stationId:entry.stationId}:{}),scope:entry.status==='no_historical_measure'?'historical-site-identity-only':'historical-site-measures'}}:{}),...(placement?{sourceCounty:placement.county,sourceCountyBasis:placement.countyBasis}:{}),id:state+'/'+entry.sourceId,status,reason:[entry.status,entry.basis,entry.claimedKey?'Source claims '+entry.claimedKey:undefined].filter(Boolean).join(' · '),label:[entry.sourceName,entry.sourceAddress].filter(Boolean).join(' · '),sourceState:state,...(status==='linked'&&target?{routes:[target]}:candidates.length?{candidates}:{})});
  }
  const enrollmentNative=new Map((officialEligibility.byState.get(state)??[]).map(row=>[row.enrollmentId,row]));
  for(const entry of official.audit){
    const status=holdStatus(entry.status),targets=entry.candidates.map(route=>({state,route}));
    const base={id:state+'/'+entry.id,status,reason:entry.status,sourceState:state,...(status==='linked'?{routes:targets}:{candidates:targets})};
    if(entry.type==='enrollment'){
      const original=enrollmentNative.get(entry.id);
      assert.ok(original,'Missing original CMS enrollment '+entry.id);
      reconciliation.add('official-enrollment',{...base,label:original.organization,eligibilityObservation:enrollmentSourceObservation(original,officialEligibility.manifest)});
    }else{
      const original=officialEligibility.credentialOriginal.get(entry.id);
      assert.ok(original,'Missing original state credential '+entry.id);
      const v=original.values;
      const reportedCounty=v.service_county;
      // Directory jurisdiction is distinct from a source address, which is distinct from service territory.
      const sourceCounty=v.service_state===state&&reportedCounty?fundingCountyLookup(state,reportedCounty):undefined;
      reconciliation.add('official-credential',{...base,label:v.service_name,eligibilityObservation:original,
        ...(reportedCounty?{sourceCountyReported:reportedCounty}:{}),
        ...(sourceCounty?{sourceCounty,sourceCountyBasis:'Missouri directory reported credential address county; unique Census county equivalent'}:{})});
    }
  }
  const operationSummary:Record<string,number>={profiles:rows.length,retainedHistoricStationRows:stationDispositions.length,linkedHistoricStationRows:0,identityConflictStationRows:0,unmatchedStationRows:0,noHistoricalMeasureRows:0,profilesWithContacts:0,profilesWithBillingContacts:0,profilesWithEquipment:0,profilesWithProcurement:0,profilesWithNamedLeadership:0,profilesWithOperations:0};
  for(const entry of stationDispositions){
    const field={linked:'linkedHistoricStationRows',identity_conflict:'identityConflictStationRows',unmatched:'unmatchedStationRows',no_historical_measure:'noHistoricalMeasureRows'}[entry.status];
    operationSummary[field]++;
  }
  for(const entry of Object.values(operationProfiles)){
    if(entry.contactSourceKeys.length)operationSummary.profilesWithContacts++;
    if(entry.billingContactSourceKeys.length)operationSummary.profilesWithBillingContacts++;
    if(entry.equipmentRows)operationSummary.profilesWithEquipment++;
    if(entry.procurementRows)operationSummary.profilesWithProcurement++;
    if(entry.namedLeadershipRows)operationSummary.profilesWithNamedLeadership++;
    if(entry.operationsRows)operationSummary.profilesWithOperations++;
  }
  assert.equal(Object.keys(operationProfiles).length,rows.length);
  assert.equal(Object.values(operationProfiles).reduce((n,row)=>n+row.historicStationIds.length,0),operationSummary.linkedHistoricStationRows);
  operationsByState[state]=operationSummary;
  usfaOperationsByState[state]=summarizeUsfaGeographicOperations(Object.values(operationProfiles).map(p=>p.usfa),state);
  await publishSnapshot('operations-reconciliation-'+state+'.json',JSON.stringify({schemaVersion:1,state,summary:operationSummary,usfa:usfaOperationsByState[state],profiles:operationProfiles,stationDispositions}));
  assert.equal(Object.keys(clinicalLinkage).length,rows.length);
  await fieldLineage.finish(publishSnapshot);
  await publishSnapshot('clinical-linkage-'+state+'.json',JSON.stringify(clinicalLinkage));
  stateClinicalCoverage[state]=coverage[state];
  for(const k of Object.keys(nationalClinicalCoverage) as (keyof Coverage)[]) nationalClinicalCoverage[k]+=coverage[state][k];
  generatedFiles.delete('/data/providers/contacts-' + state + '.json');
  counts.states++;
  counts.sourceRoutes += refs.length;
  counts.profiles += rows.length;
}
assert.equal(Object.keys(stateClinicalCoverage).length,51);
assert.equal(nationalClinicalCoverage.profiles,counts.profiles);
// Reconcile every retained physician snapshot identity exactly once. An unlinked
// record remains acquired evidence, never an assumed absence or agency outcome.
const physicianLedger=Object.fromEntries(Object.keys(physicianCmsSnapshot.physicians).sort().map(npi=>{
  const routes=physicianRoutes.get(npi)??[];
  return [npi,{status:routes.length?'linked':'retained_without_verified_provider_route',rows:physicianRowCounts(npi),routes}];
}));
const physicianReconciliation={retainedNpis:Object.keys(physicianLedger).length,linkedNpis:physicianRoutes.size,unlinkedNpis:Object.keys(physicianLedger).length-physicianRoutes.size,byNpi:physicianLedger};
assert.equal(physicianReconciliation.retainedNpis,physicianReconciliation.linkedNpis+physicianReconciliation.unlinkedNpis);
const organizationLedger=Object.fromEntries([...retainedOrganizationClaims.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([npi,rows])=>{
  const routes=organizationClaimRoutes.get(npi)??[];
  return [npi,{status:routes.length?'linked':'retained_without_verified_provider_route',rows,routes,sourceIdentity:retainedMedicareIdentity.get(npi)??null}];
}));
const groundCohort=Object.entries(organizationLedger).filter(([,entry])=>entry.sourceIdentity?.groundEmergency2024&&Object.hasOwn(manifest.byState,entry.sourceIdentity.state));
const groundCohortByState=Object.fromEntries(Object.keys(manifest.byState).map(state=>{
  const cohort=groundCohort.filter(([,entry])=>entry.sourceIdentity?.state===state);
  const linked=cohort.filter(([,entry])=>entry.routes.length).length;
  return [state,{retained:cohort.length,linked,unresolved:cohort.length-linked}];
}));
const groundEmergency2024={grain:'Distinct billing NPI with positive A0427/A0429/A0433 units; source address state, not provider operating geography',retained:groundCohort.length,linked:groundCohort.filter(([,entry])=>entry.routes.length).length,byState:groundCohortByState};
const organizationReconciliation={retainedNpis:retainedOrganizationClaims.size,linkedNpis:organizationClaimRoutes.size,unlinkedNpis:retainedOrganizationClaims.size-organizationClaimRoutes.size};
assert.equal(organizationReconciliation.retainedNpis,organizationReconciliation.linkedNpis+organizationReconciliation.unlinkedNpis);
assert.equal(reciprocalBillingAudit.size,nativeBillingPairs.length,'Native billing pair disposition conservation');
const reciprocalDecisions=[...reciprocalBillingAudit.values()].sort((a,b)=>a.npi.localeCompare(b.npi));
for(const d of reciprocalDecisions.filter(d=>d.status==='linked')){
  const routes=organizationClaimRoutes.get(d.npi)??[];
  assert.equal(routes.length,1,'Recovered NPI has conflicting verified provider routes: '+d.npi);
  assert.equal(routes[0].state,d.route?.state);assert.equal(routes[0].route,d.route?.route);
}
await publishSnapshot('billing-reconciliation-national.json',JSON.stringify({schemaVersion:1,...organizationReconciliation,groundEmergency2024,byNpi:organizationLedger,
  reciprocalRecovery:{sourceReportSha256:reciprocalBillingReportSha,sourcePairs:nativeBillingPairs.length,decisions:reciprocalDecisions}}));
assert.equal(new Set(clinicalProfiles.map(p=>p.ref.state+'/'+p.ref.source+'/'+p.ref.id)).size,clinicalProfiles.length);
assert.equal(clinicalProfiles.filter(p=>p.roles.length).length,nationalClinicalCoverage.medicalDirection);
assert.equal(clinicalProfiles.filter(p=>p.quality.some(q=>q.clinicalObservation?.kind==='outcome'&&q.clinicalObservation.scope==='provider')).length,nationalClinicalCoverage.agencyOutcomes);
const rosterDelivery=await buildHeldClinicalRoster(fundingCountyLookup,clinicalProfiles);
const physicianCandidateCoverage=buildPhysicianCandidateCoverage(JSON.parse(await readFile(new URL('../../../research/clinical-intelligence/physician-npi-candidates-2026-12-02.json',import.meta.url),'utf8')));
await publishSnapshot('clinical-coverage-national.json',JSON.stringify({schemaVersion:1,national:nationalClinicalCoverage,states:stateClinicalCoverage,physicianReconciliation,organizationReconciliation,clinicalProfiles,physicianCandidateCoverage,physicianApiQueries:retainedPhysicianApiReceipts(),heldClinicalRoster:rosterDelivery.held,resolvedClinicalRoster:rosterDelivery.resolved}));
for(const source of secondaryRows){
  if(linkedPracticeRows.has(source.sourceKey))continue;
  const candidates=billingPracticeCandidates.get(source.parentNpi);
  if(!candidates?.size){practiceDisposition.set(source.sourceKey,{status:'no_verified_provider_route'});continue;}
  if(candidates.size!==1){practiceDisposition.set(source.sourceKey,{status:'ambiguous_billing_identity',candidateRefs:[...candidates.values()].map(candidate=>candidate.ref)});continue;}
  const target=[...candidates.values()][0];
  // The address belongs to the billing NPI, not necessarily to the operating agency.
  const geocode=joinMonthlyGeocodes(source.parentNpi,practicesByNpi.get(source.parentNpi)??[],coordinatesByNpi.get(source.parentNpi)??[]).find(row=>row.sourceKey===source.sourceKey);
  const addressCounty=geocode?.censusCountyAsReported;
  const placement=retainedPracticeCounty(source.address,addressCounty,zctaCounty,providerLocalities.zipLocalities,censusCountyState,manifest.countyNames,source.sourceKey,source.sourceRow);
  practiceDisposition.set(source.sourceKey,{status:'linked_billing_identity',ref:target.ref,...(placement?{county:placement.county}:{})});
  if(!placement)continue;
  const mappedCounty=placement.county;
  const locations=countyPracticeLocations.get(mappedCounty)??[];
  locations.push({key:source.sourceKey,record:target.ref,name:target.name,npi:source.parentNpi,address:addressText(source.address),city:source.address.city,reportingPeriod:source.parentSourceDate,countyBasis:placement.countyBasis,...(placement.countyEvidence?{countyEvidence:placement.countyEvidence}:{}),relationship:'billing-identity'});
  countyPracticeLocations.set(mappedCounty,locations);
}
assert.equal(practiceDisposition.size,secondaryRows.length,'Every retained NPPES secondary address must be accounted for');
// Source-address geography is independent of a provider relationship. Retain it
// for review even when no operating or billing route can be established.
const practiceLedger=secondaryRows.map(source=>{
  const geocode=joinMonthlyGeocodes(source.parentNpi,practicesByNpi.get(source.parentNpi)??[],coordinatesByNpi.get(source.parentNpi)??[]).find(row=>row.sourceKey===source.sourceKey);
  const placement=retainedPracticeCounty(source.address,geocode?.censusCountyAsReported??undefined,zctaCounty,providerLocalities.zipLocalities,censusCountyState,manifest.countyNames,source.sourceKey,source.sourceRow);
  const disposition=practiceDisposition.get(source.sourceKey)!;
  if(disposition.ref)assert.equal(disposition.county,placement?.county,'Linked practice county must agree with independent source geography');
  return {sourceKey:source.sourceKey,npi:source.parentNpi,addressState:source.address.state,...disposition,...(placement?{sourceCounty:placement.county,sourceCountyBasis:placement.countyBasis,...(placement.countyEvidence?{sourceCountyEvidence:placement.countyEvidence}:{})}:{})};
});
await publishSnapshot('practice-reconciliation-national.json',JSON.stringify({schemaVersion:1,sourceRows:secondaryRows.length,rows:practiceLedger}));
for (const state of Object.keys(manifest.byState)) {
  const locations = Object.fromEntries(
    [...countyPracticeLocations].filter(([county]) => censusCountyState.get(county) === state),
  );
  await publishSnapshot('practices-' + state + '.json', JSON.stringify(locations));
}
const inDirectoryScope = femaPublicAssistanceEdition.records.filter(row =>
  Object.hasOwn(manifest.byState, row.stateAbbreviation),
);
const afgInDirectoryScope = openFemaAfgEdition.records.filter(row =>
  Object.hasOwn(manifest.byState, row.vendorState),
);
const eligibleObligatedInScope = inDirectoryScope.filter(row =>
  row.damageCategoryCode === 'E - Buildings and Equipment' &&
  row.eligibilityStatus === 'E' &&
  row.fundingStatus === 'O',
);
assert.equal(
  publicAssistanceTotals.sourceRows,
  inDirectoryScope.length,
  'Every retained FEMA category-E source row in the state/DC directory scope must be counted',
);
assert.equal(
  publicAssistanceTotals.eligibleAndObligatedRows,
  eligibleObligatedInScope.length,
  'Every eligible FEMA obligation in the state/DC directory scope must be reconciled',
);
assert.equal(
  publicAssistanceTotals.attachedRows +
    publicAssistanceTotals.ambiguousRows +
    publicAssistanceTotals.unmatchedRows + duplicatePublicAssistanceRows,
  publicAssistanceTotals.eligibleAndObligatedRows,
  'Every eligible FEMA obligation must be attached, ambiguous, unmatched or a duplicate observation exactly once',
);
console.log('Validated FEMA Public Assistance profile mapping', JSON.stringify({
  ...publicAssistanceTotals,
  outsideDirectoryScope: femaPublicAssistanceEdition.records.length - inDirectoryScope.length,
}));
assert.equal(
  openFemaAfgTotals.sourceRows,
  afgInDirectoryScope.length,
  'Every retained OpenFEMA AFG source row in the state/DC directory scope must be counted',
);
assert.equal(
  openFemaAfgTotals.attachedRows + openFemaAfgTotals.ambiguousRows + openFemaAfgTotals.unmatchedRows,
  openFemaAfgTotals.sourceRows,
  'Every OpenFEMA AFG source row in the state/DC directory scope must be mapped, ambiguous or unmatched exactly once',
);
console.log('Validated OpenFEMA AFG provider mapping', JSON.stringify({
  ...openFemaAfgTotals,
  firstFiscalYear: openFemaAfgEdition.firstFiscalYear,
  lastFiscalYear: openFemaAfgEdition.lastFiscalYear,
  outsideDirectoryScope: openFemaAfgEdition.records.length - afgInDirectoryScope.length,
}));
const nationalFunding:Record<string,Record<string,number>>={};
for(const summary of Object.values(fundingReconciliationByState))for(const [source,counts] of Object.entries(summary)){
  const total=nationalFunding[source]??={};
  for(const [status,count] of Object.entries(counts))total[status]=(total[status]??0)+count;
}
assert.equal(Object.keys(fundingReconciliationByState).length,51);
const outsideFunding={afg:openFemaAfgEdition.records.filter(row=>!Object.hasOwn(manifest.byState,row.vendorState)).map(row=>({sourceId:row.id,state:row.vendorState})),publicAssistance:femaPublicAssistanceEdition.records.filter(row=>!Object.hasOwn(manifest.byState,row.stateAbbreviation)).map(row=>({sourceId:row.id,state:row.stateAbbreviation}))};
await publishSnapshot('funding-reconciliation-national.json',JSON.stringify({schemaVersion:1,national:nationalFunding,states:fundingReconciliationByState,outsideDirectory:outsideFunding}));
const auditRows=Object.values(officialAudit).flat();
const outsideDirectory=[...officialEligibility.byState].filter(([state])=>!Object.hasOwn(officialAudit,state)).flatMap(([state,rows])=>rows.map(row=>({state,id:row.enrollmentId,status:'outside_state_dc_directory'})));
assert.equal(auditRows.filter(x=>x.type==='enrollment').length+outsideDirectory.length,officialEligibility.manifest.sourceRows);
assert.equal(auditRows.filter(x=>x.type==='credential').length,officialEligibility.credentials.length);
await publishSnapshot('official-eligibility-reconciliation.json',JSON.stringify({schemaVersion:1,sourceRows:officialEligibility.manifest.sourceRows,credentialRows:officialEligibility.credentials.length,outsideDirectory,states:officialAudit}));
const nationalOperations:Record<string,number>={};
for(const summary of Object.values(operationsByState))for(const [key,value] of Object.entries(summary))nationalOperations[key]=(nationalOperations[key]??0)+value;
assert.equal(nationalOperations.profiles,counts.profiles);
const unlinkedContactKeys=[...allContacts.keys()].filter(key=>!linkedContactKeys.has(key)).sort();
const outsideStationRows=[...siteArchive].filter(([state])=>!Object.hasOwn(operationsByState,state)).flatMap(([state,sites])=>sites.map(site=>({state,sourceId:site.OBJECTID})));
assert.equal(nationalOperations.retainedHistoricStationRows+outsideStationRows.length,[...siteArchive.values()].reduce((n,sites)=>n+sites.length,0));
await publishSnapshot('operations-reconciliation-national.json',JSON.stringify({schemaVersion:1,national:nationalOperations,states:operationsByState,usfa:{national:mergeUsfaStateSummaries(Object.values(usfaOperationsByState)),states:usfaOperationsByState},archiveContacts:{eligibleRecords:allContacts.size,linkedKeys:linkedContactKeys.size,unlinkedKeys:unlinkedContactKeys},outsideStationRows}));
for(const [npi,entry] of Object.entries(physicianLedger))reconciliation.add('physician-cms',{id:npi,status:entry.routes.length?'linked':'identity_unresolved',reason:entry.status,routes:entry.routes.map(({state,route})=>({state,route})),observations:Object.values(entry.rows).reduce((a,b)=>a+b,0)});
const physicianSourceStates=new Set(Object.keys(manifest.byState));
for(const [npi,entry] of Object.entries(physicianLedger)){
  const rows=retainedPhysicianRows(npi);
  assert.equal(rows.length,Object.values(entry.rows).reduce((a,b)=>a+b,0),'Retained physician row conservation '+npi);
  for(const row of rows){
    const sourceState=physicianSourceState(row,physicianSourceStates);
    reconciliation.add('physician-'+row.kind,{id:row.sourceId,status:entry.routes.length?'linked':'identity_unresolved',reason:entry.routes.length?'Exact physician NPI and source-reported medical oversight; individual/group scope':'Retained physician row without verified oversight relationship',routes:entry.routes.map(({state,route})=>({state,route})),label:'Physician NPI '+npi+' · Reporting year '+row.reportingYear,observations:1,physicianObservation:row,...(sourceState?{sourceState}:{})});
  }
}
assert.equal(retainedBillingReferences.size,retainedOrganizationClaims.size);
for(const [npi,entry] of Object.entries(organizationLedger)){
 const review=reciprocalBillingAudit.get(npi);
 const heldCandidate=!entry.routes.length&&review?.route&&review.status!=='linked'&&review.status!=='existing-relationship'?review.route:undefined;
 reconciliation.add('organization-billing',{id:npi,billingReference:retainedBillingReferences.get(npi)!,status:entry.routes.length?'linked':'identity_unresolved',
 reason:entry.routes.length?entry.status:review?'Native CMS/USFA identity review: '+review.status+'; no verified billing route':entry.sourceIdentity?.groundEmergency2024?'Retained ground emergency billing NPI without verified provider route':entry.status,
 sourceState:entry.sourceIdentity?.state,label:entry.sourceIdentity?.name,routes:entry.routes.map(({state,route})=>({state,route})),
 ...(heldCandidate?{candidates:[heldCandidate]}:{}),observations:entry.rows.medicareRows+entry.rows.medicaidYears});
}
const originalPracticeRows=new Map(secondaryRows.map(row=>[row.sourceKey,row]));
assert.equal(originalPracticeRows.size,secondaryRows.length);
for(const entry of practiceLedger){
  const original=originalPracticeRows.get(entry.sourceKey);assert.ok(original,'Missing retained practice source '+entry.sourceKey);
  const routes=entry.ref?[{state:entry.ref.state,route:entry.ref.source+'/'+entry.ref.id}]:[];
  const status=entry.ref?(entry.county?'linked':'geography_unresolved'):entry.status==='ambiguous_billing_identity'?'ambiguous':'identity_unresolved';
  const candidates=(entry.candidateRefs??[]).map(ref=>({state:ref.state,route:ref.source+'/'+ref.id}));
  reconciliation.add('nppes-practices',{id:entry.sourceKey,status,reason:entry.status??'Unclassified address',sourceState:entry.addressState,sourceCounty:entry.sourceCounty,sourceCountyBasis:entry.sourceCountyBasis,practiceObservation:practiceSourceObservation(original),routes,...(candidates.length?{candidates}:{})});
}
// Recover native source geography even when no operating or billing provider
// route has been established. No raw address or new contact route is published.
assert.ok([...archivedContactLocalities.keys()].every(key=>allContacts.has(key)),'Orphan retained contact locality');
for(const [key,contact] of allContacts){
  const routes=contactRoutes.get(key)??[];
  const placement=retainedContactCounty(archivedContactLocalities.get(key),contact.state,zctaCounty,providerLocalities.zipLocalities,censusCountyState,manifest.countyNames);
  reconciliation.add('archive-contacts',{id:key,status:routes.length?'linked':'identity_unresolved',reason:routes.length?'Retained contact in canonical brief':'No verified contact route',label:contact.agency,sourceState:contact.state,...(placement?{sourceCounty:placement.county,sourceCountyBasis:placement.countyBasis}:{}),contactObservation:archivedContactObservation(key,contact),routes});
}
for(const entry of outsideStationRows){
  const original=historicSiteRows.get(entry.state+'/'+entry.sourceId);
  assert.ok(original);
  const originalCounty=reportedStationCounty(original);
  reconciliation.add('historical-stations',{id:entry.state+'/'+entry.sourceId,status:'excluded',reason:'Outside state/DC directory',sourceState:entry.state,...(originalCounty!==undefined?{sourceCountyReported:originalCounty}:{}),stationObservation:historicStationObservation(original)});
}
for(const [source,entries] of Object.entries(outsideFunding))entries.forEach((entry,index)=>{
  const afgRow=source==='afg'?retainedAfgRows.get(entry.sourceId):undefined;
  if(source==='afg')assert.ok(afgRow&&afgRow.vendorState===entry.state);
  const paRow=source==='publicAssistance'?retainedPaRows.get(entry.sourceId):undefined;
  if(source==='publicAssistance')assert.ok(paRow&&paRow.stateAbbreviation===entry.state,'Outside PA source identity mismatch');
  reconciliation.add(source==='afg'?'funding-afg':'funding-pa',{id:'outside/'+index+'/'+entry.sourceId,status:'excluded',reason:'Outside state/DC directory',sourceState:entry.state,...(afgRow?{label:afgRow.vendorName,fundingObservation:afgWithFederalDetail(afgRow)}:{}),...(paRow?{label:paRow.applicantName,paObservation:paSourceObservation(paRow,femaPublicAssistanceEdition)}:{})});
});
for(const entry of outsideDirectory){
  const original=officialEligibility.byState.get(entry.state)?.find(row=>row.enrollmentId===entry.id);
  assert.ok(original,'Missing outside-directory original enrollment '+entry.id);
  reconciliation.add('official-enrollment',{id:entry.state+'/'+entry.id,status:'excluded',reason:entry.status,sourceState:entry.state,label:original.organization,eligibilityObservation:enrollmentSourceObservation(original,officialEligibility.manifest)});
}
// Resolve additional source-native department records using only existing verified
// identity keys. An ambiguous key is kept as a candidate, not assigned.
for(const [folder,dataset,countField] of [['neris-incidents','neris-incidents','departments'],['neris-department-facts','neris-departments','sourceRows']] as const){
  const index=JSON.parse(await readFile(path.join(root,'registry',folder,'index.json'),'utf8')) as {sourceUrl:string;referenceUrl:string;retrievedAt:string;sourceModifiedAt:string;states:Record<string,{file:string;sha256:string;decodedSha256:string;directorySha256:string;departments?:number;sourceRows?:number}>};
  for(const [state,descriptor] of Object.entries(index.states)){
    assert.ok(descriptor.file.startsWith(state+'-') && /^[A-Z]{2}-[a-f0-9]{12}[.]json[.]gz$/.test(descriptor.file),'Invalid source shard filename: '+descriptor.file);
    const bytes=await readFile(path.join(root,'registry',folder,descriptor.file));
    const decoded=gunzipSync(bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),descriptor.sha256);
    assert.equal(createHash('sha256').update(decoded).digest('hex'),descriptor.decodedSha256);
    const retained=JSON.parse(decoded.toString()) as Record<string,unknown>;
    assert.equal(Object.keys(retained).length,descriptor[countField]);
    for(const id of Object.keys(retained)){
      const key=sourceRouteKey(state,'NERIS:'+id),targets=nativeRoutes.get(key)??[];
      const status=targets.length>1?'ambiguous':targets.length===0?'identity_unresolved':dataset==='neris-incidents'&&!nerisRendered.has(key)?'review_required':'linked';
      reconciliation.add(dataset,{id:state+'/'+id,operationalObservation:retainedNerisObservation(dataset,state,id,retained[id],index,descriptor),status,reason:status==='linked'?'Exact source-native department identity':status==='review_required'?'Verified identity exists but incident metric absent from canonical brief':'No unique verified department route',sourceState:state,...(status==='linked'?{routes:targets}:{candidates:targets})});
    }
  }
}
for(const [state,records] of Object.entries(nfirs))for(const id of Object.keys(records)){
  const key=sourceRouteKey(state,'FDID:'+state+':'+id),targets=nativeRoutes.get(key)??[];
  const status=targets.length>1?'ambiguous':targets.length===0?'identity_unresolved':nfirsRendered.has(key)?'linked':'review_required';
  reconciliation.add('nfirs-incidents',{id:state+'/'+id,operationalObservation:retainedNfirsObservation(state,id,records[id],nfirsArchiveSha256),status,reason:status==='linked'?'Exact FDID and rendered incident measures':status==='review_required'?'Verified identity exists but incident measure not rendered':'No unique verified FDID route',sourceState:state,...(status==='linked'?{routes:targets}:{candidates:targets})});
}
await reconciliation.publish(publishSnapshot);
await fieldLineage.publish(publishSnapshot);
await verifySupplementalIntegration(integrationEntries,publishSnapshot);
const equipmentEvidencePriority = buildPortfolioEquipmentPriority(equipmentEvidencePriorityInputs);
assert.equal(
  equipmentEvidencePriority.providerCount,
  counts.equipment,
  'Portfolio equipment queue must cover every public profile with equipment evidence',
);
assert.equal(equipmentEvidencePriority.population?.length,counts.profiles,'Equipment evaluation must include every canonical directory route');
await publishSnapshot('equipment-evidence-priority.json', JSON.stringify(equipmentEvidencePriority));
const serviceSegmentation=segmentationByGeography(equipmentEvidencePriority.population!);
await publishSnapshot('physical-coverage.json',JSON.stringify({schemaVersion:1,states:locationCoverage,national:nationalCoverage(locationCoverage)}));
await publishSnapshot('service-segmentation-national.json',JSON.stringify({schemaVersion:2,state:'all',summary:serviceSegmentation.national,counties:{},review:{total:nationalReview,counties:{}}}));
for(const state of Object.keys(manifest.byState)){
 const summary=serviceSegmentation.states[state];
 assert.ok(summary,'Missing state service segmentation '+state);
 const counties=Object.fromEntries(Object.entries(serviceSegmentation.counties).filter(([key])=>key.startsWith(state+'/')).map(([key,value])=>[key.split('/')[1],value]));
 await publishSnapshot('service-segmentation-'+state+'.json',JSON.stringify({schemaVersion:2,state,summary,counties,review:stateReviews[state]}));
}
const commercialCoverage=measureCommercialCoverage(equipmentEvidencePriority,new Date().toISOString().slice(0,10),Date.now(),authorityCoverage(providerProfileEvidence).links);
assert.ok(commercialCoverage,'Commercial coverage requires complete canonical provider denominator');
assert.equal(commercialCoverage.total.providers,counts.profiles);
assert.equal(partyNational.profilesEvaluated,counts.profiles,'Commercial party evaluation must cover every canonical provider');
assert.equal(Object.keys(partyStates).length,Object.keys(manifest.byState).length);
assert.equal(Object.values(partyStates).reduce((n,r)=>n+r.relationships,0),partyNational.relationships);
console.log('National commercial party evidence coverage: '+JSON.stringify({national:partyNational,states:partyStates,limitations:'Provider-associated role observations, not unique organizations, verified current end users or sales opportunities'}));
console.log('Validated commercial coverage',JSON.stringify({asOf:commercialCoverage.asOf,total:commercialCoverage.total,states:commercialCoverage.states}));
const unattached = providerProfileEvidence.filter(entry => !attachedEvidence.has(entry.registryKey));
assert.deepEqual(unattached.map(entry => entry.registryKey), [], 'Department evidence has no route to a profile');
console.log('Validated department directory', JSON.stringify({ ...counts, counties: counties.size, attachedEvidence: attachedEvidence.size }));

if(buildReceiptPath){
 assert.equal(commercialDeliveryChecks.profiles,counts.profiles);
 console.log('Verified provider commercial inputs',JSON.stringify(commercialDeliveryChecks));
 const sourceCommit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 assert.match(sourceCommit,/^[a-f0-9]{40,64}$/);
 await mkdir(path.dirname(buildReceiptPath),{recursive:true});
 await writeFile(path.join(path.dirname(buildReceiptPath),'service-segmentation-rollups.json'),JSON.stringify({sourceCommit,scope:'Source-reported classifications; overlapping county membership and segments, not licensing or installed inventory.',...serviceSegmentation})+'\n');
 const vendorRollups=portfolioVendorPenetrationByGeography(equipmentEvidencePriority,commercialCoverage.asOf,censusCountyState);
 assert.ok(vendorRollups,'Vendor penetration requires complete directory evidence');
 await writeFile(path.join(path.dirname(buildReceiptPath),'vendor-penetration-rollups.json'),JSON.stringify({sourceCommit,scope:'Dated in-service reports at canonical profile grain; directory and recognized-maker denominators are distinct. Overlapping county and manufacturer counts are not additive or market share.',...vendorRollups})+'\n');
 await writeFile(buildReceiptPath,JSON.stringify({schemaVersion:1,sourceCommit,profiles:counts.profiles,states:Object.keys(manifest.byState).length,scope:'Successful national assembly; shared fetch shim and explicitly instrumented direct filesystem reads are separate. Module imports, browser consumers and external API behavior are not certified.',retainedPathReview:retainedPathReview?.snapshot(),directReads:directBuildReadSnapshot(),reads:[...loaderReads.values()].sort((a,b)=>(a.kind+':'+a.asset).localeCompare(b.kind+':'+b.asset))},null,2)+'\n');
}
