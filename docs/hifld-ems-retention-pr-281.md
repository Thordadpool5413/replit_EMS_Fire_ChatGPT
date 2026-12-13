# HIFLD EMS evidence retention: PR 281

The 2026-11-26 HIFLD EMS evidence already on main is the canonical, dependency-pinned edition. Preserve its archive and manifest together at `scripts/data/evidence/primary-hifld/2026-11-26/`. The alternate rebuilt archive from PR 281 is retained by the merge ancestry, not substituted into the canonical location or counted as an additional source.

Both manifests declare the same source inventory SHA-256, report SHA-256, candidates SHA-256, baseline and boundary SHA-256, collection date, 42,812 source records and 1,995 accepted candidates. GitHub reports the same candidate JSON blob on both branches. Only the archive SHA-256 differs between the manifests; archive bytes were not independently replayed during conflict resolution. The existing downstream federal city fallback manifest pins the canonical archive hash.

- Canonical archive SHA-256: `08e9265c8d919bba70741af51ccb92397eb1a3153e7f6d1c7dd890ae80d2b6c8`
- Alternate archive SHA-256: `282065b1d53cfb371c538b49f5211abeb58677b1e43791713a4c1f54efcfe73c`
- Source inventory SHA-256: `ef97834e61cbb678e88fa8cba35798a6fcda475055dc27308abd2eb4f8715058`
- Alternate original commit: `abcf01d69c5d228535d45c9d9959ed0d66dd7130`
- Alternate archive Git blob: `1dc58dd88e8ba46223dff6e9d2d7b9e02814b9b1`

Retrieve the alternate archive and matching manifest from the original commit for review. Do not combine an archive with the other edition's manifest or promote the alternate archive without replay and regeneration of dependent provenance. No provider mappings, candidates, or publication guards are changed by this conflict resolution.
