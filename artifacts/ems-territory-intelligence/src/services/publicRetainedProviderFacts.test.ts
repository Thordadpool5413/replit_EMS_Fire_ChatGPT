import assert from "node:assert/strict";
import test from "node:test";
import { parseProviderProfileRef } from "../navigation/providerProfileUrl";
import {
  loadPublicRetainedProviderFacts,
  profileRefForPublicRegistryIdentifier,
  publicRetainedFactsQuery,
} from "./publicRetainedProviderFacts";

test("direct public profile references map only to exact supported native key families", () => {
  const cases = [
    ["OH/registry/usfa:OH:29121", { stateCode: "OH", sourceName: "USFA NFDR", identifier: "29121" }],
    ["FL/registry/nppes:1234567893", { stateCode: "FL", sourceName: "NPPES", identifier: "1234567893" }],
    ["OH/neris/FD123", { stateCode: "OH", sourceName: "NERIS", identifier: "FD123" }],
    ["MA/state-ems/AMB-1234", { stateCode: "MA", sourceName: "State EMS", identifier: "AMB-1234" }],
  ] as const;
  for (const [value, expected] of cases) {
    const ref = parseProviderProfileRef(value);
    assert.ok(ref);
    assert.deepEqual(publicRetainedFactsQuery(ref), expected);
  }
  const regional = parseProviderProfileRef("TX/regional-ems/TX-DSHS:license:123456");
  assert.ok(regional);
  assert.equal(publicRetainedFactsQuery(regional), undefined);
});

test("public directory identity converts to a direct profile only with matching state", () => {
  assert.deepEqual(profileRefForPublicRegistryIdentifier("USFA NFDR:OH:29121", "OH"), {
    state: "OH", source: "registry", id: "usfa:OH:29121",
  });
  assert.equal(profileRefForPublicRegistryIdentifier("USFA NFDR:OH:29121", "FL"), undefined);
  assert.equal(profileRefForPublicRegistryIdentifier("NPPES:OH:1234567893", "OH")?.id, "nppes:1234567893");
  assert.equal(profileRefForPublicRegistryIdentifier("location-only:OH:123", "OH"), undefined);
});

test("public retained facts use a relative production read without cookies and accept only the safe response", async () => {
  const originalFetch = globalThis.fetch;
  let captured: { input: RequestInfo | URL; init?: RequestInit } | undefined;
  globalThis.fetch = async (input, init) => {
    captured = { input, init };
    return new Response(JSON.stringify({
      status: "not_found",
      provider: null,
      operations: [],
      clinical: [],
      billing: [],
      grants: [],
      equipment: [],
      location: null,
      openFollowUpCount: null,
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const response = await loadPublicRetainedProviderFacts({
      stateCode: "OH",
      sourceName: "USFA NFDR",
      identifier: "29121",
    });
    assert.equal(response.status, "not_found");
    assert.match(String(captured?.input), /^\/api\/public-agencies\/profile\?/);
    assert.equal(captured?.init?.credentials, "omit");
    assert.equal(captured?.init?.method, "GET");
    const headers = new Headers(captured?.init?.headers);
    assert.equal(headers.has("x-atlas-workspace"), false);
    assert.equal(headers.has("authorization"), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
