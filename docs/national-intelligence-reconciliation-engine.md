# National Intelligence Reconciliation Engine

## Release scope
This is an incremental, existing-data-only integration of the public provider catalog. It reuses current source-native identities and the existing reviewed matchers. It does not create a second provider database, perform speculative fuzzy joins, acquire new data, publish private workspace rows or deploy Replit.

## Execution
Every normal catalog build runs build/nationalReconciliation.ts through build/assembleProviders.ts. The engine receives source record dispositions, canonical provider routes and their existing county associations, emits one ledger per adapter and one national plus 51 state/DC indexes, and refuses duplicate ledger identities, unknown provider routes or invalid status assignments. The source records retain their native ID (or source shard and occurrence index when native IDs repeat). Observations grouped by NPI or provider fact category are counted separately from the source identity. Record counts across different grains must not be summed as unique providers.

The 19 adapters cover canonical identities and geography, rendered brief fact groups, retained physician CMS and organization billing identities, NPPES secondary practice records, four funding families, archived contacts, historical station records, official enrollment and Missouri credential rows, Washington rate and contractor records, and NERIS and NFIRS department-level source summaries. NERIS uses pinned native IDs and validates compressed and decoded checksums. Source records with a known identity but missing incident presentation are held for review, rather than counted as rendered. Existing source-specific ledgers remain authoritative for their detailed observations and reason codes.

## Presentation
The National Intelligence Reconciliation Engine panel is accessible from the shared geographic intelligence component and public and saved provider evidence sections. It includes scoped status counts, source-grain labels, searchable ledger records, exact verified provider links, separate unverified candidates, county associations and source JSON access. County rollups are nonadditive, and national-only unresolved identities are not copied to counties.

## Acceptance
The existing Profile presentation workflow runs the new unit tests and independent Python validator against actual built artifacts. The validator checks all 19 adapter counts, unique source record identities, verified route membership, each state/county rollup and every individual provider index. Catalog reuse requires the new assets. Tests do not certify the live production database, a complete eligible nationwide provider universe, private records or public sources not yet adapted.

## Next integration boundaries
The current national ambulance cohort file holds per-state disposition totals and exact released links, not every held source NPI row. Reconstruct the retained row-level cohort from pinned original source files before adding that ledger. Also adapt held medical roster rows, remaining raw source editions, station-level equipment/transaction field lineage and authorized private workspace sources. Source acquisition inventories and source metadata are not evidence that a row has been acquired or integrated. Restricted or unacquired data must remain explicitly outside the retained-data denominator. Do not present 100% national intelligence completeness based on this release.
