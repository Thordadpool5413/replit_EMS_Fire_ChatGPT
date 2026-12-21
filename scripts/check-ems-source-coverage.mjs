import assert from "node:assert/strict";
import {
  EMS_JURISDICTION_SOURCE_COVERAGE,
  EMS_JURISDICTION_SOURCE_URLS,
  rosterConnection,
} from "../artifacts/ems-territory-intelligence/src/data/stateEmsSourceCoverage.ts";

const expectedStateAndDistrictCodes = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
  "DC",
].sort();
const expectedTerritoryCodes = ["AS", "GU", "MP", "PR", "VI"].sort();
const actualCodes = EMS_JURISDICTION_SOURCE_COVERAGE.map((entry) => entry.code);

assert.equal(actualCodes.length, 56, "Expected 50 states, DC, and five territories");
assert.equal(new Set(actualCodes).size, actualCodes.length, "Jurisdiction codes must be unique");
assert.deepEqual(
  EMS_JURISDICTION_SOURCE_COVERAGE
    .filter((entry) => entry.level !== "territory")
    .map((entry) => entry.code)
    .sort(),
  expectedStateAndDistrictCodes,
  "Every state and DC must have an EMS source route",
);
assert.deepEqual(
  EMS_JURISDICTION_SOURCE_COVERAGE
    .filter((entry) => entry.level === "territory")
    .map((entry) => entry.code)
    .sort(),
  expectedTerritoryCodes,
  "Territories must be represented separately",
);

for (const entry of EMS_JURISDICTION_SOURCE_COVERAGE) {
  assert.ok(entry.name && entry.sourceName, `${entry.code} needs a label`);
  assert.ok(entry.sourceUrl.startsWith("https://"), `${entry.code} needs an HTTPS source`);
  assert.ok(entry.directoryUrl.startsWith("https://"), `${entry.code} needs an HTTPS discovery route`);
  assert.ok(entry.sourceScope && entry.matchKeys.length > 0, `${entry.code} needs scope and match keys`);
  assert.ok(entry.periodAndFreshness && entry.appConnection && entry.limitations, `${entry.code} needs provenance limits`);
}

const florida = EMS_JURISDICTION_SOURCE_COVERAGE.find((entry) => entry.code === "FL");
assert.equal(florida?.coverageStatus, "official-agency-roster");
assert.equal(florida?.appConnection.includes("347 license listings"), true);
assert.equal(
  EMS_JURISDICTION_SOURCE_COVERAGE.filter((entry) => entry.coverageStatus === "official-license-reference").length,
  3,
  "Do not claim that unreviewed state licensing sources are mapped",
);
assert.equal(EMS_JURISDICTION_SOURCE_URLS.floridaMqaLicenseSearch, florida?.sourceUrl);

assert.equal(EMS_JURISDICTION_SOURCE_COVERAGE.find(entry=>entry.code==="VA")?.coverageStatus,"official-license-reference");
assert.deepEqual(EMS_JURISDICTION_SOURCE_COVERAGE.filter(entry=>entry.coverageStatus==="official-license-reference").map(entry=>entry.code).sort(),["PA","TX","VA"]);
assert.deepEqual(EMS_JURISDICTION_SOURCE_COVERAGE.filter(entry=>entry.coverageStatus==="official-agency-roster").map(entry=>entry.code),["FL","MA","OH"]);
assert.match(EMS_JURISDICTION_SOURCE_COVERAGE.find(entry=>entry.code==="MA")?.appConnection ?? "", /305 current Massachusetts-address license listings are included in the statewide directory; 295 use Census ZIP-area or unique locality placement and 9 more use unique U\.S\. Census street-address matches/);
assert.match(EMS_JURISDICTION_SOURCE_COVERAGE.find(entry=>entry.code==="MA")?.appConnection ?? "", /AMB-3289 \(Lahey Hospital Ambulance\) stays statewide because the geocoder did not uniquely match its reported street address/);
assert.match(EMS_JURISDICTION_SOURCE_COVERAGE.find(entry=>entry.code==="TX")?.appConnection ?? "", /765 named entries/);
assert.equal(EMS_JURISDICTION_SOURCE_COVERAGE.find(entry=>entry.code==="NY")?.supplementalSources?.[0]?.appConnection.includes("39 named regional listings"), true);
const connection = (code) => rosterConnection(EMS_JURISDICTION_SOURCE_COVERAGE.find((entry) => entry.code === code));
assert.deepEqual(["FL", "MA", "OH"].map((code) => connection(code).kind), ["connected", "connected", "connected"]);
assert.equal(connection("TX").kind, "partial");
assert.match(connection("TX").detail, /765 named entries/);
assert.deepEqual(["PA", "VA"].map((code) => connection(code).kind), ["manual", "manual"]);
for (const code of ["NY", "MO", "GA", "DC", "PR"]) assert.equal(connection(code).kind, "not-connected", code);
assert.match(connection("OH").detail, /not a license number/);
assert.match(connection("OH").detail, /city is not a county/);
for (const entry of EMS_JURISDICTION_SOURCE_COVERAGE) {
  const label = rosterConnection(entry);
  assert.equal(/\bunlicensed\b/i.test(label.label + " " + label.detail), false, entry.code);
  assert.match(label.detail, /not a county/);
}
for (const code of ["KY","MT","ME","CT","ND","VT","IN"]) assert.equal(connection(code).label,"Retained roster");
for (const code of ["WA","OR"]) assert.equal(connection(code).label,"Rates only");
console.log("EMS source coverage checks passed for 56 jurisdictions including retained rosters and separate rate schedules.");
