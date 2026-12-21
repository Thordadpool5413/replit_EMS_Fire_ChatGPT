# USAspending source-to-destination integration

## Objective and evidence rules

Extend the existing federal discovery service, retained FEMA worklist acquisition, national reconciliation engine and provider identity model. Do not create another database, provider directory, commercial scoring engine or disconnected frontend.

USAspending is a federal award/recipient source. Its award amount, obligations, outlays and program periods retain source-native meaning. Legal recipient address and primary place of performance are distinct from each other and from provider headquarters, service territory, station or apparatus. A federal contract recipient is a supplier, not necessarily the local end user. An award is not an open solicitation or an available purchasing balance.

Official API references: https://api.usaspending.gov/docs/endpoints and https://github.com/fedspendingtransparency/usaspending-api/blob/master/usaspending_api/api_contracts/contracts/v2/search/spending_by_award.md.

## Implemented candidate paths

| Input | Existing service | Existing frontend destination | Acceptance boundary |
| --- | --- | --- | --- |
| Federal assistance and contract discovery | federalDiscoveryContract and federalSpendingDiscovery, /api/discovery/federal | FederalSpendingDiscovery and WorkspaceHub | Bounded live research, no automatic provider assignment |
| Retained AFG award ID | same endpoint, exact quoted award filter, 97.044 | NationalReconciliationPanel, DepartmentAwardLedger, ProviderEquipmentFunding | User-initiated lookup; cross-state candidates and partial scope retained |
| Recipient UEI, DUNS, source recipient ID, award and funding subagency, program, NAICS/PSC, outlays and reported locations | shared normalized candidate details; public API lineage | federal discovery and provider grant history, competitive research projection | Null is not zero; original award link and retrieval time retained |
| National / state / county source geography | exact state and county FIPS request and verified response scope | ClinicalGeographyCoverage, existing FederalSpendingDiscovery | Separate recipient and performance scopes, source candidates only |
| Cross-source commercial research | shared ResearchCandidate projection | NationalCompetitiveResearch, ProviderCompetitiveProfile | Candidate only; no change to opportunity, market share or inventory calculations |

At this checkpoint PR 303 is merged, and PRs 304 and 305 are draft. Exact-head workflow and production testing are required. The initial exact award and detail presentation does not close any existing identity exceptions.

## Remaining implementation and acceptance

1. Execute the existing batch acquisition script against the current held record worklist. Verify actual API schemas, complete pagination, date coverage and freshness. Retain checked source responses, hashes, source record ID and federal identifiers; distinguish partial, unavailable and legitimate empty scope.
2. Add verified federal award observations to the existing national ledger and existing identity crosswalk, not a second registry. Deduplicate at native award/transaction/subaward grain. Preserve effective periods for legal recipients and operating providers, historical aliases and parent/beneficiary relationships. Exact award ID alone never verifies operational provider identity.
3. Independently map recipient-address and performance state/county relationships, with temporal source geography and verified county identities. Municipal links require independently sourced municipal identities; historical county codes and Connecticut planning regions are not interchangeable. Retain independently known scope when provider or county is held.
4. Extend the registered source-to-destination lineage and validators with actual retained observations and independent field/value receipts. Verify every applicable national, state, county, municipality and provider route. Separate source-reported geography from provider association; don't sum the same award across scopes.
5. Build national/state/county financial summaries only from complete reconciled, appropriately scoped award/transaction populations, not the bounded discovery pages. Keep award value, obligations, outlays, negative adjustments, revisions and subawards distinct. Track coverage and withheld records. Add equipment text references through the existing recovery service; do not promote them to inventory or station deployment.
6. Link corroborated provider-level funding/contract/asset evidence to the existing commercial eligibility and opportunity contracts. Procurement, grant purpose, acquisition, delivery, replacement authorizations, available funds, deadline, and named authority require their own documentary evidence. Preserve supplier versus buyer and direct versus indirect recipient.
7. Route verified evidence through the existing provider brief to equipment, procurement, competitive intelligence, replacement planning, TPS, Discovery, precall preparation, territory planning, coaching and pipeline. Unverified federal candidates can be used as research questions only; do not inflate market share, installed counts, pipeline, revenue estimates or readiness.
8. Extend tests for original source values, cross-state geography, partial scopes, stale source data, duplicate and conflicting native IDs, null versus zero, historical recipient changes and unsupported commercial promotion. Verify provider and geographic rendering and mobile behavior on the exact deployed revision. Verify Replit working tree, backups and production commit; never publish an unverified workspace.

## Delivery measurement

Track acquisition, identity, integration, rendering and operational use separately for every applicable source observation and destination. Report distinct source rows, distinct native awards, verified direct/indirect provider links, geographic scope, unresolved identities and verified browser receipts. No changes to the 103,799 held-record baseline are asserted by the frontend work alone.
