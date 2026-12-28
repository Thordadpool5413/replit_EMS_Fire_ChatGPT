import { projectRegistryLinks } from "../../../../shared/registryIdentity.mjs";

export function agencyIdentityTransportPayload(payload: Record<string, unknown>): Record<string, unknown> {
  const publicPayload = { ...payload };
  // Never trust a projection supplied in stored/client input: derive it afresh.
  delete publicPayload.publicRegistryLinks;
  const links = projectRegistryLinks(payload);
  if (links) publicPayload.publicRegistryLinks = links;
  return publicPayload;
}

export function publicAgencyProfilePayload(payload: Record<string, unknown>): Record<string, unknown> {
  const publicPayload = agencyIdentityTransportPayload(payload);
  for (const key of [
    "fieldNotes",
    "followUpTasks",
    "sourceRecordAssociations",
    "sourceFacts",
    "_factReviews",
    "workspaceProfile",
    "_tmProfileEvents",
    "_coordinateEvidenceDecisions",
    "_reviewOriginalValues",
    "_administrativeImport",
  ]) {
    delete publicPayload[key];
  }
  if (Array.isArray(publicPayload.keyContacts)) {
    publicPayload.keyContacts = publicPayload.keyContacts.map((contact) => {
      if (!contact || typeof contact !== "object" || Array.isArray(contact)) return contact;
      const publicContact = { ...(contact as Record<string, unknown>) };
      delete publicContact.notes;
      return publicContact;
    });
  }
  return publicPayload;
}
