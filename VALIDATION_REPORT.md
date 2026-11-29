# Validation report

## November 29 public identity-link repair and import preparation

- Fixed anonymous identity-link loss without publishing private source associations, review text/actors/dates, field notes or local source facts. Transport projections are always derived on the server; stored/client projections are ignored.
- Added ten mapping/import regression tests, including real privacy serialization, same-state canonical profile resolution, private/local hydration, state-license semantics, invalid/conflicting claims, duplicate owners, occupied IDs, unassigned/disputed counties, station rejection and NPPES billing-only holds.
- Unit suite: **677 passed, zero failures**. Existing backend public-redaction test also passed in the focused check.
- Workspace TypeScript, API production build and web production build: **passed**.
- Source-coverage, coverage freshness, 71-requirement continuity, proposal-to-build catalog hashes and `git diff --check`: **passed**.
- Actual read-only proposal: 45,441 profiles across 51 state/DC scopes; 34,572 proposed identities, zero visible existing duplicates, 10,869 held, **zero database writes**. All 51 state catalogs and 267 loaded public assets were pinned and checked. The API collision-detection snapshot remained unchanged before/after planning.
- `--apply` is rejected before any read or write operation. The script has no apply mode or database client. Source loaders cannot make external network requests; API reads are anonymous GETs restricted to an explicit development preview.
- Self-contained review report and county CSV were generated under the Git/deployment-ignored output directory. Research and reproduction steps: `research/provider-identity-import-preparation.md`.
- This prepares identities, not equipment, supplier, clinical, funding or service-area claims. A future authorized import still needs end-user approval and transactional collision revalidation, including hidden/quarantined records.
- No provider records were inserted, modified or removed; no production-record inspection, credential access, push or publication was performed.

## November 29 omitted department-field restoration

- Root cause: the prior reduced NERIS directory projection omitted available workforce, registered-unit, service-capability and website fields. The new field-specific acquisition preserves these observations without changing identity, station/service-area relationships or saved user data.
- Actual source acquisition: 30,672 department IDs across 51 state/DC scopes, all same-state catalog matched; 28,389 source IDs with counts, 17,163 with capabilities and 10,636 with accepted website URLs.
- Combined build: **passed**, assembling 45,441 canonical profile routes with explicit assertions against unavailable department-fact loads. 28,376 canonical routes have department counts and 19,742 have capabilities or website observations.
- `pnpm run test:ems:unit`: **667 passed, zero failed**. Six new tests cover missing versus zero, source-scope/native-ID isolation, rejection of station identities and malformed counts, URL safety, evidence reconciliation, shared capabilities rendering, checksum retry/gzip handling and all 51 shipped source shards.
- Workspace TypeScript checks: **passed**. Application TypeScript checks passed again after the final Sources/Evidence rendering changes.
- EMS source-coverage and 71-requirement continuity checks: **passed**.
- Coverage report regenerated and freshness check: **passed**. Operations coverage grew from 24,837 to 30,404; equipment/funding/clinical-quality coverage did not increase.
- Preview restarted cleanly. The screenshot still captured the opening video; post-intro responsive layout is not claimed as browser-verified. The shared capabilities renderer was exercised by server-rendering regression tests.
- No private/production database access or writes, credential access, new scheduler, automatic outreach, push or publication performed by this work.

The nationwide directive remains incomplete. Detailed acquisition, display paths, measured coverage and remaining gaps are in `research/neris-department-facts-integration.md`.

## November 29 nationwide NERIS operations increment

- Acquired all 51 state/DC aggregate scopes from the public source; 19,008 department groups, 18,992 same-state catalog matches, 16 unattached IDs.
- Offline source integrity passed: catalog/shard hashes, valid rows, exact native IDs and aggregate sums. Source modification version stayed unchanged throughout acquisition.
- `pnpm run test:ems:unit`: **661 passed, 0 failed**, including six new incident-summary tests. These cover bounded aggregate-only requests, invalid/error responses, state/identity isolation, unknown versus zero, checksum failure/retry, transparent decompression, and preserving separate department observations.
- `pnpm run typecheck`: **passed** across workspace packages.
- `pnpm run test:ems-source-coverage`: **passed**.
- Frontend production build: **passed**, including assembly of all 45,441 canonical public routes and an assertion that no NERIS incident-summary load failed.
- Coverage regeneration: 18,988 profile routes with NERIS summaries; rendered Operations coverage increased from 18,715 to 24,837. This is not an equipment/clinical completeness claim.
- `python scripts/check-project-continuity.py`: **passed**, preserving all 71 permanent requirement IDs.
- County identity and routing checks: **passed** across 51 jurisdictions and 3,144 county equivalents. Coverage freshness check and Git whitespace check also passed.
- Preview workflow restarted successfully. The phone-sized screenshot showed the opening splash rather than the profile, so it does not establish a post-intro visual/layout check.
- No production database read/write, private-record import, publication, Git push, scheduler or automatic outreach was performed.

This increment does not complete the full directive. See `research/neris-incident-integration.md` for actual acquired/displayed scope and remaining source limitations.

## Coverage reconciliation repair — 2026-11-29

Profile presentation [#448](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46311134581) on `3ad5cdc` passed the security job, unit tests, typecheck and builds, but the strict nationwide coverage check rejected the stale committed report. Isolated read-only reconstruction [46313813259](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46313813259) regenerated and checked the exact report from the pinned source build. SHA-256: `5010cc99509199843313646369475a6d2dec84c402d3bbdcee6447c701bd8dae`.

The regenerated public directory has 45,441 profiles (previously 45,445), 45,117 county-associated profiles (previously 45,112), 297 without a county candidate (previously 306), and 2,160 funding-present profiles (previously 2,159). Identity presence follows the directory population; service presence changed from 11,369 to 11,368. Changes are confined to Massachusetts and Virginia and eight county rows. The source changes include reviewed Massachusetts license crosswalk/county placements and Virginia grant evidence; these are route and structural presence measures, not independent counts of active providers. All other national measures are unchanged, including 44 equipment, 15 quality, 2 procurement and 65,970 station rows.

The strict build-to-committed nationwide equality check remains enabled and now reports the actual differences when stale. The historical procurement baseline and results are retained unchanged. The procurement regression verifies the original exact source observations, funding, built evidence presence and display mapping without incorrectly freezing unrelated future national totals. Full CI on the corrective main revision must still be observed; no production changes are claimed.

## NERIS merge check recovery — 2026-11-29

### GitHub check history

The provider-evidence change and the later NERIS checkpoint failures are separate validation events:

| Revision and event | Result |
| --- | --- |
| Provider-evidence PR [#178](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/pull/178), run [46301582648](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46301582648) | **Passed**: both `verify` and `evidence-security` |
| NERIS checkpoint PR [#179](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/pull/179), run [46301935678](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46301935678) | **Failed after the merge**: the unit runner and shared working-pipeline integration test |
| Main at `6c1109b`, run [46301987499](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46301987499) | **Failed for the same reason** in both affected checks |
| Main repair at `7fb501f`, run [46302285077](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46302285077) | **Passed**: both `verify` and `evidence-security` |

The failing CI logs identify a TypeScript/esbuild parse error at `nerisGridAddressContract.ts:12:147` (`Unexpected "}"`). A stale `sourceAddress`/generic `point` declaration closed the type before its fully typed NERIS point evidence; imports then failed in both the unit runner and pipeline test before authorization code executed. The `7fb501f` repair removed only that stale declaration, retaining the nested native address, coordinates, source identifiers, and line-component evidence type. This was not an authorization regression.

### Recovery changes and local verification

- Added three backend NERIS grid contract tests using retained Wisconsin and Michigan examples. They verify the complete point evidence, bind the address to the retained proof, reject changed evidence, and preserve both supported line/component variants.
- Added the new test to `scripts/test-ems-unit.mjs`; the workflow path filters now also include its retained-example fixture, so fixture-only changes still trigger CI.
- Kept the shared working-pipeline integration test and its permission checks unchanged. Running it on a disposable, freshly provisioned PostgreSQL instance now passes; the exact CI database test is confirmed to reach route behavior rather than stopping during module import.

| Check on the repaired workspace | Result |
| --- | --- |
| `pnpm run typecheck` | Passed across workspace packages |
| `PORT=5173 BASE_PATH=/ pnpm run build` | Passed for the full workspace |
| `node scripts/test-ems-unit.mjs` | **631 passed** on the final rebased workspace, 0 failed, 0 skipped |
| NERIS grid contract test | **3 passed** |
| Disposable-PostgreSQL evidence/permission integration suite | **18 passed** before rebase; shared-pipeline integration rerun after rebase: **1 passed** |
| Workspace authorization and browser-origin tests | **4 passed** after rebase |
| Python data suite | **273 passed** |
| Mobile map, responsive profile, and evidence-cycle browser checks | Passed; 60 responsive profile checks and 16 evidence-cycle scenarios, with no write requests |
| National registry, EMS source coverage, Ohio refresh, migration, PWA, release configuration, style ownership, location snapshot, and evidence-cycle coverage checks | Passed |
| `git diff --check` | Passed |

The GitHub green result at run 46302285077 belongs to the syntax repair on main. The new regression test and fixture-trigger changes above are verified locally in this workspace; they have not yet produced a new GitHub Actions run.

## Evidence integration cycle — 2026-11-29

This section supersedes historical claims below for this cycle. Complete specification adoption does **not** mean all 71 requirements are implemented. Their dispositions remain in REQUIREMENTS_MATRIX.md; the earlier document and matrix are retained under docs/history. No production release or live customer validation is claimed.

### Changes and measurements

- Full uploaded master text and its interpretation instructions retained in MASTER_DEVELOPMENT_DIRECTIVE.md, with immutable checksums and stable requirement IDs checked by `python3 scripts/check-project-continuity.py`.
- Before/after measurements: `reports/evidence-cycle-baseline.json`, `DATA_COVERAGE_REPORT.json`, `reports/evidence-cycle-results.json`. The audit date is pinned in SOURCE_REGISTRY.json rather than the build's filesystem timestamp so a next-day CI build can reproduce it. This is a local shipped-artifact structural measurement, not a live database audit or accuracy estimate.
- 45,445 public directory profiles; 45,112 county-linked; 38,412 with a profile map point; 65,970 station records. These are mixed source-directory routes, **not** a counted universe of independently verified active operators. All 51 jurisdictions including DC and 3,144 county equivalents remain present.
- Existing structured-presence counts did not decrease. The sole category delta is `brief.procurement`: absent/0 → **2**. Model (29), AED (30), clinical quality (15), and all prior categories are unchanged. A current inventory/HQ/clinical completeness percentage cannot responsibly be supplied from this denominator.
- Curated storage has **109 source-observation groups / 107 exact canonical subjects** after adding two same-identity procurement supplements. Canonical exports stay unique; conflicting observations and station editions are retained, while different subjects never combine.
- **Two public records refreshed, two existing providers attributed, two structured procurement observations persisted**, across Florida/Brevard (`12009`) and Illinois/Cook (`17031`). Both transactions already had funding summaries. No newly discovered purchase, additional dollars, new operational provider, station, clinical outcome or in-service equipment fact is claimed.
- Brevard: May 20, 2025 **$397,667.78 authorization**, six power-load systems and six stretchers. Brand wording does not establish the awarded supplier; no delivery/payment/current-count assertion.
- Chicago: original **$10,000,000 contract ceiling**, ZOLL MEDICAL CORP, award December 21, 2023, term December 20, 2023–December 19, 2028. No additive payment, item quantity, current model or “last supplier” assertion.
- Twelve scalar procurement fields are registered in DATA_DISPLAY_MAPPING.json and checked by the display contract. Public and saved views consume the same source objects. Other categories still need equivalent field-level expansion; source attribution itself continues through the existing source renderer.

### Completed local checks

| Check | Observed result |
| --- | --- |
| `python3 scripts/check-project-continuity.py` | Passed: all 12 required resources, full-spec/history fingerprints, all 71 stable dispositions |
| `pnpm run typecheck` | Passed across all workspace packages |
| `pnpm run test:ems:unit` | **624 passed**, 0 failed, 0 skipped, including the new reconciliation/display regressions |
| `PORT=5173 BASE_PATH=/ pnpm run build` | Full workspace production build passed; prior large-chunk warnings remain |
| `python3 scripts/report-project-coverage.py --check` | Passed against the new complete local build |
| `pnpm --dir scripts exec tsx report-evidence-cycle.mts --check` | Passed: exact provider attribution and no prior measured category loss |
| `pnpm run test:ems-source-coverage` | Passed, including all 56 catalog jurisdictions and official roster coverage assertions |
| Agency workspace permission unit checks | **2 passed**: writes require editor sign-in; private fields require an authorized same-origin reader |
| Source-template integration test, name-filtered to its pure fixture case | **1 passed**: fixed aggregate columns, identity, scope, stage and denominator constraints |
| `node --test scripts/pwa-worker.test.mjs` | **8 passed**: cache/offline/HTML safety |
| `node scripts/check-evidence-cycle.mjs` | **16 rendered scenarios passed**: two public and two isolated saved-fixture profiles × phone (390) / desktop (1440) × light/dark; no procurement overflow; no write requests attempted |
| `COUNTY_TEST_URL=http://127.0.0.1:5173/ node scripts/check-county-provider-density.mjs` | Passed: compact provider cards retained with no horizontal overflow and at least 30% height reduction |
| Managed preview restart, logs and 390px screenshot | Passed: public Brevard equipment profile loads cleanly with the existing compact mobile layout |
| `git diff --check` | Passed before source-control handoff |

The rendered scenarios use an isolated loopback-only static production build and disposable browser storage containing **synthetic** saved-account fixtures. All non-loopback traffic and non-GET requests are blocked by interception. No authenticated customer's saved profile or production database was accessed. The database-writing integration case was intentionally **not run**: it requires a disposable database with an exact guarded CI-only URL. The pure case and permission units above are not presented as a live authenticated database test. CI retains its disposable-database authorization job unchanged.

### Remaining boundaries and highest-value gaps

Production deployment is unchanged and the integrated revision is not production-verified. No schema migration, background production writer, remote data mutation or unattended acquisition job was introduced. The backend remains the existing Replit API/PostgreSQL stack.

The two source pages were retrieved successfully and retained excerpts are at research/sources/evidence-cycle-procurement-excerpts.md. Delivery/payment reconciliation, remaining field contracts, explicit conflict presentation, station inventory, privacy-safe clinical denominators and the active-provider/HQ denominator remain open. Missing data stays missing, not zero. Source status, identity confidence, freshness and end-user confirmation are not interchangeable.

### Source-control evidence

Before integration, clean local `10f7bd3ce1e5dafc11c05d0425427bd3b9f47784` was protected with `recovery/evidence-cycle-start-20261129` and an ignored recovery bundle. Upstream `ba716472dd22647175bf4a07b05cecebcdd990b0` merged without conflict, preserving the local compact county-card work. The PR and actual validation status of its final revision are reported separately; local checks are not a claim of GitHub CI success. No force update, reset, discard or publication was performed.

**GitHub handoff blocked:** the complete implementation was committed locally as `cecbebe68b504d15d76b134d43a40d1c064388bd` on `feature/evidence-reconciliation-procurement-cycle`, and preserved on `recovery/evidence-cycle-validated-20261129`. The normal push was rejected explicitly because the Git OAuth connection lacks `workflow` scope for `.github/workflows/profile-presentation.yml`. The connected GitHub app could read this repository/main but its alternative Git-tree creation request returned HTTP 404. That failure is not evidence of working write authorization. No remote feature branch or PR was created, and no GitHub CI result for this delivery exists. Existing workflow safeguards were not stripped to bypass the restriction. The user must restore workflow-write authorization or explicitly approve a code-only PR with the complete CI changes retained locally. The delivery remains open pending this handoff.

GitHub `main` subsequently advanced to `0c4ed18c08bb4bd67984ebe403d63a727b30b384`; local `main` and `origin/main` now match exactly, cleanly. The feature branch incorporated that update without conflicts. After that merge, workspace typecheck, all 624 unit tests, the full production build, source-coverage checks, eight PWA checks, nationwide coverage/continuity, and all 16 isolated responsive procurement scenarios passed again; the 30%-smaller county-card check also remained passing. Retrying the feature-branch push still received the same missing-`workflow`-scope rejection. Therefore Git `main` synchronization is fixed, but this feature is not yet on GitHub and there is still no PR or remote CI result.

---

## Historical upstream validation record

## Continuity and profile evidence cycle · November 28, 2026

Baseline GitHub main was cd286dd33dfe2d0e0b8c61f03a7e8a0209f5d671. The preceding presentation workflow passed both jobs in [run 46214528505](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46214528505). The attached master was copied byte-for-byte. SHA-256 is 2c0ca73e6fdc544d69fe8a7cb02ad442de5491303cfde3db616669e1562a22b5.

| Built public directory | Baseline | This cycle |
|---|---:|---:|
| Profiles assembled from 70,361 source routes | 45,445 | 45,445 |
| Distinct curated evidence keys attached | 103 | 107 |
| Profiles with equipment observations | 43 | 44 |
| Profiles with clinical quality measures | 13 | 15 |
| Profiles with funding records | 2,159 | 2,159 |
| Profiles without a primary county or alternate documented directory association | 334 | 333 |
| Attributable Medicaid / Original Medicare billing profiles | 4,236 / 5,102 | 4,236 / 5,102 |

Five existing providers received 17 additional intelligence observations and one sourced service-area association. The observations include five West Palm Beach outcome measures, two Streator outcomes, one Winchester purchase, four Fairfax payment facts and five North Hays fleet or call figures. Fairfax already had other agency evidence. The North Hays directory association identifies its reported service area. It establishes no physical headquarters point.

The 333 directory exceptions include 27 whose only county information consists of disputed candidates. The remaining 306 have no county candidate. In total, 138 profiles carry a conflict, and 111 of those also have a documented directory association. The station population contains 65,970 distinct NERIS IDs. The 38,412 provider map points include approximate matches. The physical-headquarters target requires separate adjudication.

## Local verification

- Workspace type checking passed using pnpm 10.11.0. All 618 EMS unit tests passed with no skips.
- The production build passed with PORT=5173, BASE_PATH=/ and pnpm --dir artifacts/ems-territory-intelligence run build. Its existing large-chunk warning remains.
- The production assembler resolved every public brief, checked identity and provenance fields, joined each curated evidence key, and checked the section destination for each emitted brief fact. These are population-wide structural checks. They do not independently verify every source assertion.
- python3 scripts/report-project-coverage.py reconciled every built profile, 51 state/DC shards, all 3,144 Census county equivalents and all station IDs. The report provides the exact definitions and affected populations.
- Chromium rendered six public profile/tab combinations at 390 and 1440 pixels. All 12 showed the expected text with no horizontal overflow. West Palm Beach showed 10.4% and 5 of 52 in Quality. Streator showed 61.9% and 13 of 21. Winchester showed LIFEPAK 15 and 2015 in Equipment. Fairfax showed both FY2022 payment source shares in Claims. North Hays showed 2,990 calls and the fleet statuses in Operations, and Hays County with the service-area basis in Overview.
- These local UI checks exercised built public assets without signing in. Authenticated production workspace coverage and an offline-first cold start were outside this cycle’s visual sample. No database migration was required or executed.

## Deployment

Replit reports deployment 9897001a-0a1d-4af0-a4cc-7cb88fb8d5af successful. Direct HTTP retrieval from the [live app](https://territory-intelligence-EMS-fire.replit.app) returned a Florida state coverage shard with 670 profiles and eight profiles with clinical evidence. Requesting data/providers/evidence-presence-VA.json returned the HTML app shell. This distinguishes the previously published deployment from this build. The new release has not been certified on Replit.

After synchronizing the integrated commit and rebuilding through the existing Replit publication workflow, request the public coverage and evidence-presence JSON, confirm their content type and parsed values, then repeat the Winchester Equipment and West Palm Beach Quality checks in the deployed UI. Verify authenticated access through the existing release process without publishing private records.
