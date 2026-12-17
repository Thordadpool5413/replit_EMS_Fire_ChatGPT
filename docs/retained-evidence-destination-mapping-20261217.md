# Retained evidence destination mapping — 2026-12-17

Scope amendment from the owner: use retained backend data, APIs, evidence, knowledge and business logic. Do not conduct new factual research or independently certify source-reported provider facts; territory managers will validate them. Preserve source scopes, candidate relationships, and existing technical integrity gates.

Baseline: main 9c7fee1c4a9a9c76be059f2f0ab8e91712d44a1c. This increment changes consumers only; it does not add acquisitions, change canonical identities or modify evidence values.

| Existing path | Corrected destinations |
| --- | --- |
| coverage-{state}.json | State and county clinical/evidence coverage use the local edition independently of the national clinical detail request. |
| clinical-linkage-{state}.json evidenceCategories plus canonical directory rows | All 39 existing category destinations can be selected in nationwide TPS public search and the national, state and county evidence panels. Every matching route opens the existing provider evidence section. Geographic drill-down is independent of coverage summary availability. |
| Existing county association or alternate documented place | County evidence filtering uses exactly those existing associations rather than the conflicting county candidates. Disputed candidates remain accessible through the unfiltered directory; no relationship is deleted. |
| Shared provider source context | Overview/account preparation now consumes the existing service classification and existing commercial authority, lifecycle and party selections. |
| Shared provider source context original observations | The existing additional observations view now includes all provider-associated categories, not just funding, equipment and purchasing. Account preparation, TPS and coaching reuse it, with original typed values, source scope, provenance, category and text filters, and pagination. Explicitly unresolved candidates and source-edition metadata retain their dedicated destinations. |

No new geographic or factual relationship is asserted. No production data or deployment is changed. Source gap counts and retained reconciliation denominators remain unchanged by this consumer-only increment. This is not a certification of all field paths or a reduction of the held ledger. Runtime/build test results must be recorded from the exact candidate revision; local continuity and diff checks passed, but the local offline dependency install was blocked by missing package metadata. Normal repository CI remains required before integration.
