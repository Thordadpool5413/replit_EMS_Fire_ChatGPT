import {
  projectPublicSavedAgencyIdentity,
  type PublicSavedAgencyIdentityRow,
  type PublicSavedAgencySourceRow,
} from "./publicSavedAgencyDirectory";

export type PublicRetainedMetric = {
  label: string;
  value: number;
  unit: "count" | "claims" | "percent" | "minutes" | "USD" | "years" | "units";
  reportingPeriod: string | null;
  geographicLevel: "agency";
};

export type PublicRetainedEquipmentFact = {
  category: "apparatus" | "defibrillator" | "AED" | "mechanical CPR" | "transport ventilator" | "clinical software";
  item: string | null;
  count: number | null;
  ageYears: number | null;
  replacementCycleYears: number | null;
  reportingPeriod: string | null;
};

export type PublicRetainedGrantFact = {
  program: "AFG" | "SAFER";
  fiscalYear: number;
  amount: number | null;
  status: "awarded" | "active_spending" | "application_pending" | "eligible" | "award_recorded" | "not_reported";
};

export type PublicRetainedLocation = {
  kind: "provider";
  latitude: number;
  longitude: number;
  city: string | null;
  state: string | null;
  county: string | null;
};

export type PublicRetainedProviderFacts = {
  status: "available" | "not_found" | "ambiguous";
  provider: PublicSavedAgencyIdentityRow | null;
  operations: PublicRetainedMetric[];
  clinical: PublicRetainedMetric[];
  billing: PublicRetainedMetric[];
  grants: PublicRetainedGrantFact[];
  equipment: PublicRetainedEquipmentFact[];
  location: PublicRetainedLocation | null;
  openFollowUpCount: number | null;
};

type EvidenceMeta = {
  reviewed?: unknown;
  geographicLevel?: unknown;
  reportingPeriod?: unknown;
};

type EquipmentSource = {
  defibBrand?: unknown;
  defibUnitsCount?: unknown;
  defibAgeYears?: unknown;
  aedBrand?: unknown;
  aedUnitsCount?: unknown;
  mechanicalCPR?: unknown;
  cprUnitsCount?: unknown;
  transportVentilator?: unknown;
  ventUnitsCount?: unknown;
  epcrCadSoftware?: unknown;
  dispatchCadVendor?: unknown;
  billingSoftware?: unknown;
  alsAmbulances?: unknown;
  blsAmbulances?: unknown;
  fireEngines?: unknown;
  ladderTrucks?: unknown;
  totalActiveUnits?: unknown;
  avgVehicleAgeYears?: unknown;
  replacementCycleYears?: unknown;
  defibWarrantyStatus?: unknown;
};

export type PublicRetainedProviderSourceRow = PublicSavedAgencySourceRow & {
  evidence?: Record<string, EvidenceMeta>;
  stationsCount?: unknown;
  totalAmbulances?: unknown;
  totalFireEngines?: unknown;
  annualCallVolume?: unknown;
  annual911Transports?: unknown;
  annualCardiacArrestCalls?: unknown;
  bystanderCPRRate?: unknown;
  utsteinSurvivalRate?: unknown;
  cmsData?: {
    medicareBilledAnnual?: unknown;
    medicareAllowedAnnual?: unknown;
    medicaidBilledAnnual?: unknown;
    medicareClaimsVolume?: unknown;
    cmsPufReportingPeriod?: unknown;
    cmsClaimPufYear?: unknown;
  };
  qualityMetrics?: Record<string, unknown>;
  installedFleet?: EquipmentSource;
  apparatusFleet?: EquipmentSource;
  grantHistory?: unknown;
  afgAwarded?: unknown;
  afgAwardAmount?: unknown;
  afgFiscalYear?: unknown;
  openFollowUpCount?: unknown;
  latitude?: unknown;
  longitude?: unknown;
};

const PERIOD = /^(?:FY\s?20\d{2}|CY\s?20\d{2}|20\d{2}(?:-(?:20\d{2}|\d{2}))?|20\d{2}-\d{2}-\d{2}|20\d{2}[-/]Q[1-4]|Q[1-4]\s?20\d{2})$/i;
const PRODUCT_TEXT = /^[A-Za-z0-9][A-Za-z0-9 .&/+()_-]{0,79}$/;
const RECOGNIZED_EQUIPMENT = /\b(?:ZOLL|Philips|Stryker|Medtronic|Hamilton|LIFEPAK|LUCAS|AutoPulse|ImageTrend|ESO|RescueNet|CentralSquare|Motorola|Hexagon|Tyler|Digitech|Optum|Paper|None)\b/i;
const NARRATIVE_TERMS = /\b(?:private|narrative|staff|contact|notes?|email|phone|source|reported|record|account|person|director|chief|manager)\b/i;
const GRANT_STATUSES = new Map<string, PublicRetainedGrantFact["status"]>([
  ["Awarded & Disbursed", "awarded"],
  ["Awarded - Active Spending", "active_spending"],
  ["Application Pending", "application_pending"],
  ["Eligible", "eligible"],
  ["Award recorded — disbursement not reported", "award_recorded"],
]);

const object = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;

const finiteMetric = (value: unknown, max = 1_000_000_000): number | undefined => {
  const parsed = typeof value === "number" ? value : typeof value === "string" && /^\d+(?:\.\d{1,4})?$/.test(value) ? Number(value) : NaN;
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= max ? parsed : undefined;
};

const period = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length <= 20 && PERIOD.test(text) ? text.toUpperCase().replace(/\s+/g, "") : null;
};

function reviewedAgencyEvidence(row: PublicRetainedProviderSourceRow, ...keys: string[]): EvidenceMeta | undefined {
  for (const key of keys) {
    const evidence = row.evidence?.[key];
    if (evidence?.reviewed === true && evidence.geographicLevel === "agency") return evidence;
  }
  return undefined;
}

function addMetric(
  output: PublicRetainedMetric[],
  row: PublicRetainedProviderSourceRow,
  keys: string[],
  label: string,
  value: unknown,
  unit: PublicRetainedMetric["unit"],
  max?: number,
) {
  const evidence = reviewedAgencyEvidence(row, ...keys);
  const parsed = finiteMetric(value, max);
  if (!evidence || parsed === undefined) return;
  output.push({
    label,
    value: parsed,
    unit,
    reportingPeriod: period(evidence.reportingPeriod),
    geographicLevel: "agency",
  });
}

function productText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text || text.length > 80 || !PRODUCT_TEXT.test(text) || !RECOGNIZED_EQUIPMENT.test(text) ||
      NARRATIVE_TERMS.test(text) || /@|\d{3}[-.)\s]\d{3}[-.\s]\d{4}/.test(text)) return null;
  return text;
}

function addEquipment(
  output: PublicRetainedEquipmentFact[],
  row: PublicRetainedProviderSourceRow,
  keys: string[],
  category: PublicRetainedEquipmentFact["category"],
  label: string,
  itemValue: unknown,
  countValue: unknown,
  ageValue?: unknown,
  replacementValue?: unknown,
) {
  const evidence = reviewedAgencyEvidence(row, ...keys);
  if (!evidence) return;
  const item = productText(itemValue);
  const count = finiteMetric(countValue, 100_000);
  const ageYears = ageValue === undefined ? undefined : finiteMetric(ageValue, 100);
  const replacementCycleYears = replacementValue === undefined ? undefined : finiteMetric(replacementValue, 100);
  if (item === null && count === undefined && ageYears === undefined && replacementCycleYears === undefined) return;
  output.push({
    category,
    item,
    count: count ?? null,
    ageYears: ageYears ?? null,
    replacementCycleYears: replacementCycleYears ?? null,
    reportingPeriod: period(evidence.reportingPeriod),
  });
}

function projectGrants(value: unknown): PublicRetainedGrantFact[] {
  if (!Array.isArray(value)) return [];
  const result: PublicRetainedGrantFact[] = [];
  for (const entry of value) {
    const grant = object(entry);
    const year = finiteMetric(grant?.fiscalYear, 2100);
    const program = grant?.program === "AFG" || grant?.program === "SAFER" ? grant.program : undefined;
    if (!program || !year || !Number.isInteger(year) || year < 1990) continue;
    const amount = grant?.amount == null ? null : finiteMetric(grant.amount, 1_000_000_000) ?? null;
    const status = typeof grant?.status === "string" && GRANT_STATUSES.has(grant.status)
      ? GRANT_STATUSES.get(grant.status)!
      : "not_reported";
    result.push({ program, fiscalYear: year, amount, status });
  }
  return result.slice(0, 100);
}

export function projectPublicRetainedProviderFacts(
  row: PublicRetainedProviderSourceRow,
): PublicRetainedProviderFacts {
  const provider = projectPublicSavedAgencyIdentity(row);
  const operations: PublicRetainedMetric[] = [];
  const clinical: PublicRetainedMetric[] = [];
  const billing: PublicRetainedMetric[] = [];
  const equipment: PublicRetainedEquipmentFact[] = [];

  addMetric(operations, row, ["stationCount", "frontlineApparatusStations"], "Stations", row.stationsCount, "count", 100_000);
  addMetric(operations, row, ["annualEmergencyVolume", "annualCallsReceived"], "Annual calls", row.annualCallVolume, "count");
  addMetric(operations, row, ["annualEmergencyVolume", "operationalVolumeContracts"], "Annual 911 transports", row.annual911Transports, "count");
  addMetric(operations, row, ["apparatusBreakdown", "frontlineApparatusStations"], "Ambulances", row.totalAmbulances, "count", 100_000);
  addMetric(operations, row, ["apparatusBreakdown", "frontlineApparatusStations"], "Fire engines", row.totalFireEngines, "count", 100_000);

  addMetric(clinical, row, ["clinicalOutcomes"], "Cardiac-arrest calls", row.annualCardiacArrestCalls, "count");
  addMetric(clinical, row, ["clinicalOutcomes"], "Bystander CPR", row.bystanderCPRRate, "percent", 100);
  addMetric(clinical, row, ["clinicalOutcomes"], "Survival to discharge", row.utsteinSurvivalRate, "percent", 100);
  const qualityLabels: Array<[string, string]> = [
    ["nemsqaStemi12LeadAcquisitionPct", "12-lead acquisition"],
    ["nemsqaChestCompressionFractionPct", "Chest compression fraction"],
    ["nemsqaEtco2VentilationCompliancePct", "ETCO₂ ventilation compliance"],
    ["nemsqaPediatricRespiratorySupportPct", "Pediatric respiratory support"],
    ["nemsqaStrokeLkwDocumentedPct", "Stroke last-known-well documentation"],
    ["nemsqaPainManagementEffectivePct", "Pain management"],
  ];
  for (const [key, label] of qualityLabels) {
    addMetric(clinical, row, ["clinicalOutcomes"], label, row.qualityMetrics?.[key], "percent", 100);
  }

  const billingEvidence = reviewedAgencyEvidence(row, "cmsClaims");
  if (billingEvidence) {
    const billPeriod = period(billingEvidence.reportingPeriod) ??
      period(row.cmsData?.cmsPufReportingPeriod) ?? period(row.cmsData?.cmsClaimPufYear);
    for (const [label, value, unit] of [
      ["Medicare billed", row.cmsData?.medicareBilledAnnual, "USD"],
      ["Medicare allowed", row.cmsData?.medicareAllowedAnnual, "USD"],
      ["Medicaid billed", row.cmsData?.medicaidBilledAnnual, "USD"],
      ["Medicare claims", row.cmsData?.medicareClaimsVolume, "claims"],
    ] as const) {
      const parsed = finiteMetric(value);
      if (parsed !== undefined) billing.push({ label, value: parsed, unit, reportingPeriod: billPeriod, geographicLevel: "agency" });
    }
  }

  const grantEvidence = reviewedAgencyEvidence(row, "federalGrant");
  const grants = grantEvidence ? projectGrants(row.grantHistory) : [];
  if (grantEvidence && !grants.length && row.afgAwarded === true) {
    const year = finiteMetric(row.afgFiscalYear, 2100);
    if (year && Number.isInteger(year) && year >= 1990) {
      grants.push({
        program: "AFG",
        fiscalYear: year,
        amount: finiteMetric(row.afgAwardAmount) ?? null,
        status: "awarded",
      });
    }
  }

  addEquipment(equipment, row, ["apparatusBreakdown", "frontlineApparatusStations"], "apparatus", "Active apparatus", null,
    row.apparatusFleet?.totalActiveUnits, row.apparatusFleet?.avgVehicleAgeYears, row.apparatusFleet?.replacementCycleYears);
  addEquipment(equipment, row, ["defibrillatorBiomedicalFleet", "verifiedHardware"], "defibrillator", "Defibrillator",
    row.installedFleet?.defibBrand, row.installedFleet?.defibUnitsCount, row.installedFleet?.defibAgeYears);
  addEquipment(equipment, row, ["aedFleet", "verifiedHardware"], "AED", "AED",
    row.installedFleet?.aedBrand, row.installedFleet?.aedUnitsCount);
  addEquipment(equipment, row, ["verifiedHardware"], "mechanical CPR", "Mechanical CPR",
    row.installedFleet?.mechanicalCPR, row.installedFleet?.cprUnitsCount);
  addEquipment(equipment, row, ["verifiedHardware"], "transport ventilator", "Transport ventilator",
    row.installedFleet?.transportVentilator, row.installedFleet?.ventUnitsCount);
  addEquipment(equipment, row, ["epcrSystem", "communicationsSystems"], "clinical software", "ePCR / CAD",
    row.installedFleet?.epcrCadSoftware || row.installedFleet?.dispatchCadVendor, null);

  const locationEvidence = reviewedAgencyEvidence(row, "providerAddress");
  const coordinate = (value: unknown, max: number) => {
    const parsed = typeof value === "number" ? value : typeof value === "string" && /^-?\d+(?:\.\d+)?$/.test(value) ? Number(value) : NaN;
    return Number.isFinite(parsed) && Math.abs(parsed) <= max ? parsed : undefined;
  };
  const latitude = coordinate(row.latitude, 90);
  const longitude = coordinate(row.longitude, 180);
  const location = locationEvidence && latitude !== undefined && longitude !== undefined &&
    (latitude !== 0 || longitude !== 0) && provider?.state
    ? {
      kind: "provider" as const,
      latitude,
      longitude,
      city: provider.city,
      state: provider.state,
      county: provider.county,
    }
    : null;

  const openFollowUpCount = row.openFollowUpCount === null || row.openFollowUpCount === undefined
    ? null
    : finiteMetric(row.openFollowUpCount, 100_000) ?? null;

  return {
    status: provider ? "available" : "not_found",
    provider,
    operations,
    clinical,
    billing,
    grants,
    equipment,
    location,
    openFollowUpCount,
  };
}

export function publicRetainedProviderFactsUnavailable(
  status: "not_found" | "ambiguous",
): PublicRetainedProviderFacts {
  return {
    status,
    provider: null,
    operations: [],
    clinical: [],
    billing: [],
    grants: [],
    equipment: [],
    location: null,
    openFollowUpCount: null,
  };
}
