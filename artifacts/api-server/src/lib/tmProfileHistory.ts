type Row = Record<string, unknown>;

export const TM_PROFILE_FIELDS = [
  "operator",
  "agreements",
  "staffing",
  "leaders",
  "grantRecipients",
  "equipment",
  "outcomes",
] as const;

type TmProfileField = (typeof TM_PROFILE_FIELDS)[number];
type ReviewAction = "confirm" | "correct" | "flag";

const fieldSet = new Set<string>(TM_PROFILE_FIELDS);
const actionSet = new Set<ReviewAction>(["confirm", "correct", "flag"]);
const profileKeys = new Set(TM_PROFILE_FIELDS);
const sourceKeys = new Set(["sourceName", "sourceDate", "sourcePeriod", "sourceRecordId", "sourceUrl"]);
const rowKeys: Record<TmProfileField, Set<string>> = {
  operator: new Set(["name", "status", "effectiveFrom", "effectiveTo", "source"]),
  agreements: new Set(["id", "name", "status", "effectiveFrom", "effectiveTo", "source"]),
  staffing: new Set(["id", "category", "count", "periodStart", "periodEnd", "source"]),
  leaders: new Set(["id", "role", "name", "businessEmail", "businessPhone", "appointmentDate", "effectiveFrom", "effectiveTo", "source"]),
  grantRecipients: new Set(["id", "sourceRecordId", "recipientName", "disposition", "note", "source"]),
  equipment: new Set(["id", "manufacturer", "model", "quantity", "ownership", "deployment", "replacementDateStatus", "replacementDate", "source"]),
  outcomes: new Set(["id", "measure", "cohort", "periodStart", "periodEnd", "numerator", "denominator", "source"]),
};
const historyKeys = new Set(["id", "field", "action", "note", "sourceSnapshot", "valueSnapshot", "verifierId", "verifiedAt", "revision"]);
const eventInputKeys = new Set(["id", "field", "action", "note"]);
const identityPattern = /^[A-Za-z0-9_-]{1,100}$/;
const piiPattern = /\b(?:patient\s+(?:name|identifier|id|record)|medical record|mrn|social security|ssn|date of birth|dob)\b|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|\b(?:\+?1[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)\d{3}[-.\s]?\d{4}\b/i;

export class TmProfileValidationError extends Error {
  constructor(message = "The workspace profile needs correction before it can be saved.") {
    super(message);
    this.name = "TmProfileValidationError";
  }
}

export function matchesTmProfileRevision(currentRevision: number, expectedRevision: number): boolean {
  return Number.isSafeInteger(currentRevision) && currentRevision === expectedRevision;
}

const isRow = (value: unknown): value is Row =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);
const hasOnlyKeys = (row: Row, allowed: Set<string>) =>
  Object.keys(row).every((key) => allowed.has(key));
const text = (value: unknown, max = 240) =>
  typeof value === "string" && value.trim().length > 0 && value.length <= max && !piiPattern.test(value);
const optionalText = (value: unknown, max = 240) =>
  value === undefined || value === null || value === "" || text(value, max);
const optionalContact = (value: unknown, max: number) =>
  value === undefined || value === null || value === "" ||
  typeof value === "string" && value.trim().length > 0 && value.length <= max;
const isDay = (value: unknown): value is string => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const optionalDay = (value: unknown) => value === undefined || value === null || value === "" || isDay(value);
const validRange = (start: unknown, end: unknown) =>
  start == null && end == null || isDay(start) && (end == null || isDay(end) && start <= end);
const count = (value: unknown, nullable = false) =>
  nullable && value === null || Number.isSafeInteger(value) && Number(value) >= 0;

function validSource(value: unknown): value is Row {
  if (!isRow(value) || !hasOnlyKeys(value, sourceKeys) ||
      !text(value.sourceName) || !isDay(value.sourceDate) ||
      !optionalText(value.sourcePeriod, 120) || !optionalText(value.sourceRecordId, 300)) return false;
  if (value.sourceUrl == null || value.sourceUrl === "") return true;
  if (typeof value.sourceUrl !== "string" || value.sourceUrl.length > 2000) return false;
  try {
    const url = new URL(value.sourceUrl);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password &&
      !url.search && !url.hash;
  } catch {
    return false;
  }
}

function validProfileRow(field: TmProfileField, value: unknown): boolean {
  if (field === "operator" && value === null) return true;
  if (!isRow(value) || !hasOnlyKeys(value, rowKeys[field]) || !validSource(value.source)) return false;
  if (field === "operator") {
    return text(value.name) && ["active", "inactive", "unknown"].includes(String(value.status)) &&
      validRange(value.effectiveFrom, value.effectiveTo) &&
      optionalDay(value.effectiveFrom) && optionalDay(value.effectiveTo);
  }
  if (field === "agreements") {
    return identityPattern.test(String(value.id)) && text(value.name) &&
      ["active", "expired", "pending", "unknown"].includes(String(value.status)) &&
      validRange(value.effectiveFrom, value.effectiveTo) &&
      optionalDay(value.effectiveFrom) && optionalDay(value.effectiveTo);
  }
  if (field === "staffing") {
    return identityPattern.test(String(value.id)) &&
      ["EMS personnel", "fire personnel", "other"].includes(String(value.category)) &&
      count(value.count) && isDay(value.periodStart) && isDay(value.periodEnd) &&
      String(value.periodStart) <= String(value.periodEnd);
  }
  if (field === "leaders") {
    return identityPattern.test(String(value.id)) &&
      ["medical-director", "operational-leader", "other"].includes(String(value.role)) &&
      text(value.name) && optionalContact(value.businessEmail, 254) && optionalContact(value.businessPhone, 80) &&
      (value.businessEmail == null || value.businessEmail === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value.businessEmail))) &&
      optionalDay(value.appointmentDate) && optionalDay(value.effectiveFrom) && optionalDay(value.effectiveTo) &&
      validRange(value.effectiveFrom, value.effectiveTo);
  }
  if (field === "grantRecipients") {
    return identityPattern.test(String(value.id)) && text(value.sourceRecordId, 300) &&
      text(value.recipientName) &&
      ["confirmed-recipient", "conflict", "not-provider", "pending"].includes(String(value.disposition)) &&
      typeof value.note === "string" && value.note.length <= 1200 && !piiPattern.test(value.note);
  }
  if (field === "equipment") {
    const replacementDateValid = value.replacementDateStatus === "unknown"
      ? value.replacementDate == null
      : value.replacementDateStatus === "confirmed" && isDay(value.replacementDate);
    return identityPattern.test(String(value.id)) && optionalText(value.manufacturer, 160) &&
      text(value.model, 200) && count(value.quantity, true) &&
      ["owned", "leased", "shared", "unknown"].includes(String(value.ownership)) &&
      ["in-service", "reserve", "planned", "retired", "unknown"].includes(String(value.deployment)) &&
      replacementDateValid;
  }
  return identityPattern.test(String(value.id)) && text(value.measure, 160) && text(value.cohort, 500) &&
    isDay(value.periodStart) && isDay(value.periodEnd) && String(value.periodStart) <= String(value.periodEnd) &&
    count(value.numerator) && count(value.denominator) && Number(value.denominator) > 0 &&
    Number(value.numerator) <= Number(value.denominator);
}

export function validateTmProfile(value: unknown): asserts value is Row {
  if (!isRow(value) || !hasOnlyKeys(value, profileKeys) ||
      TM_PROFILE_FIELDS.some((field) => !Object.hasOwn(value, field))) {
    throw new TmProfileValidationError("The saved profile contains unsupported fields.");
  }
  for (const field of TM_PROFILE_FIELDS) {
    const entry = value[field];
    if (field === "operator") {
      if (!validProfileRow(field, entry)) throw new TmProfileValidationError("Operator dates, status, or source are invalid.");
      continue;
    }
    if (!Array.isArray(entry) || entry.length > 500 || entry.some((row) => !validProfileRow(field, row))) {
      throw new TmProfileValidationError(`The ${field} entries need valid fields, dates, counts, and source attribution.`);
    }
  }
}

/** Inspect the raw request before Zod's generated object schemas can strip unknown nested keys. */
export function validateTmProfileRequestShape(value: unknown): void {
  if (!isRow(value)) return;
  if (Object.hasOwn(value, "workspaceProfile")) validateTmProfile(value.workspaceProfile);
  if (!Object.hasOwn(value, "_tmProfileEvents")) return;
  const history = value._tmProfileEvents;
  if (!Array.isArray(history) || history.length > 5000 ||
      history.some((event) => !isRow(event) ||
        !(hasOnlyKeys(event, eventInputKeys) || hasOnlyKeys(event, historyKeys)))) {
    throw new TmProfileValidationError("Review history input contains unsupported fields.");
  }
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((child) => child === undefined ? "null" : stableJson(child)).join(",")}]`;
  if (isRow(value)) {
    return `{${Object.keys(value).filter((key) => value[key] !== undefined).sort()
      .map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

function sourceForField(profile: Row, field: TmProfileField): unknown {
  const value = profile[field];
  if (field === "operator") return isRow(value) ? value.source : null;
  return Array.isArray(value) ? value.map((row) => isRow(row) ? row.source : null) : [];
}

function validateHistory(value: unknown): Row[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 5000) {
    throw new TmProfileValidationError("Saved review history is unavailable; editing is blocked to protect it.");
  }
  const seen = new Set<string>();
  const history = value.filter(isRow);
  if (history.length !== value.length || history.some((event) => {
    const id = event.id;
    if (typeof id !== "string" || !identityPattern.test(id) || seen.has(id) ||
        !hasOnlyKeys(event, historyKeys) || !fieldSet.has(String(event.field)) ||
        !actionSet.has(event.action as ReviewAction) || !text(event.note, 1200) ||
        typeof event.sourceSnapshot !== "string" || event.sourceSnapshot.length > 200000 ||
        typeof event.valueSnapshot !== "string" || event.valueSnapshot.length > 200000 ||
        typeof event.verifierId !== "string" || event.verifierId.length > 200 ||
        typeof event.verifiedAt !== "string" || !Number.isFinite(Date.parse(event.verifiedAt)) ||
        !Number.isSafeInteger(event.revision) || Number(event.revision) < 1) return true;
    seen.add(id);
    return false;
  })) {
    throw new TmProfileValidationError("Saved review history failed integrity checks; editing is blocked.");
  }
  return history;
}

export function mergeTmProfileHistory(
  currentPayload: Row | undefined,
  incomingPayload: Row,
  userId: string,
  verifiedAt: string,
  nextRevision: number,
): Row {
  const current = currentPayload ?? {};
  const next = { ...incomingPayload };
  if (!Object.hasOwn(incomingPayload, "workspaceProfile") && Object.hasOwn(current, "workspaceProfile")) {
    next.workspaceProfile = current.workspaceProfile;
  }
  const currentHistory = validateHistory(current._tmProfileEvents);
  if (currentHistory.some((event) => Number(event.revision) >= nextRevision)) {
    throw new TmProfileValidationError("Saved review history does not match the current record revision.");
  }
  const incomingHistory = Array.isArray(incomingPayload._tmProfileEvents) ? incomingPayload._tmProfileEvents : [];
  const existingIds = new Set(currentHistory.map((event) => String(event.id)));
  const incomingIds = new Set<string>();
  const additions: Row[] = [];
  for (const raw of incomingHistory) {
    if (!isRow(raw) || typeof raw.id !== "string" || !identityPattern.test(raw.id) ||
        !fieldSet.has(String(raw.field)) || !actionSet.has(raw.action as ReviewAction) ||
        !text(raw.note, 1200)) {
      throw new TmProfileValidationError("Review actions must include a category, action, and source or method note.");
    }
    if (incomingIds.has(raw.id)) throw new TmProfileValidationError("Review action identifiers must be unique.");
    incomingIds.add(raw.id);
    if (existingIds.has(raw.id)) continue;
    const field = raw.field as TmProfileField;
    const profile = next.workspaceProfile;
    validateTmProfile(profile);
    const snapshotValue = profile[field];
    if (raw.action !== "flag" &&
        (snapshotValue == null || Array.isArray(snapshotValue) && snapshotValue.length === 0)) {
      throw new TmProfileValidationError("Confirm or correct a saved value before reviewing it.");
    }
    const sourceSnapshot = stableJson(sourceForField(profile, field));
    const valueSnapshot = stableJson(snapshotValue);
    if (sourceSnapshot.length > 200000 || valueSnapshot.length > 200000) {
      throw new TmProfileValidationError("This profile section is too large to add to review history.");
    }
    additions.push({
      id: raw.id,
      field,
      action: raw.action,
      note: (raw.note as string).trim(),
      sourceSnapshot,
      valueSnapshot,
      verifierId: userId,
      verifiedAt,
      revision: nextRevision,
    });
  }
  if (next.workspaceProfile !== undefined) validateTmProfile(next.workspaceProfile);
  next._tmProfileEvents = [...currentHistory, ...additions];
  return next;
}
