# Research Notes: Public Provider Evidence

**Status:** complete
**Depth:** Standard

## Plan
- **Question:** Which public records safely support AED, clinical, purchasing and grant details for individual EMS/fire providers?
- **Scope:** Public national/state sources and local examples; no imports, application edits, private records or production writes.
- **Audience:** Product owner and implementation team.
- **Deliverable:** Cited inventory, field/match/coverage matrix and ranked integration recommendations.

## Focus Areas
| # | Area | Status | Sources |
|---|---|---|---|
|1|AED registries and inventories|collected|see inventory|
|2|Clinical outcomes and operations|collected|see inventory|
|3|Purchasing and suppliers|collected|see inventory|
|4|Grants and awards|collected|see inventory|
|5|Identity crosswalks and existing coverage|collected|see inventory|

## Coverage Checklist
- [x] National and state routes across all four categories
- [x] Provider-specific local examples
- [x] Owners, URLs, fields and identifiers
- [x] Geography, periods and update cadence
- [x] Public access and restrictions
- [x] Exact matches separated from candidates and aggregates
- [x] Existing app coverage versus new integration opportunities
- [x] Gaps and ranked recommendations

## Findings Log
- AED locations ≠ agency ownership. DC/NYC expose public location datasets; Maryland/Hillsborough registration does not establish public inventory access. [@provider-aed-1] [@provider-aed-2] [@provider-aed-3]
- Public NEMSIS lacks named agency identifiers; Florida agency reports are restricted; King County outcomes remain system-level. [@nemsis-public-release] [@florida-emstars-privacy] [@provider-clinical-10]
- Coral Springs–Parkland FY2025 publishes monthly cardiac arrest counts/ROSC percentages: provider-specific but not discharge survival. [@provider-clinical-34]
- Chicago contract 243444 identifies a supplier; Brevard adopted file 7981 establishes a Fire Rescue purchase approval, not delivery. [@provider-procurement-14] [@provider-procurement-35]
- OpenFEMA vendorName means award recipient, not equipment supplier; dataset changelog indicates yearly releases, not weekly. [@provider-grants-37] [@provider-grants-38]
- FL and VA award PDFs identify grantees, amounts and project descriptions; no national EMS identifier crosswalk. [@provider-grants-24] [@provider-grants-26]
- NERIS department↔station links use native IDs; FDID must remain state-scoped. [@provider-identity-28] [@usfa-nfdr]

## Conflicts & Open Questions
- Earlier source map contains historical connection statements; current code is the baseline for connection status.
- A public AED location is not proof of provider ownership; an award is not a completed purchase.

## Gaps
- Nationwide completeness: moved to Limitations; sample national/state/local inventory, not 50-state field audit.
- USAspending UEI endpoint contract: two targeted attempts did not establish behavior; moved to Limitations, no ready adapter recommended.
- Brevard dead clerk PDF: filled by official adopted Legistar file 7981.
- Named-agency clinical example: filled by official Coral Springs–Parkland FY2025 PDF.
- FEMA field/cadence gap: filled by public metadata API and changelog.
- Freshness sweep: NERIS August 2026 Incident Basics announcement added; no unsupported claim about all latest releases.
- Single-record findings (local award, contract, outcome table) rely on their primary records; not independently corroborated transactions.
- NYC catalog date conflicts between search and fetched page; no collection-as-of inference.

## Final verification
- 38 inventory entries; 27 sources cited in report.
- Required metadata, source keys, saved-evidence files and unresolved citation-marker checks passed.
- git diff --check passed.
- App builds not rerun: research-only changes; no application or production data modified.
- Prior notes and source evidence preserved.


## Follow-up: Brevard and Chicago procurement lifecycle audit

**Status:** complete
**Depth:** Quick

### Plan
- **Question:** Do public records prove actual delivery, invoicing, or payment for Brevard adopted file 7981 or Chicago contract 243444?
- **Scope:** Exact existing transactions and department IDs only; official public sources; no private records, production reads, or database changes.
- **Audience:** Product owner and implementation team.
- **Deliverable:** Cited evidence report and profile updates only for facts confirmed by dated primary records.

### Focus Areas
| # | Area | Status | Sources |
|---|---|---|---|
| 1 | Brevard order, receipt and payment | limited; approval confirmed, execution record not found | 2 |
| 2 | Chicago contract amendments, invoices and payment | contract and payment records confirmed; delivery detail unavailable | 6 |
| 3 | Exact source matching and status safeguards | completed; amounts matched to the exact provider and contract | 8 |

### Coverage Checklist
- [x] Confirm the approval and contract terms from the exact source records.
- [x] Find official order, amendment, receipt, invoice or payment evidence tied to each transaction; Chicago payments found, no Brevard payment/receipt record found in accessible sources.
- [x] Verify agency/department identity and source date for every new fact.
- [x] Keep approval, award, ceiling, order, delivery and paid amounts distinct.
- [x] Identify what remains unknown and avoid inferring equipment inventory or last supplier.

### Findings Log
### Brevard County Fire Rescue
- Adopted file 7981 was approved and passed on 2025-05-20 for six Stryker Power-LOAD systems and six stretchers, authorized at $397,667.78. Expected receipt/installation was conditional on order placement; this is not proof of an order, delivery, invoice, payment, or supplier. [@provider-procurement-35] [@brevard-7981-meeting-action]
- No public purchase order, receiving report, invoice, or payment tied to file 7981 was verified. The county finance page returned access denied, so absence of a record here is not evidence that no purchase occurred.

### Chicago Fire Department
- Contract 243444 / specification 1235914 names ZOLL Medical Corp and Chicago Fire Department. The current published amount remains “up to” $10 million, a requirements-contract ceiling, not spend or a guaranteed order. [@provider-procurement-14] [@provider-procurement-19]
- The exact contract payment page and filtered City Open Data query identify ZOLL, Chicago Fire Department, and contract 243444. The 44 returned rows comprise one 2024 summary, 30 dated 2025 payments, and 13 dated 2026 payments through 2026-10-15. [@chicago-243444-payment-details] [@chicago-243444-payment-rows]
- The rows sum to $8,666,476.35 for the 2024 summary, $315,912.56 in 2025, and $416,809.49 in 2026 through 2026-10-15; total observed payments are $9,399,198.40. The 43 individually listed checks show “Cashed: Yes.” Dataset metadata says amounts older than two years are summarized and the dataset updates daily. [@chicago-243444-payment-details] [@chicago-243444-payment-rows] [@chicago-payments-dataset-method]
- Neither the contract nor payment records identify device line items, delivered counts, a receiving date, or present inventory. The payment total is not a certified remaining balance and does not establish that ZOLL was the last supplier for every installed device. [@provider-procurement-14] [@chicago-243444-payment-details] [@chicago-243444-payment-rows]

### Data update
- Chicago's existing 2024 payment observation remains. The former standalone $3,570 voucher row is now included within the 2026 yearly rollup, so the profile shows nonoverlapping 2024, 2025, and 2026 periods rather than double-counting that voucher.
- Brevard stays approval-only until an order, receipt, invoice, or paid record can be tied to file 7981.

### Conflicts & Open Questions
- The web search/fetch callbacks returned HTTP 402; public official pages and the City of Chicago Open Data API were retrieved directly instead.
- The 2024 Chicago amount is a summarized contract total; payment detail is not available at that granularity.
- No itemized order, invoice, receipt, or equipment quantity was found for Chicago contract 243444.

### Gaps
- Brevard's public finance page returned HTTP 403. A finance/records confirmation or a public purchase-order/receiving record is still needed to establish its transaction lifecycle.
- Chicago contract-line and receiving documents are still needed to tie the contract-level payments to specific equipment or quantities.
