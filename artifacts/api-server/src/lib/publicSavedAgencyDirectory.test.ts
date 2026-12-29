import assert from "node:assert/strict";
import test from "node:test";
import { projectPublicSavedAgencyIdentity } from "./publicSavedAgencyDirectory";

test("public saved-account projection returns only the approved business identity fields", () => {
  const sourceRecord = {
    id: "private-internal-id",
    name: "  Example Fire & EMS  ",
    agencyType: "Municipal Fire / EMS",
    providerCategory: "FIRE",
    stateCode: "OH",
    fdid: "29121",
    registrySourceName: "USFA NFDR",
    registryIdentifier: "29121",
    registryStateCode: "OH",
    clinicalLevels: ["ALS", "Private note"],
    transportModes: ["Transport", "Unreviewed statement"],
    communityParamedicine: true,
    officialWebsite: "https://agency.example/path?staff=private#contact",
    address: "100 Station Road",
    city: "Bellbrook",
    county: "Greene",
    zipCode: "45305",
    fieldNotes: [{ notes: "private note" }],
    followUpTasks: [{ owner: "staff identity", notes: "private task" }],
    keyContacts: [{ name: "staff identity", email: "private@example.invalid" }],
    sourceFacts: [{ value: "private source text" }],
    sourceRecordAssociations: [{ sourceFields: { note: "private association" } }],
    _tmProfileEvents: [{ actorUid: "staff-id", note: "private review" }],
    workspaceProfile: { contacts: ["private contact"] },
    session: { accessToken: "never-return" },
    internalLog: "never-return",
  } as unknown as Parameters<typeof projectPublicSavedAgencyIdentity>[0];
  const projected = projectPublicSavedAgencyIdentity(sourceRecord);

  assert.deepEqual(projected, {
    registryIdentifier: "USFA NFDR:OH:29121",
    name: "Example Fire & EMS",
    discipline: "Fire and EMS",
    serviceClassification: "Clinical: ALS · Transport: Transport · Community paramedicine",
    website: "https://agency.example/path",
    address: "100 Station Road",
    city: "Bellbrook",
    state: "OH",
    county: "Greene",
    zip: "45305",
  });
  assert.deepEqual(Object.keys(projected ?? {}).sort(), [
    "address", "city", "county", "discipline", "name", "registryIdentifier",
    "serviceClassification", "state", "website", "zip",
  ]);
  assert.equal(JSON.stringify(projected).includes("private"), false);
});

test("unrecognized sources, classifications, and unsafe websites are omitted", () => {
  assert.deepEqual(projectPublicSavedAgencyIdentity({
    name: "Example EMS",
    agencyType: "Municipal 3rd Service EMS",
    stateCode: "FL",
    registrySourceName: "Internal reviewer notes",
    registryIdentifier: "hidden",
    registryStateCode: "FL",
    clinicalLevels: ["ALS", "Staff memo"],
    transportModes: ["Transport", "Internal detail"],
    officialWebsite: "https://user:password@agency.example/private?token=secret",
    address: " 1 Example St\nSuite 2 ",
    city: "Example",
    county: "Example",
    zipCode: "12345",
  }), {
    registryIdentifier: null,
    name: "Example EMS",
    discipline: "EMS",
    serviceClassification: "Clinical: ALS · Transport: Transport",
    website: null,
    address: "1 Example St Suite 2",
    city: "Example",
    state: "FL",
    county: "Example",
    zip: "12345",
  });
  assert.equal(projectPublicSavedAgencyIdentity({ name: "  " }), null);
});
