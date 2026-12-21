// Synthetic inputs from scripts/data/verify_commercial_scenarios.py. No network or persistent storage.
import fs from "node:fs";
import { calculateScore } from "../artifacts/ems-territory-intelligence/src/utils/pulseIqScoring";
import {
  replacementCapitalScenario,
  claimsRecoveryScenario,
} from "../artifacts/ems-territory-intelligence/src/services/financialScenarioCalculations";
import { summarizeQualifiedCommercialValues } from "../artifacts/ems-territory-intelligence/src/services/workingPipeline";
import { createIntelligenceFact } from "../artifacts/ems-territory-intelligence/src/services/documentedIntelligence";
import { buildOpportunityPriorities } from "../artifacts/ems-territory-intelligence/src/services/opportunityPrioritization";
const [inputs, pipelines] = JSON.parse(fs.readFileSync(0, "utf8"));
const date = "2026-12-20",
  now = Date.parse(date + "T12:00:00Z");
const doc = {
  sourceKind: "link",
  reviewed: true,
  sourceName: "Fixture",
  sourceRecordId: "1",
  sourceUrl: "https://example.org/grant",
};
const outputs = inputs.map(
  (
    [
      age,
      brand,
      calls,
      g,
      s,
      p,
      w,
      amount,
      pct,
      price,
      credit,
      units,
      requested,
    ],
    i,
  ) => {
    const [
      fleetAgeWeight,
      cardiacVolumeWeight,
      grantAwardWeight,
      softwareWhitespaceWeight,
    ] = w;
    const a = {
      id: String(i),
      annualCardiacArrestCalls: calls,
      installedFleet: {
        defibAgeYears: age,
        defibBrand: brand,
        billingSoftware: p,
        epcrCadSoftware: "Other",
      },
      factEvidence: { federalGrant: doc },
      grantStatus: { afgAwarded: g, saferGrantActive: s },
    };
    const r = replacementCapitalScenario(units, requested, +price, +credit);
    return [
      calculateScore(a, {
        fleetAgeWeight,
        cardiacVolumeWeight,
        grantAwardWeight,
        softwareWhitespaceWeight,
        cmsDenialWeight: 0,
      }),
      claimsRecoveryScenario(+amount, +pct),
      ...[r.gross, r.credit, r.net].map((n) => Math.round(n * 100)),
    ];
  },
);
const ledgers = pipelines.map((rows) => {
  const x = summarizeQualifiedCommercialValues(
    rows.map(([stage, currency, amount]) => ({
      stage,
      commercialValue: { amount, currency, asOf: date, reference: "Fixture" },
    })),
    now,
  );
  return [
    x.active,
    x.reported,
    ...x.totals.map((y) => y.reported),
    ...x.totals.map((y) => y.cents),
  ];
});
const deadlines = [];
const a = {
  id: "registry-FDID-FL-12345",
  name: "Fixture agency",
  stateCode: "FL",
  registryIdentity: {
    sourceName: "USFA NFDR",
    identifier: "12345",
    stateCode: "FL",
    name: "Fixture agency",
    sourceUrl: "https://apps.usfa.fema.gov/registry/search",
    retrievedAt: "2026-11-20",
  },
};
for (let d = -5; d <= 370; d++)
  for (const kind of ["procurement-open", "contract-expiration"]) {
    const t = new Date(now + 86400000 * d).toISOString().slice(0, 10),
      bid = kind === "procurement-open";
    const f = createIntelligenceFact(
      a,
      {
        kind,
        value: bid ? "Monitor solicitation" : t,
        documentDate: "2026-12-01",
        sourceName: "Fixture City",
        sourceRecordId: "record-1",
        sourceUrl: "https://example.gov/record-1",
        dueDate: bid ? t : undefined,
      },
      "fact1",
      now,
    );
    deadlines.push([
      d,
      bid,
      buildOpportunityPriorities(
        [{ ...a, sourceFacts: [f] }],
        "all",
        "all",
        now,
      ).ranked[0]?.band || null,
    ]);
  }
process.stdout.write(JSON.stringify([outputs, ledgers, deadlines]));
