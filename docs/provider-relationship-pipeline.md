# Provider intelligence relationship pipeline

The pipeline extends the existing public catalog, National Intelligence Reconciliation Engine and field mapping layer. It does not create a new database or acquire new data.

For the two retained CMS physician snapshots, the source row adapter preserves NPI, original edition URL, dataset, reporting year, source checksum, source row ordinal and source values. It links only through existing source-reported medical oversight roles and validated NPIs. A physician with multiple roles at one agency contributes one copy of each source row; roles remain independently visible. Annual, procedure, measure and score rows remain different reporting grains. No physician or group performance is assigned to agency clinical outcomes or organizational claims.

The build reconciles each source row against the existing canonical provider relationship, verifies row preservation in public field projection, and emits four row-level ledgers. Existing reconciliation metadata identifies the intended public profile destination and scope of each of the 23 adapters. The existing national inspector uses those destinations for verified links, never unverified candidates.

Public and saved profile Operations now share the existing USFA renderer, preserving source-reported department type, stations, firefighter counts and support personnel, including explicit zeros. Source identity, billing provenance and reviewed grant relationship fields have also been added to the field mapping contract.

Verification uses the existing profile workflow, source record conservation, independent built-catalog validation and clinical markup regression tests. The retained physician source snapshots are selected extracts, not complete clinical histories. No production database, private records, external live APIs, remaining raw source families or live Replit presentation have been independently reconciled by this change. Continue with actual source-to-destination integration of the remaining source families and authorized workspace data; do not treat an inventoried source or configured destination as proof of runtime delivery.
