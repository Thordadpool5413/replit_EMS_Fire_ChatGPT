# Canonical county discovery and safe Replit imports

## Implemented increment

- County cards continue to open public profiles without a saved account. A direct **Open saved profile** action appears only when the native identity resolves to exactly one saved account. Ambiguous owners never receive a guessed link.
- The import review now consumes the same canonical state catalogs and native profile loaders as county discovery, rather than only the older USFA/NPPES source listing feed. NERIS departments and supported state EMS identities are included.
- The review uses the existing conservative proposal planner: no station-to-department conversion, billing-only NPPES promotion, ZIP-only county assignment, disputed county assignment or name-based merge.
- Before submission, selected states' catalogs are fetched without browser caching and candidates are re-evaluated against the loaded saved directory. Changed or ineligible selections require another review. Same-session retries retain create-only behavior.
- The existing authenticated editor batch endpoint now serializes import batches in a transaction, checks raw native claims against all saved rows (including hidden rows), reserves individually valid claims even on conflicting records, and rejects occupied IDs or possible same-name/city duplicates. It does not trust client-supplied public identity projections or overwrite records. The review is bounded to 100,000 existing rows.
- This adds import-time checks, not a database-wide uniqueness constraint across every other editing workflow. Cross-registry aliases still require the canonical browser review; the backend's collision check is source-native, not a new universal organization resolver.

## Actual refreshed results

The read-only proposal under `generated-artifacts/provider-import-current` examined **45,388** canonical profiles across all 51 state/DC scopes: **34,572 proposed identities**, **10,816 holds**, **zero visible existing duplicates**, **zero database writes**.

The earlier proposal's Ohio and Texas catalogs were stale. The refreshed report pins current catalogs and loaded assets and verifies that the visible saved-directory snapshot did not change during planning.

This proposal is not a completed import. Creating records still requires selection/review through an authenticated, authorized editor session. Public source browsing does not require that session. No editor impersonation, direct SQL insertion or production migration was performed.

## Public-source acquisition result

The existing bounded USAspending defibrillator procurement search was refreshed across all 51 state/DC scopes. It returned **377 candidates** in **65 recipient-address counties**, with every scope marked partial. The retained snapshot also has 377 candidates. This refresh does not establish additional provider coverage.

These contract recipients can be vendors, not EMS/fire beneficiaries. Recipient location is not a provider's location or service area. The result lacks a reviewed source-native link to the relevant operating provider, so none of these candidates was attached as owned equipment, supplier history or agency funding.

The refreshed source snapshot is retained under `generated-artifacts/provider-acquisition/national-aed-procurement.json`, not silently substituted into provider facts.

## Verification and boundaries

- 684 unit tests passed, including canonical import source/geography checks, server collision checks, anonymous/cross-origin authorization rejection and rendered county cards with zero, one and conflicting saved owners.
- Workspace TypeScript, frontend/API production builds, national registry integrity, EMS source coverage, county identity/routing, coverage freshness and all 71 requirement continuity checks passed.
- Development health returned HTTP 200. Anonymous batch creation returned HTTP 401 before reaching the database-writing handler.
- The existing isolated, read-only browser regression passed 60 responsive topic checks, public county/profile browsing with legacy cloud requests blocked, equipment/claims/outcome views, district routes and interstate station-parent navigation. It did not exercise an authorized import against a real database.
- Private notes, tasks and review history remain behind the existing authorization boundary. No source observation is automatically marked confirmed.

## Still outstanding

1. Execute a reviewed, explicitly selected import through a legitimate authorized editor session. The existing selection limit is 500 and the create-only request limit is 25.
2. Continue provider-specific acquisition of equipment inventories, purchasing/supplier documents, grants and clinical measures. This increment acquires no newly attached provider facts and does not complete nationwide enrichment.
3. Resolve missing and conflicting county evidence using attributable addresses or explicit jurisdiction evidence; never transfer regional context into an individual provider fact.
4. Independently verify the actual published release after a separately approved publication. This increment does not publish or push.
