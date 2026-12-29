import assert from "node:assert/strict";
import test from "node:test";
import {
  publicReadCredentialMode,
  runtimePublicReadCredentialMode,
} from "./publicReadCredentialMode";

test("development public reads use same-origin credentials only", () => {
  assert.equal(publicReadCredentialMode(true), "same-origin");
});

test("published public reads omit credentials", () => {
  assert.equal(publicReadCredentialMode(false), "omit");
  assert.equal(runtimePublicReadCredentialMode(), "omit");
});
