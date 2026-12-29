import assert from "node:assert/strict";
import test from "node:test";
import {
  projectPublicRetainedProviderFacts,
  publicRetainedProviderFactsUnavailable,
  type PublicRetainedProviderSourceRow,
} from "./publicRetainedProviderFacts";

const evidence = Object.fromEntries([
  "annualEmergencyVolume", "operationalVolumeContracts", "clinicalOutcomes", "cmsClaims",
  "federalGrant", "defibrillatorBiomedicalFleet", "providerAddress",
].map((key) => [key, { reviewed: true, geographicLevel: "agency", reportingPeriod: "FY2024" }]));

test("retained projection exposes reviewed aggregate business facts and no private narrative fields", () => {
  const source = {
    name: "Synthetic EMS Department",
    stateCode: "OH",
    agencyType: "Municipal 3rd Service EMS",
    providerCategory: "EMS",
    registrySourceName: "USFA NFDR",
    registryIdentifier: "29121",
    registryStateCode: "OH",
    clinicalLevels: ["ALS"],
    transportModes: ["Transport"],
    officialWebsite: "https://agency.example/?private=discarded",
    address: "10 Synthetic Street",
    city: "Synthetic City",
    county: "Synthetic County",
    zipCode: "12345",
    evidence,
    annualCallVolume: 1200,
    annual911Transports: 800,
    annualCardiacArrestCalls: 12,
    bystanderCPRRate: 42,
    utsteinSurvivalRate: 18,
    cmsData: {
      medicareBilledAnnual: 120_000,
      medicareAllowedAnnual: 90_000,
      medicaidBilledAnnual: 22_000,
      medicareClaimsVolume: 200,
      cmsPufReportingPeriod: "2024",
      medicareDenialSource: "must-not-leave-server",
    },
    installedFleet: { defibBrand: "ZOLL X Series", defibUnitsCount: 3, defibAgeYears: 5 },
    grantHistory: [{
      program: "AFG",
      fiscalYear: 2024,
      amount: 50_000,
      status: "Awarded & Disbursed",
      purpose: "private narrative must not leave server",
    }],
    openFollowUpCount: 2,
    latitude: -39.99,
    longitude: -82.99,
    fieldNotes: [{ notes: "private note must not leave server" }],
    followUpTasks: [{ notes: "private task must not leave server", repName: "private staff identity" }],
    keyContacts: [{ name: "private contact", phone: "555-555-5555" }],
    sourceFacts: [{ value: "private source narrative" }],
    _tmProfileEvents: [{ note: "private review history" }],
    workspaceProfile: { identity: { name: "private staff profile" } },
    zollOpportunity: { financialRoiNarrative: "private sales narrative" },
  } as unknown as PublicRetainedProviderSourceRow;

  const result = projectPublicRetainedProviderFacts(source);
  assert.equal(result.status, "available");
  assert.equal(result.provider?.name, "Synthetic EMS Department");
  assert.equal(result.operations.find((item) => item.label === "Annual calls")?.value, 1200);
  assert.equal(result.clinical.find((item) => item.label === "Cardiac-arrest calls")?.reportingPeriod, "FY2024");
  assert.equal(result.billing.find((item) => item.label === "Medicare claims")?.value, 200);
  assert.equal(result.grants[0]?.program, "AFG");
  assert.equal(result.equipment[0]?.item, "ZOLL X Series");
  assert.deepEqual(result.location && [result.location.latitude, result.location.longitude], [-39.99, -82.99]);
  assert.equal(result.openFollowUpCount, 2);
  const serialized = JSON.stringify(result);
  for (const forbidden of [
    "private narrative", "private note", "private task", "private staff", "private contact",
    "private source", "private review", "private sales", "medicareDenialSource", "555-555",
  ]) assert.equal(serialized.includes(forbidden), false, `private data leaked: ${forbidden}`);
  assert.deepEqual(Object.keys(result).sort(), [
    "billing", "clinical", "equipment", "grants", "location", "openFollowUpCount",
    "operations", "provider", "status",
  ]);
});

test("missing private schemas and absent evidence leave exact directory identity visible", () => {
  const result = projectPublicRetainedProviderFacts({
    name: "Synthetic Saved Department",
    stateCode: "FL",
    agencyType: "Municipal EMS",
    registrySourceName: "State EMS",
    registryIdentifier: "123456",
    registryStateCode: "FL",
    clinicalLevels: [],
    transportModes: [],
    officialWebsite: "https://agency.example/",
    latitude: 27.9,
    longitude: -82.4,
  });
  assert.equal(result.status, "available");
  assert.equal(result.provider?.name, "Synthetic Saved Department");
  assert.deepEqual(result.operations, []);
  assert.deepEqual(result.clinical, []);
  assert.deepEqual(result.billing, []);
  assert.deepEqual(result.grants, []);
  assert.deepEqual(result.equipment, []);
  assert.equal(result.location, null);
  assert.equal(result.openFollowUpCount, null);
  assert.equal(JSON.stringify(result).includes("workspaceProfile"), false);
  assert.deepEqual(publicRetainedProviderFactsUnavailable("ambiguous"), {
    status: "ambiguous",
    provider: null,
    operations: [],
    clinical: [],
    billing: [],
    grants: [],
    equipment: [],
    location: null,
    openFollowUpCount: null,
  });
});

test("unreviewed or non-provider-scope facts and unsafe product text stay hidden", () => {
  const result = projectPublicRetainedProviderFacts({
    name: "Synthetic County Record",
    stateCode: "TX",
    agencyType: "Municipal EMS",
    registrySourceName: "USFA NFDR",
    registryIdentifier: "12345",
    registryStateCode: "TX",
    evidence: {
      annualEmergencyVolume: { reviewed: true, geographicLevel: "county", reportingPeriod: "FY2024" },
      cmsClaims: { reviewed: false, geographicLevel: "agency", reportingPeriod: "FY2024" },
      verifiedHardware: { reviewed: true, geographicLevel: "agency", reportingPeriod: "FY2024" },
      providerAddress: { reviewed: false, geographicLevel: "agency" },
    },
    annualCallVolume: 5000,
    cmsData: { medicareBilledAnnual: 1_000_000 },
    installedFleet: { defibBrand: "Agency narrative with private details", defibUnitsCount: 4 },
    latitude: 32.8,
    longitude: -96.8,
  });
  assert.deepEqual(result.operations, []);
  assert.deepEqual(result.billing, []);
  assert.equal(result.location, null);
  assert.equal(result.equipment[0]?.item, null);
  assert.equal(result.equipment[0]?.count, 4);
});
