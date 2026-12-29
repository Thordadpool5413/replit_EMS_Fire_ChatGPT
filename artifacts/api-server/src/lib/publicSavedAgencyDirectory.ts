const REGISTRY_FAMILIES = new Set(["USFA NFDR", "NERIS", "State EMS", "NPPES"]);
const CLINICAL = new Set(["EMR", "EMT", "BLS", "AEMT", "ALS", "ALS Advanced", "Paramedic", "Critical care"]);
const TRANSPORT = new Set(["Transport", "Nontransport", "Air transport"]);

export type PublicSavedAgencyIdentityRow = {
  registryIdentifier: string | null;
  name: string;
  discipline: string | null;
  serviceClassification: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  county: string | null;
  zip: string | null;
};

export type PublicSavedAgencySourceRow = {
  name: unknown;
  agencyType?: unknown;
  providerCategory?: unknown;
  stateCode?: unknown;
  fdid?: unknown;
  registrySourceName?: unknown;
  registryIdentifier?: unknown;
  registryStateCode?: unknown;
  clinicalLevels?: unknown;
  transportModes?: unknown;
  communityParamedicine?: unknown;
  officialWebsite?: unknown;
  address?: unknown;
  city?: unknown;
  county?: unknown;
  zipCode?: unknown;
};

function safeText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return normalized ? normalized.slice(0, max) : null;
}

function safeWebsite(value: unknown): string | null {
  const text = safeText(value, 1000);
  if (!text) return null;
  try {
    const url = new URL(text);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return null;
    url.search = "";
    url.hash = "";
    return url.toString().slice(0, 500);
  } catch {
    return null;
  }
}

function publicRegistryIdentifier(row: PublicSavedAgencySourceRow, state: string | null): string | null {
  const sourceName = safeText(row.registrySourceName, 40);
  const identifier = safeText(row.registryIdentifier, 120);
  const sourceState = safeText(row.registryStateCode, 2)?.toUpperCase();
  if (sourceName && REGISTRY_FAMILIES.has(sourceName) && identifier &&
      /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/.test(identifier) &&
      sourceState && sourceState === state) {
    return `${sourceName}:${sourceState}:${identifier}`;
  }
  const fdid = safeText(row.fdid, 80);
  return fdid && state && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/.test(fdid)
    ? `FDID:${state}:${fdid}`
    : null;
}

function publicDiscipline(row: PublicSavedAgencySourceRow): string | null {
  const agencyType = safeText(row.agencyType, 100)?.toLowerCase() ?? "";
  const category = safeText(row.providerCategory, 20)?.toUpperCase();
  const fire = category === "FIRE" || /\bfire\b/i.test(agencyType);
  const ems = category === "EMS" || /\b(?:ems|ambulance|paramedic)\b/i.test(agencyType);
  if (fire && ems) return "Fire and EMS";
  if (fire) return "Fire";
  if (ems) return "EMS";
  return null;
}

function publicServiceClassification(row: PublicSavedAgencySourceRow): string | null {
  const clinical = Array.isArray(row.clinicalLevels)
    ? [...new Set(row.clinicalLevels.filter((value): value is string => typeof value === "string" && CLINICAL.has(value)))]
    : [];
  const transport = Array.isArray(row.transportModes)
    ? [...new Set(row.transportModes.filter((value): value is string => typeof value === "string" && TRANSPORT.has(value)))]
    : [];
  const community = row.communityParamedicine === true;
  const parts = [
    clinical.length ? `Clinical: ${clinical.join(", ")}` : "",
    transport.length ? `Transport: ${transport.join(", ")}` : "",
    community ? "Community paramedicine" : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ").slice(0, 160) : null;
}

/** Return only the explicitly public business identity allowlist. */
export function projectPublicSavedAgencyIdentity(row: PublicSavedAgencySourceRow): PublicSavedAgencyIdentityRow | null {
  const name = safeText(row.name, 300);
  if (!name) return null;
  const state = safeText(row.stateCode, 2)?.toUpperCase() ?? null;
  return {
    registryIdentifier: publicRegistryIdentifier(row, state),
    name,
    discipline: publicDiscipline(row),
    serviceClassification: publicServiceClassification(row),
    website: safeWebsite(row.officialWebsite),
    address: safeText(row.address, 300),
    city: safeText(row.city, 160),
    state,
    county: safeText(row.county, 160),
    zip: safeText(row.zipCode, 16),
  };
}
