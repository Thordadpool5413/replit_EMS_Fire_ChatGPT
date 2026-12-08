# Local code baseline

Inspected 2026-11-29. No production database was queried.

The November 1 source map is historical, not a current connection-status authority. Current build/assembleProviders.ts loads source-specific registries, NERIS, state rosters, source-backed provider evidence and exact billing identity links. src/data/providerProfileEvidence.ts defines separate equipment, funding, operations, quality and billing evidence with source URLs/dates and distinct proposed/approved/documented/in-service statuses.

Existing dist snapshot (not a newly rebuilt or production count): FL 776 profiles, 8 device evidence, 5 AED, 5 supplier, 26 funding, 8 quality; Brevard 12009: 23 profiles, 3 device, 1 AED, 2 supplier, 4 funding, 1 quality. These are coverage indicators, not proof of complete inventories or unique operating agencies.

Existing source map lists NPPES, USFA/NERIS, OpenFEMA and selected state licensing routes; it explicitly excludes deriving equipment from grants or agency outcomes from geographic aggregates.
