# Phase 20 retained evidence review

[Field trace](retained-trace.csv) · [Catalog baseline](public-fields.csv) · [Provider register](provider-coverage.csv)

The 884 paths marked “Trace needed” in the baseline span 49 groups and 10,635,345 catalog occurrences. The original label covered selected adapters. All 884 have a projection and section mapping. Forty-two lead to source metadata in Sources or Evidence. Counts include repeated projections and edition totals. They do not represent independent provider facts.

Run `node scripts/trace-retained-fields.mjs` with Node 24 from the repository root. The test constructs one nested fixture per path, passes it through the projection, checks both section mappings and verifies the field lookup. It compares the trace with the saved catalog counts. These fixtures do not replay production values or establish scoring eligibility. The new lookup searches loaded field names and subjects, retains native row order and presents the source record alongside the selected value. The original register and its denominator are unchanged.

## Review of zero-count fields

The 91-field register covers 45,581 routes. The retained planner's added facts, provider register, public field catalog and source adapters yielded no qualified additions for these fields. Use the visit questions to request the missing records. A blank is not a negative finding.

| Field | Evidence boundary |
| --- | --- |
| organization.through | A headquarters, ownership relationship or license expiry supplies no operating agreement end date. |
| operations.crew | Department headcounts are not shift-level crew assignments. |
| operations.mutualAid | Service areas and cross-jurisdiction responses do not identify an active mutual aid agreement. |
| purchasing.effective | Project approval does not date the delegation of purchasing authority. |
| purchasing.through | Fiscal period ends and award deadlines cannot date a delegation's expiry. |
| medical.contact | Clinician identifiers, corroborating citations and general offices lack a verified director business channel. |
| medical.through | 97 routes have reported effective dates. No matching appointment end field was populated. |
| fleet.custodian | Asset owners and project contacts do not identify the current custodian. |
| fleet.station | 12 routes have allocation labels, zero station numbers. Apparatus and public sites cannot establish station assignment. |
| fleet.price | 29 routes have package amounts. No separable unit price was verified. |
| fleet.currency | A package or grant currency cannot establish the currency for an absent device price. |
| fleet.replacement | Project fiscal years and dated authorization events do not establish a scheduled replacement year. |
| fleet.replaceDate | Warranty, service and project dates cannot establish a scheduled replacement day. |

## Ohio appointment review

The retained Phase 19 Ohio worksheet and the Phase 18 visit planner agree on the two routes and county for all 17 cases. The Dec 2, 2026 OhioHealth roster has 21 listings. Sixteen EMS codes align numerically with a fire registry ID. Sterling Joint Ambulance District has a billing NPI counterpart instead. Neither link establishes the scope of the appointment.

[Paired records and role counts](../../artifacts/ems-territory-intelligence/src/services/accountResearch/ohioRosterPairs.json) drive both visit views. Marion Township 51-113 requires separate effective terms for two primary listings. Codes 25-117, 25-129 and 65-123 require primary and deputy roles to stay separate. For the other 13, verify the protocol signatory, dates and covered bases. No signed scope was established in the reviewed material. All 17 remain open. No names, scores, or facts were transferred between profiles.
