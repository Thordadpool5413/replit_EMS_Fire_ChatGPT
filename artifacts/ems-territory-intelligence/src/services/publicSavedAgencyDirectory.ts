import {
  listPublicSavedAgencyIdentities,
  type ListPublicSavedAgencyIdentitiesParams,
  type PublicSavedAgencyDirectoryPage,
} from "@workspace/api-client-react";
import { runtimePublicReadCredentialMode } from "./publicReadCredentialMode";

export type PublicSavedAgencyDirectoryQuery = Omit<ListPublicSavedAgencyIdentitiesParams, "offset"> & {
  offset: number;
};

export async function loadPublicSavedAgencyDirectory(
  query: PublicSavedAgencyDirectoryQuery,
  signal?: AbortSignal,
): Promise<PublicSavedAgencyDirectoryPage> {
  const page = await listPublicSavedAgencyIdentities(query, {
    credentials: runtimePublicReadCredentialMode(),
    cache: "no-store",
    signal,
  });
  if (!Array.isArray(page.records) ||
      !(page.nextOffset === null || Number.isSafeInteger(page.nextOffset) && page.nextOffset >= 0)) {
    throw new Error("The saved-provider directory response is invalid.");
  }
  return page;
}
