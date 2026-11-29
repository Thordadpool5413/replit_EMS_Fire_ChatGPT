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

**Status:** researching
**Depth:** Quick

### Plan
- **Question:** Do public records prove actual delivery, invoicing, or payment for Brevard adopted file 7981 or Chicago contract 243444?
- **Scope:** Exact existing transactions and department IDs only; official public sources; no private records, production reads, or database changes.
- **Audience:** Product owner and implementation team.
- **Deliverable:** Cited evidence report and profile updates only for facts confirmed by dated primary records.

### Focus Areas
| # | Area | Status | Sources |
|---|---|---|---|
| 1 | Brevard order, receipt and payment | pending | -- |
| 2 | Chicago contract amendments, invoices and payment | pending | -- |
| 3 | Exact source matching and status safeguards | pending | -- |

### Coverage Checklist
- [ ] Confirm the approval and contract terms from the exact source records.
- [ ] Find official order, amendment, receipt, invoice or payment evidence tied to each transaction.
- [ ] Verify agency/dept identity and source date for every new fact.
- [ ] Keep approval, award, ceiling, order, delivery and paid amounts distinct.
- [ ] Identify what remains unknown and avoid inferring equipment inventory or last supplier.

### Findings Log
Pending source collection.

### Conflicts & Open Questions
- The initial search callback returned an access/billing error; continue through public government records and official data APIs.

### Gaps
- None assessed yet.
