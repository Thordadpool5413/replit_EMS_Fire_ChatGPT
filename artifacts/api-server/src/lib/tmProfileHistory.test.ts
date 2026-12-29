import assert from "node:assert/strict";
import test from "node:test";
import { UpdateAgencyWorkspaceProfileBody } from "@workspace/api-zod";
import {
  mergeTmProfileHistory,
  matchesTmProfileRevision,
  TmProfileValidationError,
  validateTmProfile,
  validateTmProfileRequestShape,
} from "./tmProfileHistory";

const source = {
  sourceName: "Synthetic municipal report",
  sourceDate: "2026-01-15",
  sourceRecordId: "synthetic-aggregate-row",
};

function profile() {
  return {
    operator: { name: "Synthetic EMS", status: "active", effectiveFrom: "2025-01-01", source },
    agreements: [],
    staffing: [{ id: "staff-1", category: "EMS personnel", count: 12, periodStart: "2025-01-01", periodEnd: "2025-12-31", source }],
    leaders: [],
    grantRecipients: [],
    equipment: [{ id: "truck-1", model: "Synthetic unit", quantity: 1, ownership: "unknown", deployment: "unknown", replacementDateStatus: "unknown", source }],
    outcomes: [{ id: "outcome-1", measure: "Response compliance", cohort: "all-eligible-cases", periodStart: "2025-01-01", periodEnd: "2025-12-31", numerator: 7, denominator: 10, source }],
  };
}

const priorEvent = {
  id: "event-prior",
  field: "operator",
  action: "confirm",
  note: "Synthetic source row reviewed",
  sourceSnapshot: "{\"sourceName\":\"Synthetic municipal report\"}",
  valueSnapshot: "{\"name\":\"Synthetic EMS\"}",
  verifierId: "prior-authorized-editor",
  verifiedAt: "2026-01-16T12:00:00.000Z",
  revision: 4,
};

test("generated workspace-profile request schema accepts only typed profile actions", () => {
  const action = { id: "event-1", field: "staffing", action: "confirm", note: "Synthetic report checked" };
  assert.equal(UpdateAgencyWorkspaceProfileBody.safeParse({
    expectedRevision: 4,
    profile: profile(),
    actions: [action],
  }).success, true);
  assert.equal(UpdateAgencyWorkspaceProfileBody.safeParse({
    expectedRevision: 4,
    profile: { ...profile(), outcomes: [{ ...profile().outcomes[0], denominator: 0 }] },
    actions: [action],
  }).success, false);
});

test("accepts a complete source-backed profile with aggregate outcome counts", () => {
  assert.doesNotThrow(() => validateTmProfile(profile()));
});

test("rejects patient-like fields, impossible periods, and invalid counts", () => {
  const withPatientField = { ...profile(), patientRecords: [] };
  assert.throws(() => validateTmProfile(withPatientField), TmProfileValidationError);

  const invalidPeriod = profile();
  invalidPeriod.outcomes[0].periodEnd = "2024-12-31";
  assert.throws(() => validateTmProfile(invalidPeriod), TmProfileValidationError);

  const invalidCounts = profile();
  invalidCounts.outcomes[0].denominator = 0;
  assert.throws(() => validateTmProfile(invalidCounts), TmProfileValidationError);
  invalidCounts.outcomes[0].denominator = 6;
  assert.throws(() => validateTmProfile(invalidCounts), TmProfileValidationError);
});

test("allows aggregate cohort labels but rejects patient identifiers in text", () => {
  const aggregate = profile();
  aggregate.outcomes[0].cohort = "Adult patients served during the reporting period";
  assert.doesNotThrow(() => validateTmProfile(aggregate));

  const privateIdentifier = profile();
  privateIdentifier.outcomes[0].cohort = "Patient name and record number";
  assert.throws(() => validateTmProfile(privateIdentifier), TmProfileValidationError);
});

test("raw request validation rejects unknown nested clinical fields before schema stripping", () => {
  const raw = profile() as Record<string, unknown>;
  raw.outcomes = [{ ...(raw.outcomes as Record<string, unknown>[])[0], patientRows: [] }];
  assert.throws(() => validateTmProfileRequestShape({ workspaceProfile: raw }), TmProfileValidationError);
  assert.throws(
    () => validateTmProfileRequestShape({ _tmProfileEvents: [{ id: "event-1", field: "outcomes", action: "confirm", note: "Synthetic", patientName: "Synthetic" }] }),
    TmProfileValidationError,
  );
});

test("requires an explicit replacement date only when status is confirmed", () => {
  const invalid = profile();
  invalid.equipment[0].replacementDateStatus = "confirmed";
  assert.throws(() => validateTmProfile(invalid), TmProfileValidationError);

  (invalid.equipment[0] as typeof invalid.equipment[number] & { replacementDate?: string }).replacementDate = "2027-01-01";
  assert.doesNotThrow(() => validateTmProfile(invalid));
  (invalid.equipment[0] as typeof invalid.equipment[number] & { replacementDate?: string }).replacementDate = "2025-01-01";
  assert.doesNotThrow(() => validateTmProfile(invalid));
});

test("preserves prior history and server-stamps a new review event", () => {
  const original = { ...priorEvent };
  const current = { workspaceProfile: profile(), _tmProfileEvents: [priorEvent] };
  const incoming = {
    id: "synthetic-provider",
    workspaceProfile: profile(),
    _tmProfileEvents: [
      { ...priorEvent, note: "attempted client rewrite" },
      { id: "event-new", field: "staffing", action: "correct", note: "Synthetic staffing report reviewed" },
    ],
  };
  const saved = mergeTmProfileHistory(current, incoming, "synthetic-editor", "2026-02-01T12:30:00.000Z", 5);
  const history = saved._tmProfileEvents as Record<string, unknown>[];
  assert.deepEqual(history[0], original);
  assert.equal(history.length, 2);
  assert.equal(history[1].verifierId, "synthetic-editor");
  assert.equal(history[1].verifiedAt, "2026-02-01T12:30:00.000Z");
  assert.equal(history[1].revision, 5);
  assert.equal(typeof history[1].valueSnapshot, "string");
  assert.throws(
    () => mergeTmProfileHistory(current, incoming, "synthetic-editor", "2026-02-01T12:30:00.000Z", 4),
    TmProfileValidationError,
  );
});

test("a stale concurrent correction cannot overwrite the first accepted revision", () => {
  const initial = { workspaceProfile: profile(), _tmProfileEvents: [] };
  assert.equal(matchesTmProfileRevision(4, 4), true);
  const firstProfile = profile();
  firstProfile.staffing[0].count = 13;
  const firstAccepted = mergeTmProfileHistory(initial, {
    workspaceProfile: firstProfile,
    _tmProfileEvents: [{ id: "concurrent-first", field: "staffing", action: "correct", note: "Synthetic roster checked" }],
  }, "synthetic-editor-a", "2026-01-16T12:00:00.000Z", 5);

  const competingProfile = profile();
  competingProfile.staffing[0].count = 14;
  assert.equal(matchesTmProfileRevision(5, 4), false);
  assert.equal((firstAccepted.workspaceProfile as ReturnType<typeof profile>).staffing[0].count, 13);
  assert.equal((firstAccepted._tmProfileEvents as unknown[]).length, 1);
  assert.notEqual(competingProfile.staffing[0].count, (firstAccepted.workspaceProfile as ReturnType<typeof profile>).staffing[0].count);
});

test("preserves the saved profile when a normal agency update omits it", () => {
  const current = { workspaceProfile: profile(), _tmProfileEvents: [priorEvent] };
  const saved = mergeTmProfileHistory(current, { id: "synthetic-provider", name: "Updated label" }, "synthetic-editor", "2026-02-01T12:30:00.000Z", 5);
  assert.deepEqual(saved.workspaceProfile, current.workspaceProfile);
  assert.deepEqual(saved._tmProfileEvents, current._tmProfileEvents);
});

test("rejects external source URLs with credentials or query parameters", () => {
  const invalid = profile();
  (invalid.operator.source as typeof invalid.operator.source & { sourceUrl?: string }).sourceUrl = "https://example.invalid/report?token=not-real";
  assert.throws(() => validateTmProfile(invalid), TmProfileValidationError);
});
