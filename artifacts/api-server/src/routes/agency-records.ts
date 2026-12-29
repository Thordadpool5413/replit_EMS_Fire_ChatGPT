import { isAgencyOperator } from '../../../../shared/providerServiceName.mjs';
import { Router, type IRouter, type Request, type Response } from "express";
import { and, asc, eq, gt, ilike, or, sql } from "drizzle-orm";
import {
  CommitAgencyMutationBody,
  CreateAgencyRecordsBody,
  GetPublicRetainedProviderFactsQueryParams,
  GetPublicRetainedProviderFactsResponse,
  ListPublicSavedAgencyIdentitiesQueryParams,
  ListPublicSavedAgencyIdentitiesResponse,
  ListAgencyRecordsQueryParams,
  UpdateAgencyRecordBody,
  UpdateAgencyWorkspaceProfileBody,
} from "@workspace/api-zod";
import { db, agencyMutationReceiptsTable, agencyRecordsTable } from "@workspace/db";

import { agencyWorkspaceRole, canReadAgencyWorkspaceFields, requireAgencyWorkspace } from "../middlewares/agencyWorkspaceAccess";
import { agencyIdentityTransportPayload } from "../lib/publicAgencyProfile";
import { AddressReviewError, reconcileAddressReviews } from "../lib/addressReviewReconciliation";
import { coordinateDecision, CoordinateDecisionError, preserveCoordinateDecisions, currentCoordinatePreview } from "../lib/coordinateDecision";
import { assertAgencyImportIdentities, AgencyImportIdentityError } from "../lib/agencyImportIdentity";
import {
  mergeTmProfileHistory,
  matchesTmProfileRevision,
  TmProfileValidationError,
  validateTmProfileRequestShape,
} from "../lib/tmProfileHistory";
import { projectPublicSavedAgencyIdentity } from "../lib/publicSavedAgencyDirectory";
import {
  projectPublicRetainedProviderFacts,
  publicRetainedProviderFactsUnavailable,
  type PublicRetainedProviderSourceRow,
} from "../lib/publicRetainedProviderFacts";

import retainedWorkspace, {readGuestEdition} from "./retainedWorkspace";
const router: IRouter = Router();
router.use("/agencies/retained", retainedWorkspace);
router.get("/public-agencies/retained/:state",readGuestEdition);
router.get("/public-agencies/retained/:state/:slug",readGuestEdition);
router.use("/agencies", (_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  res.vary("Cookie").vary("Authorization").vary("Origin").vary("Sec-Fetch-Site").vary("X-Atlas-Workspace");
  next();
});
const statePattern = /^[A-Z]{2}$/;
const MAX_PAGE_SIZE = 500;
const MAX_BATCH_SIZE = 25;
const PUBLIC_PAGE_SIZE = 40;
const PUBLIC_SCAN_BATCH_SIZE = 200;

function hasAgencyId(value: Record<string, unknown>): value is Record<string, unknown> & { id: string } {
  return typeof value.id === "string" && value.id.trim().length > 0 && value.id.length <= 300;
}

function responseRecord(id: string, revision: number, payload: Record<string, unknown>) {
  const transport = agencyIdentityTransportPayload(payload);
  return { id, revision, agency: { ...transport, id, _revision: revision } };
}

function requestError(res: Response, status: number, code: string, message: string) {
  res.status(status).json({ error: { code, message } });
}

function logFailure(req: Request, error: unknown, operation: string) {
  req.log?.error({ err: error, operation }, "Agency record request failed");
}

function routeAgencyId(req: Request): string {
  const value = req.params.agencyId;
  return Array.isArray(value) ? value[0] ?? "" : value;
}

router.get("/agencies/access", (req, res) => {
  if (!req.isAuthenticated()) return requestError(res, 401, "sign_in_required", "Sign in to Replit.");
  if (!canReadAgencyWorkspaceFields(req)) return requestError(res, 403, "workspace_access_required", "Saved agency access requires workspace membership.");
  return res.json({ role: agencyWorkspaceRole(req.user.id), userId: req.user.id });
});

router.get("/public-agencies", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const query = ListPublicSavedAgencyIdentitiesQueryParams.safeParse(req.query);
  if (!query.success) return requestError(res, 400, "invalid_query", "The public provider directory query is invalid.");

  const stateCode = query.data.stateCode?.trim().toUpperCase();
  const requestedLimit = query.data.limit ?? PUBLIC_PAGE_SIZE;
  const search = query.data.q?.trim();
  const predicates = [sql`${agencyRecordsTable.payload}->>'name' <> ''`];
  if (stateCode) predicates.push(eq(agencyRecordsTable.stateCode, stateCode));
  if (search) {
    const escaped = search.replace(/[\\%_]/g, "\\$&");
    const pattern = `%${escaped}%`;
    predicates.push(or(
      ilike(sql`${agencyRecordsTable.payload}->>'name'`, pattern),
      ilike(sql`${agencyRecordsTable.payload}->>'agencyType'`, pattern),
      ilike(sql`${agencyRecordsTable.payload}->>'providerCategory'`, pattern),
      ilike(agencyRecordsTable.stateCode, pattern),
      ilike(sql`${agencyRecordsTable.payload}->>'county'`, pattern),
      ilike(sql`${agencyRecordsTable.payload}->>'city'`, pattern),
      ilike(sql`${agencyRecordsTable.payload}->>'address'`, pattern),
      ilike(sql`${agencyRecordsTable.payload}->>'zipCode'`, pattern),
      ilike(sql`${agencyRecordsTable.payload}->>'officialWebsite'`, pattern),
      ilike(sql`${agencyRecordsTable.payload}->'registryIdentity'->>'sourceName'`, pattern),
      ilike(sql`${agencyRecordsTable.payload}->'registryIdentity'->>'identifier'`, pattern),
      ilike(sql`${agencyRecordsTable.payload}->>'fdid'`, pattern),
    )!);
  }

  const publicRows = [];
  let scanOffset = query.data.offset ?? 0;
  let nextOffset: number | null = null;
  try {
    while (publicRows.length <= requestedLimit) {
      const page = await db.select({
        id: agencyRecordsTable.id,
        name: sql<unknown>`${agencyRecordsTable.payload}->>'name'`,
        agencyType: sql<unknown>`${agencyRecordsTable.payload}->>'agencyType'`,
        providerCategory: sql<unknown>`${agencyRecordsTable.payload}->>'providerCategory'`,
        stateCode: agencyRecordsTable.stateCode,
        fdid: sql<unknown>`${agencyRecordsTable.payload}->>'fdid'`,
        registrySourceName: sql<unknown>`${agencyRecordsTable.payload}->'registryIdentity'->>'sourceName'`,
        registryIdentifier: sql<unknown>`${agencyRecordsTable.payload}->'registryIdentity'->>'identifier'`,
        registryStateCode: sql<unknown>`${agencyRecordsTable.payload}->'registryIdentity'->>'stateCode'`,
        registryName: sql<unknown>`${agencyRecordsTable.payload}->'registryIdentity'->>'name'`,
        registryDeactivatedAt: sql<unknown>`${agencyRecordsTable.payload}->'registryIdentity'->>'deactivatedAt'`,
        registryServiceLevel: sql<unknown>`${agencyRecordsTable.payload}->'registryIdentity'->>'serviceLevel'`,
        clinicalLevels: sql<unknown>`${agencyRecordsTable.payload}->'serviceClassification'->'clinical'`,
        transportModes: sql<unknown>`${agencyRecordsTable.payload}->'serviceClassification'->'transport'`,
        communityParamedicine: sql<unknown>`${agencyRecordsTable.payload}->'serviceClassification'->>'communityParamedicine'`,
        officialWebsite: sql<unknown>`${agencyRecordsTable.payload}->>'officialWebsite'`,
        address: sql<unknown>`${agencyRecordsTable.payload}->>'address'`,
        city: sql<unknown>`${agencyRecordsTable.payload}->>'city'`,
        county: sql<unknown>`${agencyRecordsTable.payload}->>'county'`,
        zipCode: sql<unknown>`${agencyRecordsTable.payload}->>'zipCode'`,
      }).from(agencyRecordsTable)
        .where(and(...predicates))
        .orderBy(asc(agencyRecordsTable.id))
        .offset(scanOffset)
        .limit(PUBLIC_SCAN_BATCH_SIZE);

      if (!page.length) break;
      for (let index = 0; index < page.length; index += 1) {
        const row = page[index];
        if (!row) continue;
        const eligible = isAgencyOperator({
          name: row.name,
          agencyType: row.agencyType,
          registryIdentity: {
            sourceName: row.registrySourceName,
            identifier: row.registryIdentifier,
            stateCode: row.registryStateCode,
            name: row.registryName,
            deactivatedAt: row.registryDeactivatedAt,
            serviceLevel: row.registryServiceLevel,
          },
        });
        if (!eligible) continue;
        const projected = projectPublicSavedAgencyIdentity(row);
        if (!projected) continue;
        if (publicRows.length === requestedLimit) {
          nextOffset = scanOffset + index;
          break;
        }
        publicRows.push(projected);
      }

      if (nextOffset !== null || page.length < PUBLIC_SCAN_BATCH_SIZE) break;
      scanOffset += page.length;
    }
    return res.json(ListPublicSavedAgencyIdentitiesResponse.parse({
      records: publicRows,
      nextOffset,
    }));
  } catch (error) {
    logFailure(req, error, "public-directory");
    return requestError(res, 503, "directory_unavailable", "Saved provider identities are temporarily unavailable.");
  }
});

router.get("/public-agencies/profile", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const query = GetPublicRetainedProviderFactsQueryParams.safeParse(req.query);
  if (!query.success) return requestError(res, 400, "invalid_query", "The exact provider identity query is invalid.");
  const stateCode = query.data.stateCode.toUpperCase();
  const { sourceName, identifier } = query.data;
  const payload = agencyRecordsTable.payload;
  const evidenceFor = (key: string) => sql`jsonb_build_object(
    'reviewed', ${payload}->'factEvidence'->${key}->'reviewed',
    'geographicLevel', ${payload}->'factEvidence'->${key}->>'geographicLevel',
    'reportingPeriod', ${payload}->'factEvidence'->${key}->>'reportingPeriod'
  )`;
  const evidenceProjection = sql<unknown>`jsonb_build_object(
    'stationCount', ${evidenceFor("stationCount")},
    'frontlineApparatusStations', ${evidenceFor("frontlineApparatusStations")},
    'annualEmergencyVolume', ${evidenceFor("annualEmergencyVolume")},
    'annualCallsReceived', ${evidenceFor("annualCallsReceived")},
    'operationalVolumeContracts', ${evidenceFor("operationalVolumeContracts")},
    'apparatusBreakdown', ${evidenceFor("apparatusBreakdown")},
    'clinicalOutcomes', ${evidenceFor("clinicalOutcomes")},
    'cmsClaims', ${evidenceFor("cmsClaims")},
    'federalGrant', ${evidenceFor("federalGrant")},
    'defibrillatorBiomedicalFleet', ${evidenceFor("defibrillatorBiomedicalFleet")},
    'verifiedHardware', ${evidenceFor("verifiedHardware")},
    'aedFleet', ${evidenceFor("aedFleet")},
    'epcrSystem', ${evidenceFor("epcrSystem")},
    'communicationsSystems', ${evidenceFor("communicationsSystems")},
    'providerAddress', ${evidenceFor("providerAddress")}
  )`;
  const safeGrantHistory = sql<unknown>`(
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'program', CASE
        WHEN upper(COALESCE(grant_item.item->>'programName', '')) LIKE '%SAFER%' THEN 'SAFER'
        WHEN upper(COALESCE(grant_item.item->>'programName', '')) LIKE '%AFG%'
          OR upper(COALESCE(grant_item.item->>'programName', '')) LIKE '%FIREFIGHTER%' THEN 'AFG'
        ELSE NULL
      END,
      'fiscalYear', CASE
        WHEN grant_item.item->>'fiscalYear' ~ '^[0-9]{4}$' THEN (grant_item.item->>'fiscalYear')::integer
        ELSE NULL
      END,
      'amount', CASE
        WHEN grant_item.item->>'awardAmount' ~ '^[0-9]{1,12}([.][0-9]{1,2})?$' THEN (grant_item.item->>'awardAmount')::numeric
        ELSE NULL
      END,
      'status', CASE grant_item.item->>'status'
        WHEN 'Awarded & Disbursed' THEN 'Awarded & Disbursed'
        WHEN 'Awarded - Active Spending' THEN 'Awarded - Active Spending'
        WHEN 'Application Pending' THEN 'Application Pending'
        WHEN 'Eligible' THEN 'Eligible'
        WHEN 'Award recorded — disbursement not reported' THEN 'Award recorded — disbursement not reported'
        ELSE NULL
      END
    )), '[]'::jsonb)
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(${payload}->'femaGrantHistory') = 'array'
        THEN ${payload}->'femaGrantHistory' ELSE '[]'::jsonb END
    ) AS grant_item(item)
  )`;
  const openFollowUpCount = sql<unknown>`CASE
    WHEN jsonb_typeof(${payload}->'followUpTasks') = 'array' THEN (
      SELECT count(*)::integer
      FROM jsonb_array_elements(${payload}->'followUpTasks') AS follow_up(item)
      WHERE follow_up.item->>'followUpStatus' = 'open'
    )
    ELSE NULL
  END`;

  const exactIdentity = and(
    eq(agencyRecordsTable.stateCode, stateCode),
    eq(sql`upper(${payload}->'registryIdentity'->>'stateCode')`, stateCode),
    eq(sql`${payload}->'registryIdentity'->>'sourceName'`, sourceName),
    eq(sql`${payload}->'registryIdentity'->>'identifier'`, identifier),
  );
  const predicates = sourceName === "USFA NFDR"
    ? [or(exactIdentity, and(
      eq(agencyRecordsTable.stateCode, stateCode),
      sql`${payload}->'registryIdentity' IS NULL`,
      eq(sql`${payload}->>'fdid'`, identifier),
    ))!]
    : [exactIdentity];

  try {
    const matches = await db.select({
      name: sql<unknown>`${payload}->>'name'`,
      agencyType: sql<unknown>`${payload}->>'agencyType'`,
      providerCategory: sql<unknown>`${payload}->>'providerCategory'`,
      stateCode: agencyRecordsTable.stateCode,
      fdid: sql<unknown>`${payload}->>'fdid'`,
      registrySourceName: sql<unknown>`${payload}->'registryIdentity'->>'sourceName'`,
      registryIdentifier: sql<unknown>`${payload}->'registryIdentity'->>'identifier'`,
      registryStateCode: sql<unknown>`${payload}->'registryIdentity'->>'stateCode'`,
      registryName: sql<unknown>`${payload}->'registryIdentity'->>'name'`,
      registryDeactivatedAt: sql<unknown>`${payload}->'registryIdentity'->>'deactivatedAt'`,
      registryServiceLevel: sql<unknown>`${payload}->'registryIdentity'->>'serviceLevel'`,
      clinicalLevels: sql<unknown>`${payload}->'serviceClassification'->'clinical'`,
      transportModes: sql<unknown>`${payload}->'serviceClassification'->'transport'`,
      communityParamedicine: sql<unknown>`${payload}->'serviceClassification'->>'communityParamedicine'`,
      officialWebsite: sql<unknown>`${payload}->>'officialWebsite'`,
      address: sql<unknown>`${payload}->>'address'`,
      city: sql<unknown>`${payload}->>'city'`,
      county: sql<unknown>`${payload}->>'county'`,
      zipCode: sql<unknown>`${payload}->>'zipCode'`,
      evidence: evidenceProjection,
      stationsCount: sql<unknown>`${payload}->>'stationsCount'`,
      totalAmbulances: sql<unknown>`${payload}->>'totalAmbulances'`,
      totalFireEngines: sql<unknown>`${payload}->>'totalFireEngines'`,
      annualCallVolume: sql<unknown>`${payload}->>'annualCallVolume'`,
      annual911Transports: sql<unknown>`${payload}->>'annual911Transports'`,
      annualCardiacArrestCalls: sql<unknown>`${payload}->>'annualCardiacArrestCalls'`,
      bystanderCPRRate: sql<unknown>`${payload}->>'bystanderCPRRate'`,
      utsteinSurvivalRate: sql<unknown>`${payload}->>'utsteinSurvivalRate'`,
      medicareBilledAnnual: sql<unknown>`${payload}->'cmsData'->>'medicareBilledAnnual'`,
      medicareAllowedAnnual: sql<unknown>`${payload}->'cmsData'->>'medicareAllowedAnnual'`,
      medicaidBilledAnnual: sql<unknown>`${payload}->'cmsData'->>'medicaidBilledAnnual'`,
      medicareClaimsVolume: sql<unknown>`${payload}->'cmsData'->>'medicareClaimsVolume'`,
      cmsPufReportingPeriod: sql<unknown>`${payload}->'cmsData'->>'cmsPufReportingPeriod'`,
      cmsClaimPufYear: sql<unknown>`${payload}->'cmsData'->>'cmsClaimPufYear'`,
      nemsqaStemi12LeadAcquisitionPct: sql<unknown>`${payload}->'qualityMetrics'->>'nemsqaStemi12LeadAcquisitionPct'`,
      nemsqaChestCompressionFractionPct: sql<unknown>`${payload}->'qualityMetrics'->>'nemsqaChestCompressionFractionPct'`,
      nemsqaEtco2VentilationCompliancePct: sql<unknown>`${payload}->'qualityMetrics'->>'nemsqaEtco2VentilationCompliancePct'`,
      nemsqaPediatricRespiratorySupportPct: sql<unknown>`${payload}->'qualityMetrics'->>'nemsqaPediatricRespiratorySupportPct'`,
      nemsqaStrokeLkwDocumentedPct: sql<unknown>`${payload}->'qualityMetrics'->>'nemsqaStrokeLkwDocumentedPct'`,
      nemsqaPainManagementEffectivePct: sql<unknown>`${payload}->'qualityMetrics'->>'nemsqaPainManagementEffectivePct'`,
      defibBrand: sql<unknown>`${payload}->'installedFleet'->>'defibBrand'`,
      defibUnitsCount: sql<unknown>`${payload}->'installedFleet'->>'defibUnitsCount'`,
      defibAgeYears: sql<unknown>`${payload}->'installedFleet'->>'defibAgeYears'`,
      aedBrand: sql<unknown>`${payload}->'installedFleet'->>'aedBrand'`,
      aedUnitsCount: sql<unknown>`${payload}->'installedFleet'->>'aedUnitsCount'`,
      mechanicalCPR: sql<unknown>`${payload}->'installedFleet'->>'mechanicalCPR'`,
      cprUnitsCount: sql<unknown>`${payload}->'installedFleet'->>'cprUnitsCount'`,
      transportVentilator: sql<unknown>`${payload}->'installedFleet'->>'transportVentilator'`,
      ventUnitsCount: sql<unknown>`${payload}->'installedFleet'->>'ventUnitsCount'`,
      epcrCadSoftware: sql<unknown>`${payload}->'installedFleet'->>'epcrCadSoftware'`,
      dispatchCadVendor: sql<unknown>`${payload}->'installedFleet'->>'dispatchCadVendor'`,
      alsAmbulances: sql<unknown>`${payload}->'apparatusFleet'->>'alsAmbulances'`,
      blsAmbulances: sql<unknown>`${payload}->'apparatusFleet'->>'blsAmbulances'`,
      fireEngines: sql<unknown>`${payload}->'apparatusFleet'->>'fireEngines'`,
      ladderTrucks: sql<unknown>`${payload}->'apparatusFleet'->>'ladderTrucks'`,
      totalActiveUnits: sql<unknown>`${payload}->'apparatusFleet'->>'totalActiveUnits'`,
      avgVehicleAgeYears: sql<unknown>`${payload}->'apparatusFleet'->>'avgVehicleAgeYears'`,
      replacementCycleYears: sql<unknown>`${payload}->'apparatusFleet'->>'replacementCycleYears'`,
      grantHistory: safeGrantHistory,
      afgAwarded: sql<unknown>`${payload}->'grantStatus'->>'afgAwarded'`,
      afgAwardAmount: sql<unknown>`${payload}->'grantStatus'->>'afgAwardAmount'`,
      afgFiscalYear: sql<unknown>`${payload}->'grantStatus'->>'afgFiscalYear'`,
      openFollowUpCount,
      latitude: sql<unknown>`${payload}->>'latitude'`,
      longitude: sql<unknown>`${payload}->>'longitude'`,
    }).from(agencyRecordsTable).where(and(...predicates)).limit(2);

    if (matches.length > 1) {
      return res.json(GetPublicRetainedProviderFactsResponse.parse(publicRetainedProviderFactsUnavailable("ambiguous")));
    }
    const candidate = matches[0];
    if (!candidate || !isAgencyOperator({
      name: candidate.name,
      agencyType: candidate.agencyType,
      registryIdentity: {
        sourceName: candidate.registrySourceName,
        identifier: candidate.registryIdentifier,
        stateCode: candidate.registryStateCode,
        name: candidate.registryName,
        deactivatedAt: candidate.registryDeactivatedAt,
        serviceLevel: candidate.registryServiceLevel,
      },
    })) {
      return res.json(GetPublicRetainedProviderFactsResponse.parse(publicRetainedProviderFactsUnavailable("not_found")));
    }

    const sourceRow = {
      ...candidate,
      cmsData: {
        medicareBilledAnnual: candidate.medicareBilledAnnual,
        medicareAllowedAnnual: candidate.medicareAllowedAnnual,
        medicaidBilledAnnual: candidate.medicaidBilledAnnual,
        medicareClaimsVolume: candidate.medicareClaimsVolume,
        cmsPufReportingPeriod: candidate.cmsPufReportingPeriod,
        cmsClaimPufYear: candidate.cmsClaimPufYear,
      },
      qualityMetrics: {
        nemsqaStemi12LeadAcquisitionPct: candidate.nemsqaStemi12LeadAcquisitionPct,
        nemsqaChestCompressionFractionPct: candidate.nemsqaChestCompressionFractionPct,
        nemsqaEtco2VentilationCompliancePct: candidate.nemsqaEtco2VentilationCompliancePct,
        nemsqaPediatricRespiratorySupportPct: candidate.nemsqaPediatricRespiratorySupportPct,
        nemsqaStrokeLkwDocumentedPct: candidate.nemsqaStrokeLkwDocumentedPct,
        nemsqaPainManagementEffectivePct: candidate.nemsqaPainManagementEffectivePct,
      },
      installedFleet: {
        defibBrand: candidate.defibBrand,
        defibUnitsCount: candidate.defibUnitsCount,
        defibAgeYears: candidate.defibAgeYears,
        aedBrand: candidate.aedBrand,
        aedUnitsCount: candidate.aedUnitsCount,
        mechanicalCPR: candidate.mechanicalCPR,
        cprUnitsCount: candidate.cprUnitsCount,
        transportVentilator: candidate.transportVentilator,
        ventUnitsCount: candidate.ventUnitsCount,
        epcrCadSoftware: candidate.epcrCadSoftware,
        dispatchCadVendor: candidate.dispatchCadVendor,
      },
      apparatusFleet: {
        alsAmbulances: candidate.alsAmbulances,
        blsAmbulances: candidate.blsAmbulances,
        fireEngines: candidate.fireEngines,
        ladderTrucks: candidate.ladderTrucks,
        totalActiveUnits: candidate.totalActiveUnits,
        avgVehicleAgeYears: candidate.avgVehicleAgeYears,
        replacementCycleYears: candidate.replacementCycleYears,
      },
    } as unknown as PublicRetainedProviderSourceRow;
    return res.json(GetPublicRetainedProviderFactsResponse.parse(projectPublicRetainedProviderFacts(sourceRow)));
  } catch (error) {
    logFailure(req, error, "public-provider-facts");
    return requestError(res, 503, "retained_facts_unavailable", "Retained provider facts are temporarily unavailable.");
  }
});

function isQuarantined(record: Record<string, unknown>): boolean {
  const id = typeof record.id === "string" ? record.id : "";
  const source = typeof record.verificationSource === "string" ? record.verificationSource : "";
  return !isAgencyOperator(record) || /^(?:zoll-agency-|zoll-lead-|territory-[a-z]{2}-(?:ems|fire)-|(?:ems|fire)-[a-z]{2}-\d{5}(?:-|$))/i.test(id) ||
    record.dataProvenanceTier === "generated_prospect" ||
    /geographic prospect generator|generated geography-based prospect|Imported public-facing directory candidate|Imported account candidate/i.test(source);
}

router.get("/agencies", async (req, res) => {
  // The static directory is public. Its anonymous saved-record overlay is always empty,
  // even when older clients have an active session but cannot safely cache private records.
  if (!canReadAgencyWorkspaceFields(req) || req.headers["x-atlas-workspace"] !== req.user?.id) {
    res.set("X-Atlas-Directory", "restricted");
    return res.json({ records: [], nextCursor: null });
  }
  const query = ListAgencyRecordsQueryParams.safeParse(req.query);
  if (!query.success) return requestError(res, 400, "invalid_query", "The agency directory query is invalid.");
  const stateCode = query.data.stateCode?.trim().toUpperCase();
  const after = query.data.after;
  const requestedLimit = query.data.limit ?? MAX_PAGE_SIZE;
  if (stateCode && !statePattern.test(stateCode)) {
    return requestError(res, 400, "invalid_query", "The agency directory query is invalid.");
  }

  try {
    const predicates = [];
    if (stateCode) predicates.push(eq(agencyRecordsTable.stateCode, stateCode));
    if (after) predicates.push(gt(agencyRecordsTable.id, after));
    const rows = await db
      .select()
      .from(agencyRecordsTable)
      .where(predicates.length ? and(...predicates) : undefined)
      .orderBy(asc(agencyRecordsTable.id))
      .limit(requestedLimit + 1);
    const hasMore = rows.length > requestedLimit;
    const page = rows.slice(0, requestedLimit);
    return res.json({
      records: page.filter(row => isAgencyOperator(row.payload)).map((row) => responseRecord(row.id, row.revision, row.payload)),
      nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null,
    });
  } catch (error) {
    logFailure(req, error, "list");
    return requestError(res, 503, "database_unavailable", "Agency records are temporarily unavailable.");
  }
});

router.get("/agencies/:agencyId", async (req, res) => {
  if (!canReadAgencyWorkspaceFields(req) || req.headers["x-atlas-workspace"] !== req.user?.id) return requestError(res, 404, "not_found", "Agency record not found.");
  const agencyId = routeAgencyId(req);
  try {
    const [row] = await db
      .select()
      .from(agencyRecordsTable)
      .where(eq(agencyRecordsTable.id, agencyId))
      .limit(1);
    if (!row || !isAgencyOperator(row.payload)) return requestError(res, 404, "not_found", "Agency record not found.");
    return res.json(responseRecord(row.id, row.revision, row.payload));
  } catch (error) {
    logFailure(req, error, "read");
    return requestError(res, 503, "database_unavailable", "Agency records are temporarily unavailable.");
  }
});

router.put("/agencies/:agencyId", requireAgencyWorkspace, async (req, res) => {
  const agencyId = routeAgencyId(req);
  try {
    validateTmProfileRequestShape((req.body as Record<string, unknown> | undefined)?.agency);
  } catch (error) {
    if (error instanceof TmProfileValidationError) return requestError(res, 422, "invalid_tm_profile", error.message);
    throw error;
  }
  const body = UpdateAgencyRecordBody.safeParse(req.body);
  if (!agencyId || !body.success || !hasAgencyId(body.data.agency) || body.data.agency.id !== agencyId) {
    return requestError(res, 400, "invalid_record", "The agency update is invalid.");
  }

  if (isQuarantined(body.data.agency)) return requestError(res, 422, "quarantined_provider", "Only EMS services and fire departments with a supported identity can be saved.");

  try {
    const result = await db.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(agencyRecordsTable)
        .where(eq(agencyRecordsTable.id, agencyId))
        .limit(1)
        .for("update");
      const revision = current?.revision ?? 0;
      if (revision !== body.data.expectedRevision) return { conflict: true as const, revision };

      const nextRevision = revision + 1;
      const now = new Date().toISOString();
      const reconciled = reconcileAddressReviews(current?.payload, body.data.agency, req.user!.id, now);
      const withTmHistory = mergeTmProfileHistory(current?.payload, reconciled, req.user!.id, now, nextRevision);
      const payload: Record<string, unknown> = { ...preserveCoordinateDecisions(current?.payload, withTmHistory), _revision: nextRevision, _updatedAt: now };
      const stateValue = payload.stateCode;
      const stateCode = typeof stateValue === "string" && statePattern.test(stateValue.toUpperCase())
        ? stateValue.toUpperCase()
        : null;
      await tx
        .insert(agencyRecordsTable)
        .values({ id: agencyId, stateCode, payload, revision: nextRevision })
        .onConflictDoUpdate({
          target: agencyRecordsTable.id,
          set: { stateCode, payload, revision: nextRevision, updatedAt: new Date() },
        });
      return { conflict: false as const, revision: nextRevision, payload };
    });
    if (result.conflict) {
      return res.status(409).json({
        error: { code: "revision_conflict", message: "This agency changed on another device. Refresh before replacing the full record." },
        currentRevision: result.revision,
      });
    }
    return res.json(responseRecord(agencyId, result.revision, result.payload));
  } catch (error) {
    if (error instanceof AddressReviewError) return requestError(res, 422, "invalid_address_review", error.message);
    if (error instanceof TmProfileValidationError) return requestError(res, 422, "invalid_tm_profile", error.message);
    logFailure(req, error, "update");
    return requestError(res, 503, "database_unavailable", "The agency record could not be saved.");
  }
});

router.post("/agencies/:agencyId/mutations", requireAgencyWorkspace, async (req, res) => {
  const agencyId = routeAgencyId(req);
  try {
    validateTmProfileRequestShape((req.body as Record<string, unknown> | undefined)?.agency);
  } catch (error) {
    if (error instanceof TmProfileValidationError) return requestError(res, 422, "invalid_tm_profile", error.message);
    throw error;
  }
  const body = CommitAgencyMutationBody.safeParse(req.body);
  if (!agencyId || !body.success || !hasAgencyId(body.data.agency) || body.data.agency.id !== agencyId) {
    return requestError(res, 400, "invalid_mutation", "The queued agency change is invalid.");
  }

  if (!body.data.mutationId.trim()) return requestError(res, 400, "invalid_mutation", "A mutation ID is required.");
  if (isQuarantined(body.data.agency)) return requestError(res, 422, "quarantined_provider", "Only EMS services and fire departments with a supported identity can be saved.");

  try {
    const result = await db.transaction(async (tx) => {
      // Serialize identical receipt IDs even when two requests target different agencies.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${body.data.mutationId}, 1))`);
      const [receipt] = await tx
        .select()
        .from(agencyMutationReceiptsTable)
        .where(eq(agencyMutationReceiptsTable.mutationId, body.data.mutationId))
        .limit(1);
      if (receipt && receipt.agencyId !== agencyId) {
        return { conflict: true as const, revision: receipt.revision };
      }

      // The mutation-ID lock serializes receipt replay; the agency lock serializes edits to one profile.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${agencyId}, 0))`);
      const [current] = await tx
        .select()
        .from(agencyRecordsTable)
        .where(eq(agencyRecordsTable.id, agencyId))
        .limit(1)
        .for("update");
      if (receipt) {
        // Never acknowledge a missing or regressed canonical record.
        if (!current || current.revision < receipt.revision) throw new Error("Agency receipt has no consistent canonical record");
        return { conflict: false as const, revision: receipt.revision, recordRevision: current.revision, payload: current.payload };
      }
      const revision = current?.revision ?? 0;
      if (revision !== body.data.expectedRevision) return { conflict: true as const, revision };

      const nextRevision = revision + 1;
      const now = new Date().toISOString();
      const reconciled = reconcileAddressReviews(current?.payload, body.data.agency, req.user!.id, now);
      const withTmHistory = mergeTmProfileHistory(current?.payload, reconciled, req.user!.id, now, nextRevision);
      const payload: Record<string, unknown> = { ...preserveCoordinateDecisions(current?.payload, withTmHistory), _revision: nextRevision, _updatedAt: now };
      const stateValue = payload.stateCode;
      const stateCode = typeof stateValue === "string" && statePattern.test(stateValue.toUpperCase())
        ? stateValue.toUpperCase()
        : null;
      await tx
        .insert(agencyRecordsTable)
        .values({ id: agencyId, stateCode, payload, revision: nextRevision })
        .onConflictDoUpdate({
          target: agencyRecordsTable.id,
          set: { stateCode, payload, revision: nextRevision, updatedAt: new Date() },
        });
      await tx.insert(agencyMutationReceiptsTable).values({
        mutationId: body.data.mutationId,
        agencyId,
        revision: nextRevision,
      });
      return { conflict: false as const, revision: nextRevision, recordRevision: nextRevision, payload };
    });
    if (result.conflict) {
      return res.status(409).json({
        error: { code: "revision_conflict", message: "This agency changed after the queued edit. Your local edit remains available for review." },
        currentRevision: result.revision,
      });
    }
    // Top-level revision is the immutable mutation receipt; embedded revision labels the current record.
    return res.json({ ...responseRecord(agencyId, result.recordRevision, result.payload), revision: result.revision });
  } catch (error) {
    if (error instanceof AddressReviewError) return requestError(res, 422, "invalid_address_review", error.message);
    if (error instanceof TmProfileValidationError) return requestError(res, 422, "invalid_tm_profile", error.message);
    logFailure(req, error, "mutation");
    return requestError(res, 503, "database_unavailable", "The queued agency change could not be confirmed.");
  }
});

router.put("/agencies/:agencyId/workspace-profile", requireAgencyWorkspace, async (req, res) => {
  const agencyId = routeAgencyId(req);
  const rawBody = req.body as Record<string, unknown> | undefined;
  try {
    validateTmProfileRequestShape({
      workspaceProfile: rawBody?.profile,
      _tmProfileEvents: rawBody?.actions,
    });
  } catch (error) {
    if (error instanceof TmProfileValidationError) return requestError(res, 422, "invalid_tm_profile", error.message);
    throw error;
  }
  const body = UpdateAgencyWorkspaceProfileBody.safeParse(req.body);
  if (!agencyId || !body.success || new Set(body.data.actions.map((action) => action.field)).size !== body.data.actions.length) {
    return requestError(res, 400, "invalid_tm_profile", "The workspace profile update is invalid.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${agencyId}, 0))`);
      const [current] = await tx
        .select()
        .from(agencyRecordsTable)
        .where(eq(agencyRecordsTable.id, agencyId))
        .limit(1)
        .for("update");
      if (!current || isQuarantined(current.payload)) return { notFound: true as const };
      if (!matchesTmProfileRevision(current.revision, body.data.expectedRevision)) {
        return { conflict: true as const, revision: current.revision };
      }

      const nextRevision = current.revision + 1;
      const now = new Date().toISOString();
      const privatePatch = mergeTmProfileHistory(
        current.payload,
        { workspaceProfile: body.data.profile, _tmProfileEvents: body.data.actions },
        req.user!.id,
        now,
        nextRevision,
      );
      const payload: Record<string, unknown> = {
        ...current.payload,
        ...privatePatch,
        _revision: nextRevision,
        _updatedAt: now,
      };
      await tx
        .update(agencyRecordsTable)
        .set({ payload, revision: nextRevision, updatedAt: new Date() })
        .where(eq(agencyRecordsTable.id, agencyId));
      return { notFound: false as const, conflict: false as const, revision: nextRevision, payload };
    });
    if (result.notFound) return requestError(res, 404, "not_found", "Saved agency record not found.");
    if (result.conflict) {
      return res.status(409).json({
        error: { code: "revision_conflict", message: "This agency changed on another device. Refresh before replacing the profile." },
        currentRevision: result.revision,
      });
    }
    return res.json(responseRecord(agencyId, result.revision, result.payload));
  } catch (error) {
    if (error instanceof TmProfileValidationError) return requestError(res, 422, "invalid_tm_profile", error.message);
    logFailure(req, error, "workspace-profile-update");
    return requestError(res, 503, "database_unavailable", "The workspace profile could not be saved.");
  }
});

router.post("/agencies/batch-create", requireAgencyWorkspace, async (req, res) => {
  const body = CreateAgencyRecordsBody.safeParse(req.body);
  if (!body.success) return requestError(res, 400, "invalid_batch", "The agency batch is invalid.");
  if (body.data.records.length > MAX_BATCH_SIZE || body.data.records.some((record) => !hasAgencyId(record))) {
    return requestError(res, 400, "invalid_batch", "Every agency in the batch needs an ID.");
  }
  const records = body.data.records.filter(hasAgencyId);
  if (records.some(isQuarantined)) return requestError(res, 422, "quarantined_provider", "Only EMS services and fire departments with a supported identity can be saved.");
  if (new Set(records.map((record) => record.id)).size !== records.length) {
    return requestError(res, 400, "duplicate_ids", "The agency batch contains duplicate IDs.");
  }

  try {
    if (!records.length) return res.json({ createdIds: [] });
    const updatedAt = new Date().toISOString();
    // Insert in stable key order to reduce contention on overlapping batches.
    // One statement is atomic; conflicts never replace an existing agency.
    const values = [...records].sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0).map(agency => {
      const stateCode = typeof agency.stateCode === "string" && statePattern.test(agency.stateCode.toUpperCase())
        ? agency.stateCode.toUpperCase()
        : null;
      return { id: agency.id, stateCode, payload: { ...preserveCoordinateDecisions(undefined, reconcileAddressReviews(undefined, agency, req.user!.id, updatedAt)), _revision: 1, _updatedAt: updatedAt }, revision: 1 };
    });
    const inserted = await db.transaction(async tx => {
      // Serialize imports, then check identities across all saved rows, including
      // records hidden from the anonymous directory. No history is overwritten.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('atlas:agency-import', 0))`);
      const existing = await tx.select({
        id: agencyRecordsTable.id,
        stateCode: agencyRecordsTable.stateCode,
        name: sql<unknown>`${agencyRecordsTable.payload}->'name'`,
        city: sql<unknown>`${agencyRecordsTable.payload}->'city'`,
        registryIdentity: sql<unknown>`${agencyRecordsTable.payload}->'registryIdentity'`,
        sourceRecordAssociations: sql<unknown>`${agencyRecordsTable.payload}->'sourceRecordAssociations'`,
        fdid: sql<unknown>`${agencyRecordsTable.payload}->'fdid'`,
        npiNumber: sql<unknown>`${agencyRecordsTable.payload}->'npiNumber'`,
      }).from(agencyRecordsTable).limit(100001);
      if (existing.length > 100000) throw new AgencyImportIdentityError('The directory exceeds the bounded import review. An indexed review is required.');
      assertAgencyImportIdentities(records, existing);
      return tx.insert(agencyRecordsTable).values(values)
        .onConflictDoNothing().returning({ id: agencyRecordsTable.id });
    });
    const insertedIds = new Set(inserted.map(row => row.id));
    const createdIds = records.filter(record => insertedIds.has(record.id)).map(record => record.id);
    return res.json({ createdIds });
  } catch (error) {
    if (error instanceof AddressReviewError) return requestError(res, 422, "invalid_address_review", error.message);
    if (error instanceof AgencyImportIdentityError) return requestError(res, 409, "identity_review_required", error.message);
    logFailure(req, error, "batch-create");
    return requestError(res, 503, "database_unavailable", "The agency batch could not be saved.");
  }
});

// Private, revision-checked decision journal. No public map coordinates are changed.
router.post("/agencies/:agencyId/coordinate-decisions", requireAgencyWorkspace, async (req,res)=>{
 const agencyId=routeAgencyId(req),{expectedRevision,...decision}=req.body??{};
 if(!agencyId||!Number.isSafeInteger(expectedRevision)||expectedRevision<1)return requestError(res,400,"invalid_coordinate_decision","Current agency revision required.");
 try{
  const result=await db.transaction(async tx=>{
   await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${agencyId}, 0))`);
   const [current]=await tx.select().from(agencyRecordsTable).where(eq(agencyRecordsTable.id,agencyId)).limit(1);
   if(!current||isQuarantined(current.payload))return {status:404 as const};
   const now=new Date().toISOString();
   // Replay is safe even if a later revision exists; never overwrite it.
   if(current.revision!==expectedRevision){
    const history=current.payload._coordinateEvidenceDecisions;
    if(!Array.isArray(history)||!history.some(x=>x&&typeof x==='object'&&x.id===decision.id))return {status:409 as const};
   }
   const applied=coordinateDecision(current.payload,decision,req.user!.id,now);
   if(applied.replay)return {status:200 as const,revision:current.revision,entry:applied.entry};
   if(current.revision!==expectedRevision)return {status:409 as const};
   const revision=current.revision+1;
   await tx.update(agencyRecordsTable).set({payload:{...applied.payload,_revision:revision,_updatedAt:now},revision,updatedAt:new Date()}).where(eq(agencyRecordsTable.id,agencyId));
   return {status:200 as const,revision,entry:applied.entry};
  });
  if(result.status===404)return requestError(res,404,"not_found","Current provider account unavailable.");
  if(result.status===409)return requestError(res,409,"revision_conflict","Refresh the current account before deciding.");
  return res.json({revision:result.revision,entry:result.entry});
 }catch(error){
  if(error instanceof CoordinateDecisionError)return requestError(res,422,"coordinate_decision_blocked",error.message);
  logFailure(req,error,"coordinate-decision");return requestError(res,503,"database_unavailable","Coordinate decision could not be recorded.");
 }
});
// A fresh private read is required on every map opening. Do not write or expose public pins.
router.get("/agencies/:agencyId/coordinate-map", requireAgencyWorkspace, async(req,res)=>{
 const agencyId=routeAgencyId(req);
 try{
  const [row]=await db.select().from(agencyRecordsTable).where(eq(agencyRecordsTable.id,agencyId)).limit(1);
  if(!row||isQuarantined(row.payload))return requestError(res,404,"not_found","Provider account unavailable.");
  const point=currentCoordinatePreview(row.payload,new Date().toISOString());
  if(!point)return requestError(res,422,"coordinate_preview_blocked","No current accepted coordinate evidence. Review or rollback may have changed the record.");
  if(req.query.open==="1"){
   if(req.query.decisionId!==point.decisionId||req.query.sourceKey!==point.sourceKey)return requestError(res,409,"coordinate_preview_changed","The accepted evidence changed. Return to the profile and refresh.");
   const url=new URL("https://www.google.com/maps/search/");
   url.searchParams.set("api","1");url.searchParams.set("query",point.latitude+","+point.longitude);
   res.set("Referrer-Policy","no-referrer");res.redirect(302,url.toString());return;
  }
  res.json({agencyId,revision:row.revision,...point});
 }catch(error){
  if(error instanceof CoordinateDecisionError)return requestError(res,422,"coordinate_preview_blocked",error.message);
  logFailure(req,error,"coordinate-map");return requestError(res,503,"database_unavailable","Current coordinate preview unavailable.");
 }
});
export default router;
