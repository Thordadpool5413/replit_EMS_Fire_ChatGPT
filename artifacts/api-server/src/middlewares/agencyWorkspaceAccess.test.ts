import assert from "node:assert/strict";
import test from "node:test";
import { canReadAgencyWorkspaceFields, requireAgencyWorkspace } from "./agencyWorkspaceAccess";

function runAccessCheck(options: {
  method: string;
  userId?: string;
  headers?: Record<string, string>;
}) {
  const result: { status?: number; body?: unknown; next: boolean } = { next: false };
  const req = {
    method: options.method,
    headers: {
      origin: options.headers?.origin,
      host: options.headers?.host,
      "sec-fetch-site": options.headers?.["sec-fetch-site"],
    },
    user: options.userId ? { id: options.userId } : undefined,
    isAuthenticated: () => Boolean(options.userId),
    get: (name: string) => options.headers?.[name.toLowerCase()],
  };
  const res = {
    set: () => res,
    status: (status: number) => {
      result.status = status;
      return res;
    },
    json: (body: unknown) => {
      result.body = body;
      return res;
    },
  };

  requireAgencyWorkspace(
    req as never,
    res as never,
    () => { result.next = true; },
  );
  return result;
}

test("agency writes still require sign-in and editor membership", () => {
  const previous = {
    editors: process.env.ATLAS_AGENCY_EDITOR_IDS,
    viewers: process.env.ATLAS_AGENCY_VIEWER_IDS,
    origin: process.env.ATLAS_PUBLIC_ORIGIN,
  };
  process.env.ATLAS_AGENCY_EDITOR_IDS = "agency-editor";
  process.env.ATLAS_AGENCY_VIEWER_IDS = "agency-viewer";
  try {
    assert.equal(runAccessCheck({ method: "PUT" }).status, 401);
    assert.equal(runAccessCheck({ method: "PUT", userId: "agency-viewer" }).status, 403);
    assert.equal(runAccessCheck({ method: "PUT", userId: "agency-editor" }).next, true);
    assert.equal(runAccessCheck({
      method: "PUT",
      userId: "agency-editor",
      headers: { origin: "https://other.example", "sec-fetch-site": "cross-site" },
    }).status, 403);
  } finally {
    if (previous.editors === undefined) delete process.env.ATLAS_AGENCY_EDITOR_IDS;
    else process.env.ATLAS_AGENCY_EDITOR_IDS = previous.editors;
    if (previous.viewers === undefined) delete process.env.ATLAS_AGENCY_VIEWER_IDS;
    else process.env.ATLAS_AGENCY_VIEWER_IDS = previous.viewers;
    if (previous.origin === undefined) delete process.env.ATLAS_PUBLIC_ORIGIN;
    else process.env.ATLAS_PUBLIC_ORIGIN = previous.origin;
  }
});

test("private profile fields require a same-origin authorized reader", () => {
  const previous = {
    viewers: process.env.ATLAS_AGENCY_VIEWER_IDS,
    origin: process.env.ATLAS_PUBLIC_ORIGIN,
  };
  process.env.ATLAS_AGENCY_VIEWER_IDS = "agency-viewer";
  process.env.ATLAS_PUBLIC_ORIGIN = "https://app.example";
  try {
    const sameOrigin = {
      origin: "https://app.example",
      "sec-fetch-site": "same-origin",
      host: "app.example",
    };
    assert.equal(canReadAgencyWorkspaceFields({
      isAuthenticated: () => true,
      user: { id: "agency-viewer" },
      headers: sameOrigin,
    } as never), true);
    assert.equal(canReadAgencyWorkspaceFields({
      isAuthenticated: () => true,
      user: { id: "agency-viewer" },
      headers: { origin: "https://other.example", "sec-fetch-site": "cross-site", host: "app.example" },
    } as never), false);
  } finally {
    if (previous.viewers === undefined) delete process.env.ATLAS_AGENCY_VIEWER_IDS;
    else process.env.ATLAS_AGENCY_VIEWER_IDS = previous.viewers;
    if (previous.origin === undefined) delete process.env.ATLAS_PUBLIC_ORIGIN;
    else process.env.ATLAS_PUBLIC_ORIGIN = previous.origin;
  }
});
