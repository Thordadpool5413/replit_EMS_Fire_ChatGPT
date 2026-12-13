# Restoring omitted NERIS department fields

## Observed cause

The public department layer publishes workforce, all-type registered-unit counts, capabilities and institutional websites. The shipped department catalog retained identity, addresses, department type and station count but omitted those other fields. The prior incident-summary integration did not restore them.

This is a genuine acquisition/display omission, separate from information that a source never publishes. It does not explain or solve every missing equipment, purchasing, funding or clinical field.

## Actual acquisition on November 29, 2026

The read-only importer acquired the selected public institutional fields for all 50 states and Washington, DC. The source reported modification version `2026-11-29T02:28:40.669Z`, unchanged from acquisition start to finish.

| Source department identities | Count |
| --- | ---: |
| Acquired and same-state catalog matched | 30,672 |
| With at least one reported count | 28,389 |
| With reported EMS/fire capabilities | 17,163 |
| With an accepted institutional website URL | 10,636 |

These are source department identities, not independently verified active operators or a unique canonical-profile denominator. Some known departments report no additional fields. They are not filled with invented zeros or copied neighboring-provider data.

The combined build verified 28,376 canonical profiles with these department counts and 19,742 with a capability or website observation. Operations coverage increased from 24,837 to 30,404 profiles. Department-count observations are present for directory profiles in 3,119 county equivalents; capability/website observations are present in 2,942. These coverage counts do not imply that every county or provider has every field.

Florida has 396 canonical profiles with the department counts and 350 with capability/website observations. In Brevard, the corresponding counts are 18 and 15 out of 23 directory profiles. Existing equipment coverage remains four Brevard profiles and clinical-quality coverage one; those are separate unresolved acquisition gaps, not filled by the new directory observations.

The retained fields are station count, all-type unit count, nine source-specific personnel roles, EMS/fire service descriptions, safe institutional website and export date. Personnel categories remain separate; no combined staffing total is inferred.

## Mapping and display

The shared department brief attaches facts only through exact NERIS department IDs in the same state's pinned identity catalog. It exposes numeric observations to the existing Operations metric renderer and service/website observations to one shared capabilities renderer.

- Public profiles: Operations and Sources.
- Linked saved profiles: Operations and Evidence, without changing private fields or saved user history.
- County/state directory summaries: shared brief facts and explicit coverage counts.
- Directory-to-profile service links retain their existing Sources destination; the source tab now includes the actual capabilities, not just citations.

Source-reported units remain all types; they are not relabeled as AEDs, cardiac monitors, ambulances or owned equipment. EMS capability labels do not become outcomes or licensure confirmation. Counts retain individual source fields and export dates, including genuine source zero values. Missing values remain absent.

For example, Brevard County Fire Rescue's source reports 63 stations, 156 all-type units, 490 full-time firefighters, 246 volunteer firefighters, 30 full-time civilian personnel, 56 volunteer civilian personnel, ALS/BLS transport capabilities and an institutional website. These are dated directory assertions, not a current inventory certification, clinical-outcome series or county-wide assignment.

## Acquisition and failure behavior

```sh
# Dry-run acquisition, no shipped-file changes.
./scripts/node_modules/.bin/tsx scripts/refresh-neris-department-facts.mts

# Explicitly replace the local snapshot only after complete acquisition.
./scripts/node_modules/.bin/tsx scripts/refresh-neris-department-facts.mts --write
```

Pagination is bounded, ordered and reconciled to same-state source record counts. The importer rejects duplicates, malformed counts, invalid dates and source-state mismatch. Shards are content-addressed and the manifest is atomically replaced only after all scopes pass. Failed acquisition does not replace the previous snapshot.

Loaders validate SHA-256 integrity, source and directory editions, native membership, field allowlists and website URL safety. They reject foreign-state and station identities and clear failed loads for retry. Tests also inspect all acquired shards and exercise shared capabilities rendering and evidence reconciliation.

No private customer records, personal staff records, production database queries/writes, publication, new scheduler or outreach were involved. Equipment/AED ownership, purchasing history, named suppliers, grants and clinical outcomes still require their own attributable source records.
