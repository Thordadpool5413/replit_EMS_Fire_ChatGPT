import assert from "node:assert/strict";
import test from "node:test";
import { loadPublicSavedAgencyDirectory } from "./publicSavedAgencyDirectory";

test("public saved-agency reads omit credentials in the production test runtime and accept the page envelope", async () => {
  const originalFetch = globalThis.fetch;
  let captured: { input: RequestInfo | URL; init?: RequestInit } | undefined;
  globalThis.fetch = async (input, init) => {
    captured = { input, init };
    return new Response(JSON.stringify({
      records: [{
        registryIdentifier: "USFA NFDR:FL:12345",
        name: "Synthetic Fire Department",
        discipline: "Fire",
        serviceClassification: null,
        website: "https://agency.example/",
        address: null,
        city: "Example",
        state: "FL",
        county: "Example",
        zip: "12345",
      }],
      nextOffset: 40,
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const page = await loadPublicSavedAgencyDirectory({ q: "synthetic", stateCode: "FL", offset: 0, limit: 40 });
    assert.equal(page.records.length, 1);
    assert.equal(page.nextOffset, 40);
    assert.match(String(captured?.input), /^\/api\/public-agencies\?/);
    assert.equal(captured?.init?.credentials, "omit");
    assert.equal(captured?.init?.cache, "no-store");
    assert.equal(captured?.init?.method, "GET");
    const headers = new Headers(captured?.init?.headers);
    assert.equal(headers.has("x-atlas-workspace"), false);
    assert.equal(headers.has("authorization"), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("invalid paging envelopes fail closed", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    records: [],
    nextOffset: -1,
  }), { status: 200, headers: { "content-type": "application/json" } });
  try {
    await assert.rejects(
      loadPublicSavedAgencyDirectory({ offset: 0 }),
      /response is invalid/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
