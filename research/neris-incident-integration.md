# Nationwide NERIS incident-summary integration

## Actual acquisition

On November 29, 2026, the importer queried the public [NERIS Incident Basics layer](https://hub.arcgis.com/datasets/241c7985c3b14da39ae67d2925a677e0_0/about) for department-level aggregates across all 50 states and Washington, DC. The source's reported data-modification timestamp was November 28, 2026, 21:21:19.070 UTC.

- 19,008 department/state summary groups acquired.
- 18,992 source-native department IDs matched the same state's pinned department catalog.
- 16 source IDs were absent from that catalog and remain unattached.
- 26,027,378 source report rows represented by the summaries.
- 292,344 compressed bytes acquired for the department summaries.

These are department-level source groups, not a count of independently verified operating providers. Canonical profile totals and county coverage must be measured from the combined build, not inferred from source-group totals.

The combined production build subsequently verified:

- 18,988 canonical public profile routes with at least one attached NERIS summary.
- 2,825 county equivalents containing at least one such profile, based on existing directory geography rather than incident locations.
- Profiles with rendered Operations facts increased from 18,715 to 24,837: **6,122 additional profiles** now have source-backed operational information.
- Florida has 334 profile routes with attached NERIS summaries; Brevard County has 14.
- Brevard County Fire Rescue's NERIS department ID `FD12009171` has 24,347 public report rows in this release. Melbourne Fire Department has 12,291 and Palm Bay Fire Rescue has 15,501. These retain their individual source date ranges and must not be called annual call totals.

Existing equipment (44 profiles), funding (2,160) and clinical-quality (15) coverage did not increase in this increment. The source-to-screen improvement is operational evidence, not an assertion of equipment or clinical enrichment.

No individual incident records, incident coordinates, patient records, private customer data or production database records were requested. Requests use server-side count/min/max statistics grouped by department ID and reported department state.

## Source-to-screen mapping

The importer retains report-row count and the earliest/latest reported call-creation timestamps per department. The profile loader accepts only a matching source-native NERIS department ID in the same state's checked department catalog. Existing reviewed department aliases provide the connection to canonical profiles; no name-only or county-only enrichment is added.

The shared department brief supplies an Operations observation to the existing public profile and linked profile components. Each observation identifies its department ID, source, source retrieval date and reported date range. Multiple department IDs remain separate observations; their counts are not added into a fabricated combined total.

The count is **not** unique incidents, complete annual call volume, a clinical outcome, service-area coverage, station activity, a current equipment inventory or evidence of a supplier relationship. Reporting participation and revisions affect the public release. A department with no summary does not receive a zero.

## Repeatability and integrity

Acquisition uses 1,000-group pages, stable ordering, a strict page cap, three concurrent state acquisitions and bounded retries. It rejects duplicate department groups, invalid native IDs, different reported state scopes, invalid counts and inverted dates. Every state's aggregate sum must reconcile to the source's same-state record count.

The source data-modification timestamp must remain unchanged from acquisition start to finish. Content-addressed compressed shards and an atomically replaced manifest retain the prior valid release if acquisition fails. No scheduler or background production writer is enabled.

The browser loader verifies manifest identity, catalog edition, compressed or transparently decompressed SHA-256 digests, row shape and same-state membership. Failed loads clear their failed cache entry so Retry can work.

Commands from the workspace root:

```sh
# Dry run: acquire and validate without changing the shipped release.
./scripts/node_modules/.bin/tsx scripts/refresh-neris-incident-summaries.mts

# Explicit local refresh after a successful acquisition.
./scripts/node_modules/.bin/tsx scripts/refresh-neris-incident-summaries.mts --write

# Offline integrity check; does not contact any database or remote API.
./scripts/node_modules/.bin/tsx scripts/check-neris-incident-summaries.mts
```

## Completion boundary

This is actual nationwide operational-source acquisition, not merely an inventory of source links. It does **not** complete the full nationwide directive. Remaining state licensing connections, equipment/AED ownership, itemized buying and supplier histories, payment/delivery records, comparable clinical outcomes and unresolved identities still require their own source evidence. Production publication and deployed-revision verification remain separate and were not performed.
