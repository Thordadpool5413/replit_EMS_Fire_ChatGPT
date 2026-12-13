# Held medical direction source delivery

Baseline: 83f169173c1a93124155b634222669726d312824. Previous clinical linkage: 1,220 profiles with oversight, 1,074 resolved physician NPI profiles, 330 distinct retained physician NPIs and 6 structured agency outcome profiles.

Every held row in the December 2 second-pass reconciliation audit (238 rows: 189 Missouri, 49 Ohio) joins uniquely to its original retained roster record by exact source edition and native fields. This increment exposes original names, roles, source-listed location, Missouri credential and source provenance through the existing clinical geography view. County scope uses uniquely matching source-reported county labels only. Ambiguous St. Louis labels and missing or out-of-state addresses remain unassigned; Ohio rows lack a source county. No new NPI, canonical provider, agency outcome or appointment term is inferred.

The build verifies conservation and the independent clinical validator compares all published fields with the original retained editions. Source-reported oversight is labeled separately from verified provider relationships. No change to canonical coverage counts. Full CI and production verification remain required.
