import {
  getPublicRetainedProviderFacts,
  type GetPublicRetainedProviderFactsParams,
  type PublicRetainedProviderFacts,
} from "@workspace/api-client-react";
import { GetPublicRetainedProviderFactsResponse } from "@workspace/api-zod";
import { parseProviderProfileRef, type ProviderProfileRef } from "../navigation/providerProfileUrl";
import { runtimePublicReadCredentialMode } from "./publicReadCredentialMode";

export function publicRetainedFactsQuery(ref: ProviderProfileRef): GetPublicRetainedProviderFactsParams | undefined {
  if (ref.source === "neris") return { stateCode: ref.state, sourceName: "NERIS", identifier: ref.id };
  if (ref.source === "state-ems") return { stateCode: ref.state, sourceName: "State EMS", identifier: ref.id };
  if (ref.source === "registry") {
    const usfaPrefix = `usfa:${ref.state}:`;
    if(ref.id.startsWith(usfaPrefix+"location-")) return undefined;
    if (ref.id.startsWith(usfaPrefix)) {
      return { stateCode: ref.state, sourceName: "USFA NFDR", identifier: ref.id.slice(usfaPrefix.length) };
    }
    if (ref.id.startsWith("nppes:")) {
      return { stateCode: ref.state, sourceName: "NPPES", identifier: ref.id.slice("nppes:".length) };
    }
  }
  return undefined;
}

export function profileRefForPublicRegistryIdentifier(
  registryIdentifier: string | null,
  state: string | null,
): ProviderProfileRef | undefined {
  if (!registryIdentifier) return undefined;
  const parts = registryIdentifier.split(":");
  if (parts.length < 3) return undefined;
  const [family, encodedState, ...rest] = parts;
  const resolvedState = state?.toUpperCase() || encodedState;
  if (!resolvedState || resolvedState !== encodedState) return undefined;
  const identifier = rest.join(":");
  const source = family === "USFA NFDR" || family === "FDID" ? "registry"
    : family === "NPPES" ? "registry"
    : family === "NERIS" ? "neris"
    : family === "State EMS" ? "state-ems"
    : undefined;
  if (!source || !identifier) return undefined;
  const id = family === "USFA NFDR" || family === "FDID" ? `usfa:${resolvedState}:${identifier}`
    : family === "NPPES" ? `nppes:${identifier}`
    : identifier;
  return parseProviderProfileRef(`${resolvedState}/${source}/${id}`);
}

export async function loadPublicRetainedProviderFacts(
  query: GetPublicRetainedProviderFactsParams,
  signal?: AbortSignal,
): Promise<PublicRetainedProviderFacts> {
  const response = await getPublicRetainedProviderFacts(query, {
    credentials: runtimePublicReadCredentialMode(),
    cache: "no-store",
    signal,
  });
  const expectedKeys = [
    "status", "provider", "operations", "clinical", "billing", "grants",
    "equipment", "location", "openFollowUpCount",
  ].sort();
  if (!response || typeof response !== "object" ||
      JSON.stringify(Object.keys(response).sort()) !== JSON.stringify(expectedKeys)) {
    throw new Error("The retained provider facts response contains unsupported fields.");
  }
  const validated = GetPublicRetainedProviderFactsResponse.safeParse(response);
  if (!validated.success) throw new Error("The retained provider facts response is invalid.");
  return validated.data as PublicRetainedProviderFacts;
}
