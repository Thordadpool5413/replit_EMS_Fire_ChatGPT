# Validation report

## Provider quality and payer routing

The 5c368f7 merge duplicated source declarations, JSX and array entries, breaking the profile and documentary checks. The subsequent 66e5c6a merge repeated older snapshot code, SQL and equipment entries. Use the existing six-kind parser, permission checks and complete readiness query once. The repair preserves the existing expanded records once, station activity, payer mix, denial figures and procurement sources. Type checking, API build and style ownership passed on the repaired sources. The five tests in ProviderPerformance.test.tsx passed, covering explicit cohorts, zero values, pending and failed reads, separate billing NPIs, mileage exclusion, Medicaid cents, clinical import scope and adjudicated denial rates. No live workspace data was read. Public coverage measures availability, not clinical comparability or deployment.

## Archived operator comparison

At baseline 1d4fe8e there were 7,921 held records with a single matching state FDID. The local production build linked 758 more historical observations across 758 providers in 48 jurisdictions. The historical ledger contains 17,736 linked rows, including 1,111 identity-only observations. Of the 758 additions, 745 also have a source county. Historical site geography stays separate from the provider directory.

Passed locally with `pnpm run typecheck`, `node scripts/test-ems-unit.mjs` (1,269), Python unittest discovery in `scripts/data` (390), and `pnpm --dir artifacts/ems-territory-intelligence run build` with commercial and loader receipts. Regenerated and checked both root coverage reports with `scripts/report-project-coverage.py` and `scripts/report-intelligence-coverage.py`. The reports were unchanged. The retained input comparison increased the checked station measurement rows from 15,867 to 16,625. The measured truck field still has no usable value.

Local Chromium checks at 1366 × 768 and 390 × 844 selected every populated matching-ID review category, verified its visible questions, switched to a different ID category and confirmed filter reset. Historical operator samples from AL, ME, NY and WY displayed the same archived association and limitations in Stations and Discovery. The expanded `scripts/check-department-workflows.mts` checks rendering and Discovery routing for each new operator link and matching-ID hold. The national validator independently compares the original public lines and their uniqueness, department keys, operator names and locality fields.

The live app reported revision 3b37941 and 15,819 linked historical rows during a separate read-only check. The API root, health and readiness returned 200. This does not verify the new code in production. Replit was left unchanged.

## Historical station and state EMS award reconciliation

Compared with fca01bd, the production build links 1,189 of the 10,317 single-candidate source rows across 1,163 profiles. The [review guide](docs/provider-evidence-routing.md#single-candidate-review) breaks down the station, grant and billing decisions. All 90,744 zero-candidate and 2,097 multiple-candidate records remain held, along with 9,128 single-candidate records. The 200 unlinked equipment records remain separate. Historical identity and award evidence do not assign a clinical level, transport service or current inventory.

The local production build, both regenerated coverage checks, type checking, 1,267 JavaScript tests and 390 Python tests passed. The before-and-after comparison covered all held records. Independent arithmetic checks passed for 25,000 score and finance scenarios, 1,000 pipelines, 752 deadline cases and 12,784 market geography and category combinations. Local workspace persistence checks passed. Commercial certification and live verification of this revision remain open. No production changes were made.

The first run of `python3 scripts/data/report_source_destination_exceptions.py` flagged 14 stale input counts. Regenerated the aggregate index with `python3 scripts/data/provider_field_dispositions.py`. All 319 unpopulated field paths and their dispositions were unchanged. The changes reflect additional identity sources, archived rows and grant awards.

The independent national reconciliation, source-value delivery and full-stack inventory checks passed. The run of `(cd scripts && node --import tsx check-department-workflows.mts)` covered all 45,581 profiles and found 17,070 service follow-ups. Local browser checks at 1366 × 768 and 390 × 844 exercised all 30 new awards on 19 profiles, three station ID groups, the separate billing prompt and six station examples through Stations and Discovery.

## Service follow-up and address review

Baseline b5587c6. The audited frontend production build passed. Both coverage reports were regenerated and checked with `scripts/report-project-coverage.py` and `scripts/report-intelligence-coverage.py` against the combined build. County coverage is 45,329 of 45,581. The Connecticut and West Virginia directory notes preserve address spellings and leave coordinates unset.

- `pnpm run typecheck`, the API build, `node scripts/test-ems-unit.mjs` (1,261 tests), the 390 Python tests, the health probe and local workspace persistence checks passed.
- `cd scripts && node --import tsx check-department-workflows.mts` exercised 45,581 profiles and 182,324 product plans. Among 17,070 follow-ups, 172 lack counties, 3,470 lack points, 2,638 have funding and 16 have equipment evidence. These sets overlap. The 103,158 held source records include 10,317 with one candidate. All 200 unlinked equipment documents lack a retained candidate.
- `python3 scripts/data/verify_commercial_scenarios.py` passed 25,000 synthetic score and finance cases, 1,000 pipeline books and 752 deadline cases. A separate count from the equipment records matched vendor totals across 12,784 geography and product combinations. Sparse observations limit market interpretation.
- Local Chromium checks at 390 and 1,366 pixels matched the starting question across Overview, Discovery and Sources for one profile in each group. The national list, Florida, Duval and Brevard counties, held station comparison, equipment comparison, and both new placement notes passed. Brevard returned two matching profiles and two primary map points. An isolated saved account preserved a single TPS entry after two adds and a reload, leaving the customer answer and account unchanged.

GitHub check status is revision-specific. Live database recovery, deployed workflow behavior and comprehensive commercial certification remain open.

## December 6 responsive Home, county and mobile regression correction

This bounded local UI slice fixes the tablet Home map controls being hidden at widths where the mobile “Map options” toggle is not rendered, keeps the phone provider-search target at least 44×44 px, and updates county-polish assertions to match the current Reports/Settings navigation and county inspection flow. The Home state-selection outline and county theme contrast checks were also revalidated. This does not close the broader design or provider-profile coverage requirements.

- `pnpm --filter @workspace/ems-territory-intelligence run test:mobile-provider-search`: passed at **320px and 390px**, with a **44px** search target.
- `pnpm --filter @workspace/ems-territory-intelligence run test:home-county-themes`: passed at **1366, 390, 767, 768, 820, 1024 and 1280px**. Across light, dark and Miami Vice themes, county title contrast measured **6.48:1, 6.78:1 and 4.88:1**; the Home map controls and selected-region contrast checks passed.
- `COUNTY_CARDS_ONLY=1 COUNTY_TEST_WIDTH=1024 pnpm --filter @workspace/ems-territory-intelligence run test:county-polish`: passed the county card layout, all eight figures, visible source details, ZIP coverage, keyboard inspection, pagination, dense/missing-value fixtures and 200% enlargement checks. Reports/Settings destination checks also passed in the full 1024px attempt.
- `pnpm --filter @workspace/ems-territory-intelligence run test:county-presentation`: **10 passed**; `test:navigation`: **6 passed**; `test:style-ownership`: **39 modules and 4,312 rules passed**. Workspace `pnpm run typecheck` passed before the final CSS/test-harness-only edits. `node --check` for both browser scripts and `git diff --check` passed after those edits.
- First frontend production build attempt failed after **5m 13s** with `ENOSPC`: seven orphaned generated provider snapshots occupied **4.1 GB** of the 5 GB temporary filesystem. No workspace or database records were involved. After confirming no active assembler process, only those exact generated `/tmp/ems-provider-directory-*` directories were removed. The temporary filesystem went from **91% used to 5% used**. The rerun, `env -u DATABASE_URL PORT=24938 BASE_PATH=/ pnpm --filter @workspace/ems-territory-intelligence run build`, passed in **5m 16s** with the existing large-chunk advisory. `python3 scripts/report-project-coverage.py`, `python3 scripts/check-project-continuity.py` (**12 resources, 71 requirement IDs**) and `python3 scripts/report-project-coverage.py --check` passed; coverage fingerprint remains `e5dd20ea3ab190f8220377a4df309d703ce7b02a3c5947f8a2fda90d09f8e87f`.
- The full `COUNTY_TEST_WIDTH=1024` browser run attempted before temporary-space recovery timed out at `Page.navigate` to `/?state=FL&county=Alachua%20County`. A separate `COUNTY_MAP_ONLY=1` attempt reached the county view but its legacy map-frame assertion returned `null` because it queries an inline SVG under `.county-municipality-map-panel`, while the current component uses the Google Maps renderer. That map assertion was not weakened or changed, and a full county map/profile matrix was not re-run after freeing temporary space. Do not claim those paths fully verified.
- No Git push, deployment, database write, data import or external intelligence acquisition was performed. The broader all-provider visual redesign and the complete public/saved profile matrix remain open.

## December 6 retained NERIS and NFIRS operational intelligence delivery

Prior billing PR #255 is merged at main 9412b0c9c64650dbe44f69f8da21920f03ab3c4b; repository integration and continuity passed, profile presentation still in progress at inspection. The two November 29 NERIS source manifests identify 19,008 incident-report aggregates and 30,672 department fact records across 51 jurisdictions. The retained station catalog contains 65,970 native station records, of which 65,967 have coordinates and 64,831 have a derived generalized-boundary county. The coverage report counts 18,711 profiles with NFIRS evidence, not the source row count. Extend the existing three operational ledgers with exact retained rows, period and source provenance; retain current identity dispositions. Shared station details expose original parent/child IDs, fields, coordinates, dates, flags and supported county basis in the existing provider, county/locality and map views. Independent source and published asset parity, route checks, station field comparisons and representative browser checks are added. Exact-head validation is pending; do not certify completeness or change the last verified exception count.

New source inspection and committed validation code are not proof of successful runtime. The independent validator compares compressed and decoded NERIS checksums, original/published source bytes, source identity and verified/candidate routes; the NFIRS archive and published state shards; and every station-native field against the retained catalog and map index. Station county scope is checked against Census identities and the original boundary checksum; this does not independently re-run the geometric point-in-polygon algorithm. Representative read-only browser checks exercise national, state, county and provider operational source values plus native station detail. The existing shared brief supplies Discovery with operations metrics; TPS and coaching consumption is not newly certified. No new acquisition, production mutation, deployment, database or unsupported exception closure.

## December 6 retained organizational Medicare and Medicaid delivery

The prior clinical PR #254 and integrated main revision 35c0e269d9a2b0619214ce56012f6a89887958f5 passed all applicable GitHub workflows. Source inspection across all ten Medicaid NPI shards confirmed 7,980 distinct retained billing NPIs and 43,101 annual observations for 2018–2024. The December 4 clinical linkage audit last reported 10,562 combined billing identities, including 5,806 linked and 4,756 held. The new build must independently re-establish exact combined and Medicare service-row totals. The existing organization-billing ledger now carries exact source references rather than copied financial payloads. Lazy source inspection reuses existing Medicare shards and the shared Medicaid loader, retaining native units, zero/missing distinctions, payer and period. Medicare source-address state is not a service area, and Medicaid has no retained annual source geography. No payer values are attributed to physicians, converted to denial rates, or summed across provider relationships. Added source shard parity, exact reference and rendered original-value tests. Exact-head verification remains pending.

The repository inspection and code changes do not establish a successful new build. Independent validation compares all ten original compressed Medicare editions and ten original Medicaid shards with the shipped source objects and reconstructs every billing reference; existing clinical-linkage validation independently checks provider routes. Representative browser assertions compare the actual retained service rows and annual values at provider, county, state and national scope. No production changes, additional acquisition, deployment, or exception closure.

## December 6 retained physician and clinical original-value delivery

Source inspection confirmed 333 distinct retained physician NPIs and 2,184 CY2024 CMS observations: 264 annual utilization, 1,639 procedure, 195 measure and 86 score rows, containing 16,189 retained native field occurrences. Twelve exact API observations contain a reported clinician state (seven FL, five WI); no county or agency service area is inferred. All eight official query receipts are retained, including two with no published rows. Existing canonical quality and oversight fact categories receive complete clinical evidence payloads without increasing the source-record count. County clinical coverage now follows the selected county and mixed resolved/unresolved medical roles remain visible. New independent original-value, scope and rendered checks are committed; exact-head build and CI verification remain pending.

Repository inspection is not a successful build. Added source-row comparison to the existing national reconciliation validator, official query-receipt verification to clinical linkage validation, and representative read-only physician native-value browser assertions. Provider clinical-fact comparison verifies canonical projection parity, not an independent re-extraction of each agency report. Exact-head results are not yet available. No private data, production mutation, deployment, or exception closure.

## December 6 retained state EMS and federal procurement delivery increment

Repository-source inspection only: three pinned state EMS JSON files contain 173, 50 and 29 rows (252 total); the 51-jurisdiction USAspending snapshot contains 377 records and is marked partial in every jurisdiction. All 377 recipient county FIPS independently matched the same-state 2026 Census county identity fixture (65 distinct counties). The Texas acquisition code declares two approval editions with 879 and 708 expected rows; actual retained gzip counts are not certified by source inspection. The implementation adds original-value unit tests, independent source conservation validation and loopback rendered checks for a linked grant provider and held federal recipient county/state. New branch unit, typecheck, build, national reconciliation and browser results remain pending; record the actual exact-head receipts before claiming success. No production mutation, import or deployment. No new exception count is asserted.

## December 5 geography browser and production release-gate check

- Diagnosed the missing reviewed geography option as a browser-test setup race, not a missing source record, route, or compiled asset. The fresh local build served `source-revision.json` at `89fcb09a53482b48e56b900ea40165d20f1fb1db`; `data/providers/reviewed-geography-delivery-national.json` returned **200 application/json**, contained **14** rows, and included the tested Iowa source route. The separate reconciliation source asset also returned **200 application/json**.
- The test originally set `<details>.open` before the asynchronous source panel and service worker had settled, then later reached the main workspace while the app's intentional opening splash hid its contents. The test now waits for the worker, opens the source panel with a user-like click until the exact group is rendered, dismisses the splash, and waits for visible navigation. Its source-field, identity, content, and overflow assertions remain unchanged.
- `env -u DATABASE_URL PORT=24938 BASE_PATH=/ pnpm run build`: **passed**; workspace typechecks passed. The EMS artifact build completed in **4m 52s** with only the existing large-chunk advisory. `env -u DATABASE_URL pnpm run test:ems:unit`: **835 passed, 0 failed**. EMS source coverage passed for **56 jurisdictions**; county identity and routing checks passed for **51 jurisdictions and 3,144 county equivalents**; opening-splash checks passed **16 isolated cases**. National reconciliation passed for **45,580 profiles**, **3,144 counties**, **23 datasets**, and all **14 retained geography research rows delivered**, with **zero authorized county assignments or exception closures**. Project continuity passed for **12 resources and 71 requirements**; coverage regeneration/check passed with fingerprint `e5dd20ea3ab190f8220377a4df309d703ce7b02a3c5947f8a2fda90d09f8e87f`.
- The fresh-build, read-only Chromium cycle passed **98 checks** at **390px and 1440px**. It fetched the compiled geography JSON as **200 application/json**, verified all **14 unique routes and source IDs** in rendered public profiles at both widths, checked that each record remains an unassigned/unclosed candidate, and confirmed source-observation/revision and Discovery-field parity for every route. It also covered public and isolated saved-profile procurement, source context, Discovery and TPS; saved fixtures remained in the temporary browser. No external requests or writes were attempted. The AI-generated Discovery coach response was not invoked; coaching serialization/eligibility is covered by local unit tests, not a live model response.
- The latest local geography follow-up still records **103,846 baseline verified exceptions**. Five additional records were researched, but none closed an exception or was production-verified; no new public-source acquisition or successful national exception reconciliation occurred in this check.
- Production is separate: the public deployment at `https://territory-intelligence-EMS-fire.replit.app` still reports source revision `560c603912477290bbd2d26ca04816254b33363c`, `/api/healthz` **200**, and `/api/readyz` **503**. Read-only production-replica and development metadata show `sessions` and `agency_records` present but all six tables in `lib/db/migrations/reviewed/restore-six-workspace-tables.sql` absent. The readiness probe selects from those six relations, so their absence is sufficient to fail readiness. No migration, production setting change, or publication was performed.
- A restorable production recovery-point identifier/time and a successful restore into a separate approved staging database remain unverified. The user previously reported that PITR history was visible, but no exact point or staging rehearsal receipt is accessible through the authorized agent controls. Neither `ATLAS_PUBLIC_ORIGIN` nor `ATLAS_AGENCY_EDITOR_IDS` appears in the accessible Replit environment-variable surface; deployment-only overrides and owner-approved OIDC identities are not independently verifiable here. The deployment metadata does confirm the public URL above. The conditional migration and publication gates therefore remain blocked; the production database stays untouched.

## December 5 saved source readiness correction

GitHub PR #243, exact head `eb622fe962da2eb3686a71275303dd5ba98e0b47`: Profile presentation run 47562043456 and integration gate 47562043428 passed. The full unit and data suites, typecheck, both production builds, nationwide reconciliation, independent original-value verification, mobile and read-only profile checks, and public/saved evidence parity passed. The public and isolated saved Brevard and Chicago contexts matched at phone and desktop widths; Discovery preserved source IDs and original fields. Zero attempted background writes or external requests were recorded. Nationwide build: 45,580 profiles, 51 jurisdictions, 3,144 county equivalents; 20,650 supplemental rows and 174,315 original typed values independently compared. This is build and representative browser verification, not production or complete upstream source certification. Historical failure 47563361896 was a late draft-status event after merge, not evidence of a new application failure. The main push run 47563370154 must be separately verified. Production recovery remains gated.

## December 5 retained source delivery

Before the coding environment disconnected, the local implementation passed **838 unit tests with zero failures, cancellations or skips**, workspace TypeScript and the production build. The final frontend/catalog build completed in **4 minutes 41 seconds**. The first build caught West Mason Fire's retained `23d16` versus normalized `23D16` comparison. The corrected guard reuses existing native identity rules while retaining source spelling and rejecting different providers, states and namespaces.

The three source validators passed for **45,580 canonical profiles**, **51 state/DC jurisdictions** and **3,144 county equivalents**. Independent reconstruction matched **20,650 original supplemental rows and 174,315 typed scalar values across six families with zero mismatches**. The shared build counted **500,003 source observation associations**, **494,075 distinct source observation revisions**, **555,030 formatted summary associations**, **181,129 metadata associations** and **10,740,373 projected field occurrences**. Summaries and metadata are not extra original records. These registered public projections reported zero unknown populated values and zero unavailable source families during that build.

The six families contain 5,257 enrollment rows, 14,505 historical station rows, 414 secondary practice rows, 88 credential rows, 337 Washington rate rows and 49 Washington contractor relationship rows. Independent value proof covers these six families, not every upstream document or live API.

The environment disconnected before browser verification or a completed GitHub save, then returned with an older filesystem snapshot. The candidate was recovered from retained source text and patches; small missing wiring/test portions were reconstructed. It is **not asserted byte-identical to the unavailable local commit**. Full unit/type/build checks, original value reconciliation and responsive browser checks must therefore certify the recovered revision. Final results are attached to its pull request and merged revision.

The enhanced browser cycle compares original procurement fields and source identities across public Sources, public Discovery and isolated saved Discovery, and compares compact context with saved Visit plan at 390 and 1440 pixels. The main check verifier job was renamed to avoid collision with the required build check named `verify`; all nine verifier tests and configuration assertions passed before disconnection.

Read-only production inspection found source revision `560c603912477290bbd2d26ca04816254b33363c` and readiness HTTP 503. Replit reports the same six missing workspace tables covered by the existing reviewed additive migration. A usable production recovery point and a successful staging restore remain unverified. No production database mutation is included.

Details: [retained intelligence checkpoint](docs/intelligence-source-context-2026-12-05.md).

## December 1 required-check verification

- Added a reusable, manually runnable or callable GitHub Actions workflow that records the full 40-character `main` SHA, queries check runs plus legacy commit statuses only for that exact SHA, then rechecks that `main` has not moved. It does not write repository content, trigger builds, publish or deploy.
- Required contexts are explicit, one per line. The default list (`verify`, `evidence-security`, `governing-requirements`) matches the current job names. A read-only GitHub API snapshot of `main` at `7e48c2214e8c102d0b8aad05cb514bf44f929c80` showed all three completed successfully when inspected; branch protection has no configured required-check list, so the workflow does not assume one.
- Each context is classified as successful, pending, failed, cancelled or missing. The latest attempt wins; skipped checks are treated as missing, not passed. Duplicate names from different workflow runs are reported as ambiguous and unverified. The `main` ref is read again at the end; if it advanced, the result is not current. Failed check output includes its name, summary and GitHub details link; pending, missing, cancelled and unsuccessful outcomes explicitly remain not yet verified.
- `python3 -m unittest scripts.test_verify_main_checks -v`: **9 passed**. Python compilation and `git diff --check`: **passed**. Running without a GitHub token returned an explicit not-verified error and nonzero exit.
- The new workflow itself was not dispatched from this unmerged change. The local tests verify the result classifications and fail-closed report; the existing GitHub API snapshot verifies the actual default check names, but does not claim a run of the new workflow. No push, publication or deployment was performed.

## December 1 safe Git reconciliation

- Reconciled local `main` at `cf2cdf860c434f454287652d7cbdddea67b805d5` with the verified `origin/main` revision `e1c754568b43fd63cf15bc95048406f7ccf6444c`. Before integration, created two local recovery branches and a complete `.git/recovery-snapshots/20261201T050613Z` snapshot of the prior working state.
- Preserved the local nationwide FEMA and provider-profile work while merging upstream clinical/medical-direction, municipal-procurement and related ATLAS changes. Resolved the three documentation/coverage conflicts by combining both sides and regenerating the coverage report. No functional changes were intentionally discarded.
- The rebuilt coverage report contains **45,389** public directory profiles. Compared with the report on upstream `main`, funding-evidence coverage increased **2,176 → 8,440 profiles (+6,264)** across **49 state jurisdictions** and **2,178 counties (+6,454 county/profile associations)**. Funding was the only changed report category; county rows are nonadditive.
- `env -u DATABASE_URL PORT=5173 BASE_PATH=/ pnpm run build`: passed. `env -u DATABASE_URL pnpm run test:ems:unit`: **734 passed, 0 failed**. EMS source coverage passed for **56 jurisdictions**; county identity/routing passed for **51 state/DC areas and 3,144 counties**; national registry integrity passed for **47,671 source records**; clinical contract validation passed for **136 fields, 19 source seeds, 51 jurisdictions, 53 measure families/items, 10 tasks and 27 scenarios**.
- The read-only profile browser regression passed all **60 responsive profile-topic checks**. Coverage regeneration and `--check` passed with fingerprint `d9506f17ab5d7fc16193376504acd9400d631ee45cc435f0ae01bf4d6488809d`; project continuity passed for all **71** stable requirement IDs.
- The local build was run with `DATABASE_URL` unset. No production records were read or changed, and no deployment or publication was performed. GitHub CI and deployed revision are not asserted here.

## December 1 OpenFEMA Assistance to Firefighters Grants mapping

- Retrieved the complete official OpenFEMA public dataset edition for exact `programName = Assistance to Firefighters Grants`: **56,022 unique source records**, FY2005–FY2024, across 56 reported state/territory codes. No credential, private record, customer data or production database was accessed.
- The current 50-state/DC provider catalog contains **55,956** of those records. The build accounts for every in-scope row exactly once: **15,365 attached** to **7,615 unique provider profiles in 49 states**, **1,312 ambiguous**, and **39,279 unmatched**. All ambiguous and unmatched rows remain unattached; the **66** AS/GU/MP/PR/VI records remain retained outside this app's directory scope. Exact same-state name/alias matching is used; common township abbreviations are normalized and collisions are withheld.
- Florida has **895** source rows: **123** attached to **75 profiles**, **12** ambiguous and **760** unmatched. The preview profile for Liberty Fire District renders its OpenFEMA award and direct source link. The source states the named recipient and amount, not the actual seller, item purchased, final expenditure or current equipment. FEMA supplies recipient state but no county/service-area assignment; county placement remains independently sourced.
- Nationwide public `brief.funding` presence rose from **2,535 to 8,439 profiles** (**+5,904 net**). Equipment, supplier and quality coverage remain **44, 23 and 15 profiles** respectively; this grant source does not fill those evidence classes.
- `/data/providers/awards-FL.json` returned **HTTP 200** and decoded as JSON in the Replit development preview. A read-only Chromium check opened the public Liberty Fire District profile at **1366×900** and **390×844**: the award, OpenFEMA citation and equipment-limit caveat were visible, with no horizontal overflow. External HTTPS and Firestore hosts were blocked for the check.
- `pnpm run test:ems:unit`: **726 passed, 0 failed**. `pnpm run typecheck`: passed. `PORT=5173 BASE_PATH=/ pnpm --filter @workspace/ems-territory-intelligence run build`: passed with a non-blocking large JavaScript chunk advisory. The build asserts the AFG source-row partition.
- `python3 scripts/report-project-coverage.py` and `--check`: passed with coverage fingerprint `155efa22299af5900dd9071f9ad7386a675c3b4a9f1c0a1012214e792d090dbb`. Continuity passed for all **71** stable requirement IDs; EMS source coverage passed for **56 jurisdictions**; county identity and routing checks passed for **51 state/DC areas and 3,144 counties**. Source registry JSON, display mapping JSON, Python syntax and `git diff --check` passed.
- This is a nationwide **funding-source increment**, not complete national data mapping. The acquisition leaves held recipient identities and separate equipment, supplier, itemized purchase/delivery, clinical/outcome and other-grant gaps. No PostgreSQL mutation, commit, push, GitHub sync, production release or deployment was performed. The visible development asset is not production verification.

## November 30 nationwide OpenFEMA category-E mapping

- Retrieved the official OpenFEMA Public Assistance version-2 dataset through four bounded public API searches (Fire, EMS, Ambulance and Rescue), category E — Buildings and Equipment. The saved edition has **2,650 source rows across 47 state/territory jurisdictions** and source obligation dates from **1998-12-15 to 2026-11-18**. No credentials, customer records, private notes or production database were accessed.
- The app currently assembles 50 states and DC, not territories. Within that directory scope, the build reconciles **2,534 source rows**, including **2,324 eligible/obligated project versions**. Exact normalized applicant name plus same-state unique canonical profile matching attached **902 observations to 432 profiles in 38 states**. It held **132 ambiguous** and **1,290 unmatched** eligible/obligated rows; **116 territorial rows** remain in the source edition but outside profile routing.
- Preserved the FEMA applicant ID, disaster/project worksheet, version, date, amount, closeout status and applicant geography. FEMA's `county` value is shown only as source-reported applicant jurisdiction. The source explicitly permits partial obligations and negative de-obligations; versions remain separate and are never summed. No itemized device, purchase, spending, supplier, delivery, ownership, current stock, provider service area or clinical result is inferred.
- Added source-to-display tracing to the existing Replit-served provider build and shared `loadDepartmentBrief` path. County placement remains governed by the provider directory, not FEMA's applicant geography. Public and saved-profile components consume the same mapped brief; the signed-in profile UI was not separately exercised. This does not write PostgreSQL or private user data.
- Nationwide `brief.funding` coverage increased **2,176 → 2,535** unique public directory profiles (**+359 net**) while 432 profiles received FEMA observations; the difference reflects profiles that already had funding evidence. Funding presence is not equipment coverage. Equipment stayed at **44 profiles**, named suppliers at **23**, quality at **15**, and reported in-service equipment quantities at **6**.
- The number of counties with any funding-covered profile rose **1,024 → 1,118** (**+94**). Provider funding counts increased in **244 counties**, adding **376 county/profile associations**; county rows are nonadditive. Florida statewide funding coverage rose **26 → 39 profiles**. Six Florida counties gained 13 profile associations. Brevard County (FIPS **12009**) remained at four funding-covered profiles; this acquisition did not add net evidence coverage there.
- The development asset `/data/providers/awards-FL.json` returned **HTTP 200, application/json** with 74 FEMA observations attached to 20 Florida profiles. The built local state summary reports 192 source rows, 174 eligible/obligated, 74 attached, 27 ambiguous and 73 unmatched. This is preview/build verification, not a production request.
- `pnpm run test:ems:unit`: **720 passed, 0 failed**. New tests cover exact same-state matching, ambiguous and wrong-state withholding, eligibility/category restrictions, signed adjustments, version idempotency, FEMA-specific display metadata and completeness of the funding display contract.
- `pnpm run typecheck`: passed. `PORT=5173 BASE_PATH=/ pnpm --filter @workspace/ems-territory-intelligence run build`: passed. The build now asserts each state/DC FEMA source row is counted exactly once and every eligible obligation is classified exactly once as attached, ambiguous or unmatched. The existing large JavaScript chunk advisory remains.
- `python3 scripts/report-project-coverage.py` and `--check`: passed; current coverage fingerprint **947b0c8807db4c26e244d74cd7ee5b7acf5c4daa67d7a601d5fca778fe9d63ab**. EMS source coverage passed for **56 jurisdictions**; county identity and routing checks passed for **51 state/DC scopes and 3,144 counties**. Continuity passed for all **71** requirement IDs; mapping and registry JSON parsing and `git diff --check` passed.
- The screenshot tool displayed the opening splash and did not interact with the intro, so it did **not** verify the profile screen visually. Component metadata tests and the live development JSON asset verified the source details and routing; no real device, GitHub CI, deployed UI or production release is claimed.
- This is **one nationwide funding-source increment, not completion** of the broader request. The filtered source misses applicant names without the four search terms and does not supply equipment inventories, itemized supplier history, clinical outcomes, all grant programs or a complete operating-provider universe. Identity-held and unmatched rows plus equipment/supplier/clinical gaps remain open. No commit, push, production database mutation or publication was performed.

## November 30 manufacturer-neutral equipment evidence priority

- Added a Reports & intelligence queue over the public source-backed equipment observations already assembled to canonical provider profiles. It is ordered AED first, then monitors/defibrillators, mechanical CPR and ventilators, then accessories/supplies; manufacturers do not determine inclusion or ranking. This includes competitor makes as well as ZOLL.
- The production build contains **44 exact provider-profile routes** and **68 evidence records**: AED on 30 profiles, monitors/defibrillators on 21, mechanical CPR on four, ventilators on one and supplies on one. Category counts overlap. The build asserts the queue count equals every assembled profile with equipment evidence.
- Each queue row retains source label/URL/date, record status and reporting context, plus any recorded manufacturer/brand, model, supplier, quantity, owner, maintainer, deployment and approval/purchase/payment/acquisition/lifecycle dates. Records link through the assembler’s canonical profile reference, not names or county guesses. State, directory-county, category and text filters remain distinct from service area.
- Current/in-service, historic, approved and proposed records remain separately labeled. The interface explicitly says this is not a complete inventory, and it does not infer a supplier from a manufacturer, current equipment from a procurement record, or county service area from directory location.
- No new equipment facts were acquired, no profiles were inserted into PostgreSQL, and no production records were accessed or changed. This surfaces the **existing 44-profile evidence subset**, not the missing nationwide inventory, supplier, clinical or funding evidence.
- `pnpm run typecheck`: passed across workspace packages. `pnpm run test:ems:unit`: **712 passed, zero failed, zero skipped**. New queue/service rendering regressions passed, including competitor inclusion, exact profile routing, source status, procurement dates, missing-field honesty and category ordering.
- `PORT=5173 BASE_PATH=/ pnpm --filter @workspace/ems-territory-intelligence run build`: passed. Existing large-chunk advisory remains. Generated `data/providers/equipment-evidence-priority.json` was checked for 44 profiles, 68 records and matching per-category totals; the dev preview returned **200 application/json** with matching counts.
- EMS source coverage passed for **56 jurisdictions**; county identity and routing checks passed for **51 state/DC scopes and 3,144 counties**. `python3 scripts/report-project-coverage.py` and `--check` passed with the reproducible coverage fingerprint `153d37c16c70bf88ab03e02987bf5e9ad0d5a9fad57d6847167674941f4ddc33`. Continuity passed for all **71** stable requirement IDs; `DATA_DISPLAY_MAPPING.json` parses and `git diff --check` passes.
- A local read-only Chromium check opened Reports & intelligence, exercised Florida → Hernando County → monitor → Stryker, and confirmed the result opens Hernando County Fire Rescue’s exact canonical profile route. Layout, controls and page width passed at **1366px** and **390px**; no write or external request was attempted. The component was checked from the app; the screenshot tool itself showed the opening splash / public map rather than Reports.
- Local Git only: `main` is `bdcb72fa47275b978e7405a033aa866ccf6dc8a1`; cached `origin/main` is `0fb973b6dbdf1dc160f78e7993c2ef07ab85442e`, so the local branch is one commit ahead of that cached reference. No fresh fetch was performed. The queue changes are uncommitted; there was no commit, push, GitHub CI run or publication.
- This increment contributes to EQUIPMENT-022/023, EVIDENCE-016, ACQUISITION-017, DISPLAY-040/041/042/044, COVERAGE-058 and VALIDATION-061. Their parent requirements remain **In progress**. Production parity and user validation remain unverified.
## November 30 continued Florida and DC provider mapping

The approved PR #181 is in main at `21354938665e71bde6e0a0d787a0d55beb04ed2f`. Both push workflows passed on that merge. The continuation staged 20 official Florida physician records and mapped 87 new oversight relationships to existing provider profiles. Sixty-four new profiles have a confirmed individual NPI. The 29 unresolved board rows are held. Two sourced FY2025 clinical actuals now render on DC Fire and EMS.

The continuation build reconciled 98 oversight profiles, 74 NPI-linked oversight profiles, and two structured clinical profiles within the same 45,388-profile directory. Production build, 712 unit tests, workspace persistence, source snapshot regeneration, coverage reconciliation and continuity passed. Chromium confirmed public People, Sources and Quality, and saved People & roles at 1366 and 390 pixels. Sources, exact identity joins, limits and the live Replit comparison are in the [clinical checkpoint](docs/clinical-intelligence/2026-11-30-checkpoint.md).

## November 30 Florida medical direction expansion

Seven additional exact Florida EMS license relationships were corroborated against state records. Six of their physicians had exact matching NPPES license and state evidence. The seventh remains resolved through the state medical license with no NPI assigned. The current build has 11 oversight profiles, 10 with a corroborated individual NPI, across 45,388 public profiles. Existing quality figures remain present on 15 profiles and the Austin structured measures remain on one.

Production build, 710 unit tests, workspace persistence, nationwide coverage reconciliation and continuity passed. Chromium verified all seven additional public People views and the existing public and saved clinical batch at 1366px and 390px without horizontal overflow. The [checkpoint](docs/clinical-intelligence/2026-11-30-checkpoint.md) records the medical license identifiers, case counts and prior GitHub workflow runs. PR #181 has since merged into main. Replit publication remains pending.

## November 30 provider clinical intelligence batch

The [clinical checkpoint](docs/clinical-intelligence/2026-11-30-checkpoint.md) lists exact source records, qualified identity joins, initial physical bindings and measured directory denominators. Three Florida license links and one Texas system oversight link were reviewed and integrated. Four Austin observations retain fiscal year, scope and whether they are a clinical outcome or care process. The complete build still contains 45,388 directory profiles and 15 profiles with sourced quality figures. The newly measured oversight count is four profiles, with three distinct physician identities.

Local verification passed for the full build, 709 unit tests, workspace persistence, package contracts, and regenerated provider and station coverage. See the linked checkpoint for release and remaining validation scope.

## November 30 Idaho FY2022–FY2026 vehicle-award mapping

- Acquired the official multi-year Idaho EMSAVE report and parsed **35** vehicle-award rows across FY2022, FY2023, FY2024, FY2025 and FY2026. The pinned PDF and extracted-text fingerprints were verified; all five report tables had expected consecutive row counts.
- Compared all **six** FY2025 report rows against the existing detailed schedule and excluded them as duplicates. Retained **29** distinct rows; individually reviewed **six** source rows against exact existing provider identities. A separate review linked one existing FY2025 Bannock County award without adding a duplicate record.
- Linked rows to Bannock County Ambulance District, Blackfoot Fire Department, Cascade Rural Fire Protection District, Council Valley Ambulance, Garden Valley Fire Protection District and Hagerman Fire Protection District. Added funding evidence to **four** previously unfunded profiles. Twenty-three new rows and 37 FY2025 rows remain candidates.
- Coverage reconciliation: nationwide funding presence **2,172 → 2,176** profiles; Idaho **20 → 24**. Equipment presence stayed **44** nationwide; supplier presence **23** and quality presence **15** did not change. Source rows are awards, not inventory, purchase, payment, supplier or clinical results.
- Source county is rendered as **Award report county** and remains separate from the provider's mapped county, headquarters, station placement and service area. Public and saved profiles share the existing evidence component.
- `pnpm run test:ems:unit`: **707 passed, zero failed**. `pnpm run typecheck`: passed. `pnpm run test:ems-source-coverage`: passed for **56 jurisdictions**. County identity and routing passed for **51 state/DC scopes and 3,144 counties**.
- Frontend production build passed with `DATABASE_URL` unset. Existing large-chunk advisory remains. Coverage report regeneration and `--check`, continuity for all **71** requirement IDs, and `git diff --check` passed.
- `node scripts/check-idaho-multiyear-award-display.mjs`: passed for exact EMS and fire profiles at **1366×900** and **390×844**; amount, row ID, county-source label and no-horizontal-overflow were verified. `node scripts/check-idaho-award-display.mjs`: public and saved award path plus county-to-saved-profile navigation passed at the same widths. Browser checks were local and read-only; no production/customer data or database writes were used.
- Source is bundled in the Replit application build, **not inserted into PostgreSQL**. No Git commit, push, GitHub synchronization or production publication was performed. Local branch remains four commits ahead of its existing `origin/main` tracking reference, with these new edits uncommitted.
- This Idaho award increment does not complete nationwide provider evidence acquisition. Equipment inventories, actual suppliers and last-supplier histories, payment/receiving evidence, clinical outcomes and unresolved identities remain open.

## November 30 Idaho EMSAVE acquisition and provider display

- Actually acquired **50** official FY2025 award rows: six vehicle and 44 equipment awards; the two source sections each total $850,000. The complete document's $1.7 million is not the newly attributed total.
- Individually reviewed **12 observations** attached to **11 existing departments** in **nine primary-location counties**. Attributed award value is **$332,980.84**, representing source awards, not expenditure, delivery or current equipment value. **38 source rows remain unassigned** in the existing state-award review queue.
- National `brief.funding` presence increased from **2,161 to 2,172** profiles. No other national coverage category changed. The prior **10,855 held identities** were not resolved by this cycle.
- Used the existing source-native FDID, canonical profile, state-award and shared public/saved rendering pathways. Added a state-qualified review guard; no new public mutation route, authorization bypass or third profile store.
- `pnpm run test:ems:unit`: **703 passed, zero failed**, including six new acquisition, incomplete-source, exact-identity, reviewed-catalog, shared evidence and no-inventory-inference regressions.
- `pnpm run typecheck`: **passed** across workspace packages. Pinned-PDF/extracted-text import rerun passed with deterministic output.
- `PORT=24938 BASE_PATH=/ pnpm --filter @workspace/ems-territory-intelligence run build`: **passed** on the final mapping/data contract; existing large-chunk warnings remain.
- `python3 scripts/report-project-coverage.py` and `--check`: **passed**, reconciled fingerprint `0916e6f07aabc23e78e2cdde596bfccf168ba3d91471148de3055d647306b8b4`.
- EMS source checks passed for **56 jurisdictions**. County identities and routing passed for **51 state/DC scopes and 3,144 counties**. Continuity passed for all **71 requirement IDs**. `git diff --check`: **passed**.
- `node scripts/check-idaho-award-display.mjs`: **passed** at **1366×900** and **390×844**, opening the public Burley equipment/funding topic and navigating Cassia County → actual saved Burley profile → Equipment. The $6,800 AED project award, source row and award-only interpretation were present in both. No horizontal document overflow or storage-full warning. Tests were anonymous/read-only on loopback development preview, with production hostnames blocked. Screenshots and JSON evidence: `generated-artifacts/idaho-ems-awards/`.
- Managed frontend restarted cleanly; existing API remained running. The separate screenshot tool showed the opening splash only; post-intro display evidence comes from the read-only browser regression, not that splash capture. No real Safari/device test is claimed.
- No PostgreSQL mutation, private history change, Git push or production publication was performed by this cycle. Source-controlled public evidence is bundled and served by Replit; this is **not a database facts import**.
- **Task #65 remains incomplete.** Nationwide acquisition of missing inventories, actual suppliers, receiving/payment records, clinical evidence and held-identity resolution remains substantive unfinished work, not a request for another blanket permission.

## November 30 executed Replit development provider import

- **Actually inserted 34,533 profiles**, starting from zero saved development records, spanning all 50 states plus DC and 3,140 primary-location counties. Held 10,855 identities; 39 extra collision holds were added beyond the earlier source review.
- Complete repeat execution inserted **0**, skipped **34,533**, and left the database count unchanged. Fresh post-import preparation found 0 new eligible profiles, 34,533 duplicates and 10,855 holds.
- Anonymous development API checks verified every imported ID, native evidence key and state/county identity: 70 national pages, 172 GET requests including selected-state and individual-profile checks in all 51 scopes. Private notes/tasks/reviews and internal run metadata were absent.
- Added a development-only, explicitly invoked, hash-pinned operator command; no public route or authorization bypass. Every bounded transaction rechecks all saved identity claims under the existing import advisory lock plus a write lock that also excludes racing manual edits. Existing payloads and history are never updated.
- Real PostgreSQL adapter verification used a session-local temporary fixture table: insertion, retry preservation and rollback passed, with zero real agency writes during that test.
- Fixed optional browser refresh caching so a nationwide backend directory cannot overflow localStorage or evict existing recovery data. Explicit user-save persistence retains its strict failure behavior.
- Final checks passed: **697 unit tests**, workspace/operator TypeScript, web/API production builds and source/county checks. Read-only real-data browsing opened Brevard County's saved-profile links at 1366×900 and 390×844, with no horizontal document overflow or browser-storage warning. The opening video was skipped only in the temporary QA browser.
- Public browsing remains anonymous; anonymous batch creation still returns 401. Production data, authentication membership and publication remain unchanged by this work.
- The prior nationwide source acquisition obligation remains incomplete. Saved identities and existing evidence links are not newly acquired equipment/supplier/funding/clinical observations.

## November 30 canonical county discovery and safe import increment

- Connected the import panel to the canonical county catalog, including NERIS departments and supported state EMS records; retained source, geography, station and billing-identity holds.
- Added direct, uniquely matched saved-profile actions to county cards without requiring saved accounts for public browsing.
- Added import-time server identity/occupied-ID checks inside serialized create-only transactions, plus selected-source revalidation before submission. No database schema or private-read boundary changed.
- Passed **684 unit tests**, workspace TypeScript, web/API production builds, registry/source checks, county identity/routing, coverage freshness and all 71 requirement continuity checks.
- Refreshed the read-only nationwide proposal: **45,388 examined, 34,572 proposed, 10,816 held, zero writes**.
- Refreshed bounded federal defibrillator procurement discovery in 51 scopes: 377 unlinked candidates, all scopes partial. No candidate was promoted to provider equipment, funding or supplier evidence.
- Development health returned 200 and anonymous batch creation returned 401. No production database mutation, Git push or publication performed.
- Existing read-only responsive regression passed all 60 topic checks and public county/profile, sourced evidence, district-route and interstate-station-parent checks. Authorized database insertion was not executed.
- Scope and remaining work: `research/provider-discovery-integration.md`. Nationwide acquisition and the actual authorized import remain incomplete.

## November 30 safe Git merge repair

- Preserved the pre-repair history in a verified Git bundle and recovery branch, plus the conflicted index, working files, merge metadata and staged/unstaged patches in the ignored recovery directory.
- Combined local public identity/import preparation and NERIS activity/capability support with upstream billing links, office evidence, reviewed Ohio identities, interstate station navigation and mobile label fixes. Both validation histories were retained.
- Regenerated the coverage report from the combined production build rather than selecting either conflicted report. It contains 45,388 canonical profiles after upstream identity reconciliation; legacy source routes remain supported.
- Passed 678 unit tests, workspace TypeScript, web/API production builds, national registry integrity, EMS source coverage, county identities/routing, coverage freshness, all 71 requirement continuity checks and Git whitespace checks.
- No production database access, provider import or publication was performed. Git synchronization is separate from production release verification.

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
## Backend to display audit · November 29, 2026

The audit started at main revision 1fb3fe8 and inspected the production directory, source snapshots, Express routes and rendered profile paths.

| Level | Backend path and join | Observed result |
|---|---|---|
| State | Census boundary state codes, built state directory and state coverage shard. FEMA risk records roll up only when the state county set and source edition are complete. | All 51 state and DC shards reconcile with their built profile records. |
| County | Five digit Census county FIPS joins geography, county coverage and FEMA context. Directory affiliation, station location and headquarters have different source roles. | All 3,144 display rollups reconcile with profile presence for twelve shared categories. The live Florida FEMA API returned 67 distinct county FIPS, including Brevard 12009. |
| Provider | Reviewed state and federal identifiers lead to the canonical brief. USFA, NERIS, state rosters, grants, the HHS Medicaid files and CMS snapshots remain separately attributed. | 45,388 resolvable public profile routes. Every route passed the build's source and destination checks. Browser confirmation is representative. |
| Saved workspace | The Express agency and source snapshot routes use state and exact agency identity. Snapshot reads require workspace access and the original source binding. | Public health and state directory endpoints answered on Replit. Workspace permission behavior was tested in GitHub's isolated database. This audit did not read production private records. |

### Defects corrected

- The public Claims tab previously computed its own billing NPI list and omitted 279 billing crosswalk entries across 31 states. Of those profiles, 178 have retained Medicare service rows and 129 have Medicaid history. Public Claims and saved Financial Intelligence now use the department brief's resolved billing identifiers. The matching rule also checks ambiguity on both sides, including second agencies that match more than one NPI. The production dataset kept the same 280 links and all evidence counts. The live CMS API returned three 2024 rows for Northshore Fire Protection District’s NPI 1730249640 and explicitly reported no denial rate.
- The county station map used the station county's state to construct the parent profile route. The build includes 77 entries whose reported address state and parent state differ. Of those, 62 have a county FIPS and a resolvable parent across 29 county views in 20 states. The map now opens the correct parent state, and the map and station directory use that state's catalog when filtering by provider type. Station county membership remains tied to the reported point. The other 15 cross-state entries lack a county FIPS.
- The Sources tab now lists reconciled station directories, office and service-area sources. County coverage copy explains its documented associations and state coverage includes profiles awaiting county placement. Missing coverage exports report unavailable.
- The coverage checker now compares the per-area exports used by the browser with independently tallied built profile facts. These tables count profiles with evidence. They are not sums of spending or clinical performance.

### Limits and verification

Equipment evidence is present on 44 profiles across 18 states, clinical measures on 15 profiles across seven states, funding on 2,161 profiles across 48 states, Medicare service evidence on 5,102 profiles and Medicaid on 4,236. The payer denial coverage figure is three profiles with a named payer observation. These measures reflect the shipped snapshot. Production workspace coverage, complete physical headquarters verification and current nationwide source coverage remain open.

Workspace type checking, 656 unit tests, the production frontend build, all-area coverage reconciliation and the responsive suite were run locally. The rendered regression checks Northshore’s billing data, the Connecticut map pin for station FD36047462S005, its New York parent and the existing phone and desktop profile pathways. No database migration was required.

The Northshore Medicare panel also rendered the exact NPI once in a saved profile loaded from an isolated local fixture with server writes blocked. [Profile presentation](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46318399186) passed both verify and evidence security on code revision f4c1038. [Project continuity](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46318399219) passed. The live Ohio directory still returned both Clearcreek source rows during the audit, confirming it serves an older release.

## County and identity reconciliation · November 29, 2026

Baseline revision: edb7ea5. Nationwide production build covered all 50 states, Washington, DC and all 3,144 Census county equivalents.

| Measure | Baseline | Reconciled |
|---|---:|---:|
| Supported public source routes | 70,361 | 70,361 |
| Distinct public directory profiles | 45,441 | 45,388 |
| Profiles with documented county associations | 45,117 | 45,119 |
| Profiles with no county candidate | 297 | 242 |
| Profiles with conflicting county candidates only | 27 | 27 |
| Provider directory map points | 38,412 | 38,412 |

- The build verifies 53 Ohio state agency codes against both retained source names and the chosen federal identifier. Fifty-one link to USFA fire departments by corresponding IDs and reviewed operating names. Fayette County EMS and Newport EMS link to existing NPPES routes using corroborated operating names and municipalities. The two Oakwood fire departments stay independent. Bluffton Fire and Bluffton EMS also remain separate.
- The originally published Ohio EMS source roster and retained federal names are the identity checks. The 53 older provider URLs remain supported through canonical routing. No registry entry was removed. A state roster county prefix alone is insufficient for a map point or physical headquarters claim.
- Clearcreek’s station list includes headquarters at Station 24 and distinguishes it from Station 21. Morrow County EMS adds five published station addresses, its office contact and Morrow County service coverage. Fayette County adds the EMS director and department office from the county site. Hays County ESD 9 adds its confirmed service association, published district office and office telephone. The Texas roster mailing address is still available.
- Workspace typecheck, production frontend build, all 655 EMS unit checks, the continuity checker and the nationwide coverage comparison passed. Rendered checks followed all four changed example routes to their correct profile pages and found the expected data inline. No database migration was needed.
- Chromium also opened the Warren, Fayette, Morrow and Hays county directories and searched by the relevant roster or license ID. Each query returned exactly one correct profile on both desktop and phone. The full responsive profile suite passed all 60 checks and the four new district route checks.
- GitHub verified code revision 0efd593. [Profile presentation](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46316811538) passed both verify and evidence security. [Project continuity](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46316811567) passed the governing requirements check.
- The live Replit Ohio shard still had separate Clearcreek state-roster and USFA directory rows when checked. This release is validated against the built GitHub source. Replit publication and its parity check are separate.

## Mobile map label regression — 2026-11-29

Profile presentation [#449](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46313977554) on `1778be5` passed the nationwide report reconciliation, procurement parity, security, unit tests, typecheck, production builds and responsive profile checks. The remaining failure was the 320×568 mobile map label readability check. The logged map frame decreased from 295.25px in the last passing run to 289.25px. The previous fixed 26-unit SVG font had insufficient margin for the actual screen scale.

The home map now measures its rendered SVG transformation and uses a 9 CSS-pixel phone-label floor, retaining the existing 26-unit minimum, desktop sizing and geometry. ResizeObserver and viewport resize handling keep the labels synchronized with the rendered frame. The browser regression retains its 8.5 CSS-pixel threshold, verifies labels actually exist, and logs per-viewport minimum sizes. No tests, provider data or permission checks were removed. Full CI on the corrective revision must be observed before marking the repair verified; production publication is outside this change.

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


## December 10 retained-source remediation: Missouri reported service classification

- Exact starting main: `ec9b899654dd7ff8a0d53d02b5f251f36d71e02f`; PR #376 governing instructions present. Current-main native contracts, continuity and evidence-security passed at inspection; profile verify and PR #375 merged candidate replay were in progress. Earlier PR #375 profile browser failure was missing Ubuntu font packages (exit 100); PR #376 browser installation passed on the same runner image. Earlier candidate replay stopped at nonphone_app_checks; underlying detailed logs remain runner-local, so no root cause or candidate promotion is asserted. The latest accessible earlier full build receipt (merge test `1c076558a49a7997a9141f2419d19e310090e2ea`) evaluated 45,580 profiles, 51 jurisdictions, 3,144 counties, 890 inventory files, 505 observed build reads and 385 without observed build reads; 10,764,381 registered occurrences and zero unmapped occurrences. Those are historical exact-build observations, not live production or complete utilization proof.
- Retained source: 281 Missouri credentials dated 2026-12-02 (219 ground, 50 EMRA, 12 air). Earlier independent validation accounted for all 281 original records, 193 without provider routes (88 linked rows). The existing credential association and hold rules are unchanged. Previously the shared service classification did not consume those accepted records. The correction feeds exact already-linked ground and EMRA rows through the existing classification and population build, public/saved Operations and overview. Ground contributes reported Transport only; EMRA adds original classification without assigning clinical or transport level. No new identity, county assignment, active status, equipment ownership, procurement or clinical inference. Held records remain held.
- Independent verifier reconstructs native source values and accepted route membership across the entire exported population; it reports linked and held rows, profiles, county associations and incremental reported transport/source-classification coverage. Four isolated Node logic tests passed before submission. Exact-head full build, source conservation, renderer and rollup verification remain pending; no production changes or new acquisition. Do not report the historical 88 linked rows as newly verified output. Next: inspect exact CI outputs and disposition all remaining source-consumer gaps with original evidence; preserve pending candidate replay and production gates.


## December 14: original historical station provider and Discovery delivery

Baseline main cfc0f3a (PR #429) provides the exact canonical route filter but no frontend consumer. This increment connects that filter to the existing shared StationContactHistory used by public and saved profiles, and to Discovery using its already verified provider reference. Identity-only rows remain outside compact operational measurements. Original source values, missing/zero/negative distinctions, dates, basis, source link and identity role are preserved. No provider, FDID, NPI, geographic, billing, equipment or active opportunity promotion. Historical observations are not present fleet or staff counts. No production write or acquisition. Added focused route/renderer/Discovery tests and actual native identity-only browser verification at 390 and 1440 pixels. Exact-head build, test and browser execution remain pending; no national coverage delta, new association count or production certification is claimed.


## December 14: retained national reciprocal billing candidate recovery

Baseline main 54bef29 (PR #430) passed four main workflows. Reuse the independently retained 307-pair native identity archive and the existing canonical billing-link build path. Added strict source identity, unique donor, county, payer-scope and existing-relationship vetoes; retained a decision per pair and separate held candidates; original payer observations stay at NPI grain. Added direct public/saved Claims delivery, focused tests and independent verification against original archive, payer shards and actual built route membership. No new source acquisition, provider merges, operating authority, production write or fabricated counts. Actual recovered relationships, regenerated coverage and final-head CI must be measured before integration.


## December 14 national native evidence continuation

The exact PR #431 billing verification processed 307 previously retained native identity pairs: 207 existing, 78 no payer, 15 conflicts, five name-scope reviews and two unconfirmed counties; zero new relationships. The verified source ledger has 10,562 retained NPIs, 5,808 linked and 4,754 unlinked. Expand original reciprocal native proof over all retained original location statuses, and disposition every held payer NPI outside the prior cohort. The expanded research replay does not authorize automatic attachment. Independently connect the original identity-only station observations to the existing shared source projection, preparation and coaching while preserving compact measured rows, native zero and negative values and explicit missing fields. Never infer fleet, staffing, equipment, or purchasing authority. Require exact nationwide source and typed-value validation, measured research results, final-head and current-main checks. Production remains unverified.


## December 14 existing-data mapping completion increment

The user-authorized mapping-first directive takes priority over broad acquisition and unrelated features. Baseline main f96a287: 45,581 profiles, 51 jurisdictions, 3,144 counties; 1,406 registered provider field pathways, 1,066 observed, 340 unobserved; 508 of 894 retained files with observed build reads; 103,705 held relationships. This increment addresses the 178 independent federal field pathways with original values outside provider projection: existing national/state/county funding consumers now expose every registered original retained scalar with original array positions, null/empty/zero distinctions, lazy expansion and pagination. Reuse the existing allowlist and retained selectors; do not attach independent geography to provider records. Exact built-edition projection and source-scope verification is integrated into the existing source-destination report. Actual closure counts, final-head CI, broader file/consumer/API/database disposition and deployed verification remain pending. No new source acquisition, provider identity promotion or commercial calculation changes.


## December 14 mapping-first account research delivery

User-authorized development direction: map retained source intelligence into existing functional consumers; Territory Managers confirm or correct real-world facts. Do not introduce additional independent data certification frameworks. Preserve ordinary software correctness, security and existing repository gates. The exact main 1f9c35b worklist contains 12,666 held records with candidate routes, 15,396 distinct source-to-candidate associations and 11,922 candidate accounts across 51 jurisdictions. Previously these candidate routes did not reach the account-level source/functional context. This increment introduces a separate compressed state research projection of original retained rows and connects it to public/saved account preparation, applicable source sections, Discovery and coaching. Unresolved candidates never enter linked observations, commercial scoring, counts or geography. Also connect the existing registry-reported and accepted mapped addresses to their registered fields without changing coordinate assignment. Actual new build measurements and workflow results remain pending. The 145 source-specific pathways, 386 retained file dispositions and other full-stack mapping gaps remain open except for measured closures. No source acquisition or identity promotion.


## December 14 shared nationwide service classification consumers

Apply the user-authorized optimized mapping-first directive. Extend the existing post-credential-merge canonical service classification to every generated state directory row and publish the same segmentation rollups as national and state/county frontend assets. Public and area directory filters use exact reported clinical/transport pairings; fire-with-reported-medical, combined directory kind, no-medical, conflicting and no-source cases remain distinct. Geographic intelligence exposes the same reported counts, including unknown classifications; missing legacy payloads are not source-reported unknowns. No new source acquisition, invented classifications, provider identity changes, county reassignment, commercial scoring or independent data certification framework. Focused software regression checks cover directory/rollup parity. Prior baseline 1f9c35b showed 32,568 clinical unreported, 33,705 transport unreported and 29,042 without a recognized classification observation; those source recovery obligations remain open, along with public-to-working-account calculations, remaining field/source/API/database mapping and production deployment. Exact new build measurements pending.


## December 14 shared service delivery repair and functional context

Main fc6550b built successfully but the existing eligibility coverage report rejected the changed directory input hashes. Preserve the original directory asset byte contract and publish the exact same source-reported classifications in a separate state-scoped canonical route edition. Classification-aware directory and provider source consumers join only the complete matching edition; failures remain explicitly unavailable. Preserve the existing coverage checks and compare the new asset against the existing canonical population and geographic rollups. Connect original dated service designations to shared source context, Discovery, pre-call research and field coaching without changing canonical source counts, authority, commercial scores or source classifications. No acquisition or additional certification initiative. Exact-head checks and deployed delivery remain pending. Continue with actual source classification recovery and public-to-working-account calculation inputs.


## December 16 source-backed grant consumer correction

Candidate PR #450 reviewed the existing OpenFEMA AFG source-to-consumer path at main `8d24484770e61096ba05ebbcfea1401aabddffc5`. A positive `grantStatus.afgAwarded` flag was used by multiple provider and commercial consumers without consistently requiring mapped federal grant evidence. The candidate adds shared non-model evidence gates and applies them to grant totals, filters, provider cards, profile/purchasing and discovery language, and the PulseIQ grant factor and explanation. Missing or model-only evidence remains unknown. The direct OpenFEMA response remains a separately sourced record stream.

The first candidate revision exposed two existing telemetry tests that still needed `hasMappedFactSource`; the import was restored. Corrected code head `43bb579f6ba8c250e12060ac2e4d969e9e41757d` passed all applicable PR workflows:

- [Profile presentation](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/49846530195): success; 1,121 unit tests passed, production frontend build, responsive read-only profile checks, and public/isolated saved procurement parity.
- [Project continuity](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/49846531113): success.
- [Verify remaining documentary source lineage](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/49846530183): success across current map/consumer and retained NPPES, historical, Overture, registry, NERIS and federal replays.
- [Repository integration gate](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/49846530619): success.

No merge, production publication, database migration or production write was performed. Replit/live release parity remains a separate check.

## December 16 USFA operational source-to-consumer candidate

At base `72d2d2751801b5c69365406e485ce48f392f91e3`, `python3 scripts/data/build_usfa_profile_operations.py --verify` passed for 26,892 exact original records. Independent enumeration of the retained compressed source returned 161,346 populated six-field measurements, and comparison against the prior successful completion matrix found 26,892 of 26,892 matching canonical routes. Focused projection and working-account tests (37/37) and workspace type checks passed. The full EMS unit suite, including both new regressions, passed 1,123/1,123. Native zero counts, source date, source URL, scope, metric recognition, cross-provider isolation and EMS/related-evidence product gates are checked by the added regressions. National build/receipt validation and exact-head GitHub workflows are not yet certified. No production or database changes.

The first local production bundle generated all 51 state/DC receipts. An independent exact comparison verified 161,346 source values at all 26,892 USFA canonical provider routes, including 85,591 original reported zeros. Its final national assembly exhausted the approximately 2 GiB default V8 heap; no validation assertion was bypassed. The isolated provider catalog worker now permits a 4 GiB heap, without changing API server memory, source validation or data retention. Re-run the full bundle and exact-head workflows before approving this candidate. Local API bundle and all 365 Python data tests passed after using the pinned test dependency.

## December 16 geographic native operational consumer candidate

Base 2739ffb05a73a755752f31c3416b7b81d5216352. The existing national source validator is extended to replay every native USFA row against the generated operational reconciliation assets and compare department-level source values, accepted county membership and exact state/national totals. Focused tests cover zero, null, source edition, duplicate and cross-provider rejection, state/county selection, cached service asset completeness, classification summary consistency, source-reported unknown versus unavailable, and rendered direct-profile parity. Initial five focused geographic tests passed locally; final code, full national build and exact-head CI remain pending. No publication or production data mutation.


## December 16 Ohio agency clinical scope candidate

Baseline 4b0271e67495f1e07dd2793ee96262d90f14bc20, artifact 17062911972. Native source: 1,520 agency rows, 952 eligible Paramedic/EMT. Local node source-to-profile/filters regression passed; six rendered classification tests passed; seven independent Python service segmentation tests passed; full local 1,138-test suite passed. The first typecheck identified a test fixture typing issue; repaired fixture and application typecheck passed; other workspace projects had passed. Production-style national Vite build started with PORT=5173 BASE_PATH=/ and exact pinned dependencies. National result, final revision CI and production delivery are separate pending gates. No unsupported transport or license inferred, no production mutation.

### December 17 retained organization and Discovery integration (candidate)

Baseline `ed39f8b3776e4490d49f1c6ad99a42dc4055e3f9`. Local focused Node tests (54/54) pass with retained source data and installed test dependencies. Actual checksum-pinned archive adapter replay: 19,567 NPPES organization records, 25,061 original taxonomy entries, 19,567 last-update dates, 7,555 other-name/type pairs, 51 US jurisdictions. Existing held ledger has 9,554 unresolved NPI contact identities (8,929 county scope, 625 state-only), remaining 10,013 source records already linked. No new provider relationship or service conclusion. Discovery selection and bounded serialization tests preserve exact identifiers, typed warranty values and prior context limitations. Project continuity check passed. See [checkpoint](docs/retained-integration-execution-20261217.md). Full frozen-lockfile CI, national build/coverage, rendered delivery and production publication are pending.


December 17 portfolio candidate (base e045171c152c6a3573c4158d5565ebc9787f1261): 41 focused local tests passed. Scope: exact document search/filter and rendered source values, original purchasing authority and lifecycle context, evidence separation, unchanged installed-asset counts. National population-wide validation and exact-head workflows pending; no production change.


December 17 documentary funding/procurement candidate: verified main b80d4e6 (PR #475) artifact 17164208255. Local 67 focused tests pass; typecheck passes; 87 original source rows across 71 retained typed entries match independently reconstructed registered-field digests. Full national generated validation / exact-head CI pending; no production mutation.

December 17 municipal leadership candidate (base `477966c927a7a938ea5a16610bbf752b3e70c879`): isolated `node --test artifacts/ems-territory-intelligence/src/data/providerLeadership.test.ts` passed **2/2** on the fetched exact retained JSON and candidate adapter/helper. Verified 28 named contacts, four office channels, five pre-existing native keys and one corroborating URL; exact original roles/source dates/professional contact fields and authority/validation limitations. JSON registry parses. Full repo checkout failed trusted TLS verification; full local build and rendered test not run locally. Added canonical/UI/functional/Discovery regression to standard CI. National generated coverage and exact-head CI remain pending; production unchanged.

December 17 station candidate, base 477966c: isolated Node 24 `node --test scripts/test-map-provider-source-coverage.mjs artifacts/ems-territory-intelligence/src/services/providerStationDirectoryDelivery.test.ts` passed 2/2. Audit duplicate lexical declarations removed; exact observation deduplication handles canonical plural, singular alias, empty plural and differing original editions; full rendered regression included in standard CI. Historical snapshot not regenerated locally; full national coverage and runtime delivery remain unverified.

December 17 exact-head 15f4fdd: integration-base, governing requirements and isolated evidence-security checks passed. Profile unit test found missing explicit React in ProviderPublicSources server rendering; add the import and use shared station-directory selection in the public station profile. Rerun exact-head CI before integration; no production change.

December 17 PR #477 merged main 5411ad7: all four exact pull-request and all four main-push workflows succeeded. Generated artifact 17174036063 reports 45,581 profiles, 51 jurisdictions, 3,144 county equivalents, 12,003,488 mapped occurrences, 1,105 of 1,425 observed pathways, zero unknown paths and 103,444 held relationships. New municipal adapter isolated Node 24 source replay passed 3/3; exact canonical, rendered, geographic and functional regression added. Station activity/partial-context scope regression added. Full candidate build and rendered verification pending CI; no production mutation.

## December 17 private snapshot delivery and exact account scope

December 17 PR #478 (dadd5f41d49bceab53377df7ef041688b8db0f32) passed all four exact-head workflows and merged as 2f9e38733145e03116d0e349ca176d122de60bbc; all four main push workflows also passed. Generated PR artifact 17174593099: 45,581 profiles, 51 jurisdictions, 3,144 counties, 1,453 defined / 1,133 observed paths, 12,003,572 mapped occurrences (28 new observed fields and 84 occurrences); unchanged 103,444 held records; one retained research file pending. This candidate repairs duplicate private snapshot consumers and conflicting cross-namespace account selection. Exact native primary key in existing private snapshot GET and historical revision prevents stale account reassignment from returning rows to the wrong profile; existing backend role checks and POST binding/revision remain unchanged. All six stored snapshot kinds are centrally routed to saved functional sections and public-linked authorized sections/Sources once per view. Public station reporting period is visible. Earlier isolated Node 24 destination and response identity tests passed 2/2 before workspace interruption; reconstructed candidate awaits exact-head full unit, build, disposable database integration and rendered gates. No production data, schema or permissions changed; no new source acquisition.

## December 19 · Geographic service navigation

Against the retained 45,581-profile catalog, replayed each of 45 summary criteria across 3,196 geographic scopes using serviceMetrics and matchesDirectoryServiceFilter. All 143,820 counts and member comparisons agreed. EMS and All returned the same 3,296 linked ALS transport profiles, including 2,239 categorized as Fire. Brevard returned seven, with four primary points in the county. A local Chromium preview tested the summary, EMS, parent station view and map at 320, 390, 768 and 1366 pixels. Added the route and map checks to scripts/check-profile-redesign.mjs. The local node scripts/test-ems-unit.mjs run passed 1,200 tests. Source evidence, provider counts and database contents are unchanged. These results do not certify a deployed release.

## Retained roster and account review · 2026-12-19

Local comparison against the retained directory found 289 roster links and 111 exact rate references. Five nonunique or inconsistent links were withheld. The EMS suite passed 1,206 tests and the Python data suite passed 381. API compilation, TypeScript, source coverage, style ownership and the standalone roster browser checks at 390 and 1366 pixels passed. A static scan linked 49 of 60 endpoint definitions to possible consumers, 13 of 15 tables to named imports and 44 of 97 columns to explicit property access. Remaining fields may use whole-row reads or indirect access. The historical replay comparison matched 109 documentary paths by size and digest alongside 98 TIGER checks at baseline dc3d2ec. Changed inputs stay unresolved. This does not certify live delivery, current authority, database behavior or commercial completeness.

The local production build completed in 14m 17s. The directory coverage check reproduced the committed report. Independent reconstruction matched 45,581 providers, 46,675 county memberships, 51 jurisdictions and all 3,144 county summaries. New links by state were MT 46, ME 75, CT 32, ND 46, VT 31 and IN 59. Of 289 changed profiles, 170 previously lacked a designation, 97 gained a first clinical level and 144 gained a first transport designation. These groups overlap. Palermo Volunteer Fire Department in Maine now shows both the state license and the conflicting NERIS statement. The local review retains 136 conflicts, 28,576 profiles without a designation and 269 without a supported county.

All 103,444 baseline held dataset and record IDs matched unchanged statuses in the generated national reconciliation records. Of those, 102,592 also matched state scope files. The other 852 billing records lack supported geography. Provider association remains open. Comparing the local population with the dc3d2ec vendor rollups passed 12,784 product and geography calculations. This check covers recorded observations only.

The loopback production preview passed the mobile field suite, 64 public topic views, 60 responsive checks, four-family TPS preparation and draft recovery, cross-state station navigation and the Brevard ALS transport cohort. Roster panels also passed 18 isolated mobile and desktop checks. The preview build started before the separate state-office label change, which passed source coverage and type checks. The CI-only database tests and release checks remain pending. Live readiness probes returned HTTP 200 while the revision endpoint reported 3acbb0f9701afa42754245097fbc403caf9db104.

## Roster navigation and identity recovery · 2026-12-19

Cross-checking against the prior directory found 115 more unique retained roster matches, including 44 standalone NERIS identities. A comparison of the classifier with the prior edition identified 45 previously unclassified profiles. Five local roster tests passed. Full-build and live verification remain separate.

## Department field review · 2026-12-19

Local tests passed for 1,210 cases in the EMS suite. Chromium component tests at 390 and 1366 pixels covered CT, Brevard County and national to Florida navigation. CT credential 0024SR opened the Chaplin NERIS route. Simulated billing failure preserved equipment filtering. The 51 prior state directory files contained 5,339 departments with positive Medicare transport billing evidence. This figure measures billing evidence, not service status.

## December 19, 2026 • Retained mapping and commercial recovery

Compared with the merged #520 tree, the local provider build preserves existing service observations and AFG links. The build gained 27 roster observations across six states. Sixteen profiles gained their first service report, six gained their first clinical level and seven gained their first transport designation. These subsets overlap. The national reconciliation now holds 103,353 relationships, down by 91 historical award rows across 46 routes. Profiles with funding increased from 8,502 to 8,544.

The additive location check and primary map consumption verifier counted 31,462 usable locations across the fixed 46,791 records, with 138 county conflicts still withheld. The directory has 38,564 points across 45,581 profiles. County assignments remained unchanged. No secondary practice, historical site or billing designation was promoted.

Local validation included TypeScript, the provider build, the current client rebuilt with those provider assets, 1,219 application tests, 386 data tests, report regeneration and checks, national reconciliation, clinical linkage and the independent native roster check. A local browser exercised Department field review at 1366 and 390 pixels, national and county coverage, Montana service filters, Kansas approximate location, Alaska and Mississippi related sites and a saved-account TPS draft without saving changes. A disposable PostgreSQL 17 instance provisioned all 15 tables. The equipment route rejected invalid dates and quantities, unauthorized submissions and conflicting retries, enforced independent review and persisted the accepted record.

Across 8,575 profiles carrying equipment, funding or purchasing flags, the local commercial check traced 35,725 account evidence events to Discovery and coaching and checked source identifiers in the draft data used by TPS. All profiles returned evidence. Nineteen procurement flags reflected project summaries without a separate procurement observation. All 19 had a product project in TPS and were excluded from direct transaction counts.

GitHub verification for this increment, synchronization of the existing Replit workspace and production workflow certification remain open. The live coverage URL returned the application HTML on revision fc01024c5d00fe2ff3a1b5c9dac886b8b3333919.

## Retained NPPES profile timestamp

Two independent loads of the same Oregon profile produced different public field digests because the registry conversion used the current clock for a monthly release label. Passing the retained NPPES staging timestamp, consistent with national registry import, produced byte-identical public projections on repeat loads. The national assembler checks both the release label and staging timestamp for each NPPES profile. This changes provenance only. An NPI remains a billing identity.

On the preceding #521 tree, the build checked 45,581 public and supplemental commercial routes, 17,829 funding records and 42,633 service capabilities. Independent arithmetic reconciled 13,752,443 field occurrences across 51 jurisdictions and 3,144 counties. A live browser check followed Oregon to Umatilla County, a linked billing profile and Discovery. The live schedule did not supply clinical level or transport authority.

## Provider evidence integration · 2026-12-20

The local Vite production build processed 45,581 profiles across all states and DC. The national department workflow replay checked 182,324 product plans, 22,365 reported observations and 5,339 billing profiles. Dated Texas provider licenses added 685 observations without assigning clinical or transport scope. Eight additional agency roster links preserved unit identifiers and legal suffixes. The resulting gaps are 27,901 profiles without designations, 32,426 without clinical levels, 32,921 without transport designations, 266 without county placement and 103,173 held relationships.

Billing matches include 3,868 profiles with historical ALS codes and 4,657 with BLS codes. These overlap. Of those with either tier, 4,275 lacked a clinical designation. The local desktop Texas review and mobile Brevard County review rendered both filters and opened department profiles. Three Texas address matches provide navigation context only. The full unit suites passed 1,222 application checks and 386 Python checks. Production at cabb1333 remained a separate revision during testing. Local replay cannot certify live database persistence or field accuracy.

## County roster integration · 2026-12-20

Local Vite build, 1,224 application tests, 386 Python tests, national service segmentation, coverage checks and department workflows passed. All 45,581 profiles produced four product plans each. Exact addresses and expanded organization names matched Kentucky licenses 1428 and 1118. Both added ALS, BLS and transport evidence. The national replay leaves 27,899 missing service designations, 32,424 missing clinical levels and 32,919 missing transport designations.

Local Chromium opened Shelby County EMS from statewide and county searches. At 1,366 px, the Capitol Planning Region showed 19 linked rows across pagination. At 390 px, Cass County showed five. The filters remained within the available width. These are directory groupings only. Production publication was not tested for this patch.

## Department incident review · 2026-12-20

TypeScript, 1,225 application tests and 386 Python tests passed locally. The national department replay compared 45,581 profiles with reconciliation records across 51 jurisdictions. All 18,711 matched incident pairs agreed, including 839 reported zeros. Of 17,872 positive rescue and EMS rows, 8,224 lacked a service designation. The replay excluded 2,986 held incident identities and exercised 182,324 product plans. This does not certify production or establish current capabilities.

## Department award review · 2026-12-20

Local application tests (1,226) and TypeScript passed. A separate client build against retained provider snapshots matched 17,770 transactions to 8,507 profiles. It preserved 48 negative amounts, 42 zero amounts and 2,254 project descriptions. Chromium verified Florida filters at 1,366 px, including negative adjustments, and a Brevard County search at 390 px. Three of 23 county profiles had awards. The expanded record showed the source amount to the cent. The national CI replay now compares all state award rows with the matching profile key. Live publication remains separate.

## Roster operating names · 2026-12-20

The retained comparison against 295bd80 identified 22 unique operating names and six more Connecticut name matches. The preliminary comparison projects 27 additional profiles with designations, 21 with clinical levels and 21 with transport scope. These groups overlap. National verification independently reconstructs each type 3 match from the pinned report and checks the published alias and designation. The department workflow replay checks the same identity in TPS, Discovery and coaching.

## County directory and coverage follow-up · 2026-12-20

The source tree of d117de7 matches #527 (6a458e8). A separate build of the original directory reproduced both report candidates from Actions run 50656001923 byte for byte. The funding count rose from 8,611 to 8,612 in the current source data, with the difference confined to Vermont 50021.

The previous work note did not preserve route IDs. Comparing the 266 unassigned profiles with retained Census address ranges yielded four NPPES records with matching normalized full street, city and state and no conflicting county. The directory now includes Delano Ambulance Service (1902077860, Kern 06029), Alvo Rescue Squad (1851467989, Cass 31025), Southeastern Hardin Ambulance District (1679624480, Hardin 39065) and Dakota Valley Fire District (1518473529, Union 46127). ZIP differences remain visible for three. The comparison of all 45,581 directory records found only these four changes. The 38,564 points and original source addresses were unchanged. Directory placement rose from 45,315 to 45,319, leaving 262 without placement, including 27 with conflicting counties.

Local checks passed for pnpm run typecheck, 1,232 application tests, 387 Python data tests, county identities and routing (51 jurisdictions and 3,144 county equivalents), and the Vite production build. Regenerated both JSON reports with scripts/report-project-coverage.py and scripts/report-intelligence-coverage.py and passed both --check runs. The department workflow replay covered 45,581 profiles and 182,324 product plans. A local Chromium preview verified the four profile breadcrumbs, county destinations and discrepancy notes at 390 and 1366 pixels. No production verification or publication is included.

## API startup and deployment diagnostics · 2026-12-20

With a loopback-only unavailable PostgreSQL fixture, the original production API returned 500 at /api and /api/healthz when a session cookie or bearer token was supplied. The revised API passed 36 GET and HEAD combinations across six paths and three credential cases. Public liveness returned 200, readiness returned 503 and an anonymous private pipeline request returned 401. The compiled API accepted connections after 0.106 seconds median across three local cold starts. All eight simultaneous probes on each run returned 200 after application initialization. Missing database configuration terminated startup. These are local measurements.

The failed build log ended after Vite completion, with no visible exit code. A local copy of the dependency cache completed the configured prune. The cause of the failed publish remains unverified. No publish, restart or production database change was performed.

### Provider account review · supplemental evidence

Three focused Node checks passed with extracted source helpers for scope, retained zero, case counts and purchase timing. The national check now loads supplemental evidence and requires station, enrollment, staffing and incident delivery through Discovery, coaching and TPS preparation. Full build and live delivery require separate verification.

### Historical station headquarters reconciliation

Focused Node tests for historical phone matching and unique headquarters passed. A preflight using the retained national USFA registry and HIFLD archive identified 135 possible links before competing NERIS and USFA child-site checks. The authoritative count is historicalHeadquartersLines in the built department workflow report. Validate every new association independently from the original records in validate_national_reconciliation.py. No production inspection or database writes.

## Deployment build diagnosis · 2026-12-22

The latest failed publish was build `715058d0-cf63-4547-a653-c96322b2fa89`, created at 00:27:05 UTC and failed at 00:27:42 UTC on source commit `fecac557b34a6083f78e9456a841113bfd90b82f`. Its first reported error was Vite/esbuild rejecting a second `rows` declaration at `src/components/profile/ProviderRecord.tsx:170:8`. This stopped the frontend build before Vite completed, so the later `pnpm store prune` post-build hook was not reached and is not the cause shown by that log.

The workspace was on `main` at `e98a0b0788582754066bfda621f91492a17496e0`, three commits ahead of `origin/main`, with eight local source-file edits. The configured web production build exited 0. Its remaining JSON import-attribute and over-500-kB chunk messages were warnings, not failures. Root typecheck passed, all 1,269 EMS unit tests passed, both coverage reports reconciled and passed `--check`, and project continuity passed. The public provider profile layout check passed at 320, 390, 844 and 1366 pixels. The broader `PROFILE_LAYOUT_ONLY` check timed out before opening a profile because the directory screen did not show an “Open agency profile” control; that separate directory check remained unresolved.

No publish, database write or provider-data fetch was performed for this diagnosis. This historical entry records the state at that time; the current Git synchronization is reported separately.

### State EMS award reconciliation and clinical counts

The retained grant build regenerated both reports for FL, ID and VA. Brief funding coverage rose from 8,629 to 8,639. The directory check identified the Manatee legal and operating name distinction. Verify both through retained NPPES row 140993. Local checks preserved zeros and rejected changed recipient, purpose, page, source, amount or row ID. The national check requires 16 additional grant rows across ten provider routes totaling 89,139,193 cents.

### Provider grant detail and field availability

Rebuilt the retained input index with ATLAS_BUILD_LOADER_RECEIPT. The only changed entry was evidence-identity:identitySources[].excerpt, with 1,458 checked inputs instead of 1,450. Missing excerpts remain missing. Changes to aggregate dispositions now print in failing checks. Focused row tests, typechecking and application unit tests passed on the measurement branch. No deployment or live database operation.

### Historical service labels and annual billing history

Local Node checks exercised the compound station label and competing identities. Running the extracted historicStationObservation and archivedServiceText functions against all 53,087 original rows preserved every nonblank EMS, LEVEL_, EMSLICENSE and SPECIALTY value. 48,371 rows contained at least one such field before routing. National verification in scripts/check-department-workflows.mts counts distinct linked providers separately and checks prior Medicaid years within the selected NPI. No production writes.

### Provider scope, clinical denominators and evidence review

The retained baseline is cbd959e55619417a65cd7207db779a2172ff2e55. Local node --test scripts/compare-saved-claims.test.mjs passed on isolated fixtures for moved keys, matching claim sets, unresolved records, duplicates and missing files. Compare authorized identity-claim arrays offline with node scripts/compare-saved-claims.mjs development.json production.json. Exit 1 indicates differences or unresolved identity, exit 2 invalid input. Results only describe supplied claims. No production connection, user records or deployment changes. The national department workflow compares every route to the independent Python medical ledger and emits provider-review state files in the CI artifact.

### Provider evidence and account preparation, December 24

The baseline a803e25c ledger covers 45,581 public profiles. Applying jurisdiction restrictions to the tracked indicators yielded zero directory and zero billing profiles at 90% and two medical profiles at 90% among 18,564 with documented scope. These counts measure indicator presence only. The local station and scoring fixtures passed. Release checks and live verification are independent.

### Provider evidence follow-up and payer periods

Local replay identified 13 potential operator matches from leading St or Mt normalization. Run the national reconciliation before accepting that count. The targeted Node tests for identity comparison, period overlap, clinical zero counts, device replacement and station identity passed. The comparison covers exported claims only. No deployment or private records included.

### Historical transport billing review

The retained provider review baseline contains 4,313 historical billing leads. The department workflow checks disjoint review groups and compares units by NPI, year and HCPCS against the original retained Medicare rows. Live provider status remains unverified.

### Single designation review

Local Node replay of tierReview against 4,313 retained review groups using reconstructed tier totals preserved the issue split. The single designation filter matched MO 55, OH 33, IN 27, CT 26 and VT 23. The replay does not verify raw claim counts, rendering or deployment. Repository build and coverage checks are separate.

### Operator history and provider evidence

Baseline 1360a1dc includes 45,581 profiles. Local isolated Node fixtures passed for township alias, temporal conflict and single designation handling. The independent Python validator compiled. CI compares source labels, allocations, service terms and Medicare units by code against provider markup. Separate current operating, saved database and live release verification remain open.

The national build on b72f2c9e counted 16,988 historical station detail rows, up 30. The disposition check correctly rejected the previous 16,958-row denominator for the unpopulated Trucks field. Refreshed the measured denominator only. No truck counts are inferred. Recheck historical relationships independently in the next build.

### Historical equipment and care process evidence

Isolated Node tests passed for locality, city and township operator variants, absent process counts, zero numerators and device history. The independent Python validator compiled. National source and rendered tests compare each loaded event note and clinical follow-up with its profile. Live database comparison remains separate.

### Department staffing and call preparation

Main 64c864db passed the independent station count but failed the field availability check in run 51791566692. The Trucks input increased from 17,038 to 17,048 checked records. All remained unpopulated. The index correction changes one digit.

Local Python data tests and the call preparation fixtures passed. The national department workflow compares staffing by source ID and date, combined NFIRS counts by FDID, rendered call questions, Discovery, TPS and coaching. It also checks Medicare units by payer identifier and reporting year. Require final national, browser and integration checks on the candidate revision. Production and private database parity are separate.

### Phase 3 provider directory review

Use pnpm run typecheck, pnpm run test:ems:unit, the web and API production builds, python3 scripts/check-project-continuity.py and python3 scripts/report-project-coverage.py --check. The unit test command includes the saved directory index tests. Use synthetic agencies and public registry files in automated checks. Verify database operations separately in isolation before release.

### Private location comparison

The baseline is 31,460 delivered points across 46,791 original identities. Eight tests in test_retained_candidate_release.py passed locally. The national reconciliation workflow must also validate the isolated comparison with the actual frontend and verify unchanged public shards. Counts from that comparison are review evidence only.

### Protected provider profiles and map access

The code review used source baseline e1d38ae2. Isolated route, client and session checks passed with synthetic identities and stubbed transport and database responses. These checks covered same-origin membership, expired sessions, denied reads and role changes. Run the saved-agency and shared-client integration tests against the disposable CI database. Check the public coverage report after the production build. Verify the exact PR and main checks, publication and live member access separately. Keep operational receipts private.

### Concurrent storage readiness

An isolated replay against the prior and updated handlers opened two simultaneous leases with a 3,200 ms delay and a 25 ms read. The previous handlers returned 200 and 503. Both updated handlers returned 200. Twelve callers shared a successful recovery after a simulated socket reset. Repeated disconnects, schema and permission errors and an overlong query still returned 503. Nine isolated handler checks passed. The releaseReadiness test suite covers concurrent routes, retry limits, disposal, schema failures and timeouts. Run the Profile presentation workflow on the final revision. Production verification remains independent of this replay.

### Private field verification

Run node --test scripts/test-field-review.mjs for four local groups covering authorization, revisions, subject fields and outcome validation. The retained replay covered all 45,581 profiles and 68,457 points. The independent atlas_field schema requires an owner migration and private task import before enabling the dashboard. Verify access, stale saves and coverage separately on the installed database.

### Private report search and history

Local node --test scripts/test-field-review.mjs passed eight groups. The SQL fixture generator ran locally. PostgreSQL execution, typecheck, browser rendering, build and coverage replay require CI or the full development workspace. No private release, production writes or live validation in this checkout.

Four additional local identity tests passed, covering conflicts, reference projection, stale decisions and role boundaries with test doubles. Test state snapshot and decision history in the disposable database. Private national counts require a retained restore.

## Private checklist regression
Focused Node tests exercised partial inventory, expired leadership, negative outcomes, stale snapshots, disputes, scope, role denial and validation. The private checklist has a fixed denominator and must not be extrapolated to nationwide completeness. No live write, restore or production certification.

## Private registration regression
Local Node checks cover identity classification, pagination, source scope, conflict handling, withdrawal, role checks and independent registry and address reporting. The database test emits two isolated migration rehearsals and a transaction-bound review fixture. Production restoration, deployment and live member verification are separate.

## Phase 14 · Private registry review

Synthetic checks cover registry ordering, unsupported keys, mixed identifiers in billing text, map scope, and invalid family filters. A read-only archive replay checked route classification without saved accounts. Live signed-in viewer and editor validation remains pending.

## Phase 14 · Signed-in source history

Node tests cover duplicate and cross-state routes, credential scope, site references and independent payer failure. A separate retained archive replay checks native billing scope against payer overlaps. Neither replay performs production edits or validates live member sessions.

## Phase 14 · Provider delivery and review · 2026-12-29

The delivery check over the retained build found 45,581 unique canonical routes, 44,567 state-scoped native keys and 1,014 unsupported keys. The 51 state files contain 99,919 pending dispositions. The national file contains 100,771. The eligibility files contain structured clinical measures on 15 routes and a sourced current device on one route. These counts measure source presence only.

Local checks passed for pnpm run typecheck, the API build, the 21 targeted navigation and presentation tests and 67 checks in node --test scripts/test-field-review.mjs scripts/test-retained-identity.mjs. Repeating the installer on an isolated PGlite instance preserved two review revisions and returned revision two in the view. Run scripts/verify-provider-delivery.mts after building. GitHub checks, rendered previews, production storage and publication require separate results.

GitHub built PR 597 but the inventory missed a generated public client call. The updated inventory traces imported calls and retained GET routes, classifies the readiness probe, and locally verifies 74 endpoints and 898 tracked datasets. The 70 workspace checks, 22 targeted interface tests, frontend type check and API build passed. The local combined Vite process lost its provider subprocess. Use the independent final CI build and responsive checks as the release gate.

### Phase 14 · Replit comparison and first visit

On December 29, production held 34,530 accounts. A read-only join on state, family and identifier agreed with every saved-account review marker on 45,581 routes. The ordered production route checksum matched the compiled directory. The guarded production schema installation added three tables and one current-review view with zero decisions. The one-way archive restore into an absent development schema compared source and destination counts, byte lengths and two aggregate row checks before commit. It left 34,533 development accounts intact. The runtime owner has broader table privileges than an append-only role. No full disaster-recovery rehearsal is asserted.

A separate Replit development API replay returned matching identifiers and nonempty profile sections on all 45,581 routes. All 51 state and DC maps returned 68,457 points, including 7,800 without a profile key. Neither replay constitutes published verification. GitHub run 52621603552 found an unread CMS example module in the visitor health view. The subsequent local instrumented build and mobile check exercised its aggregate identifier validation and the new-device home state at five widths. The 19 retained identity checks and workspace type check passed after extending the project and vehicle rules. The final GitHub and published checks are separate.

## Phase 15 · Retained provider depth · 2026-12-29

Local checks used the unmodified retained provider catalog at ec10bd4. Type checking, API build, 1,415 application tests (including nine new guard tests), and 114 workspace, field review and identity tests passed. Repaired the candidate prompt priority exposed by the operator follow-up regression test. The frontend production bundle with cached retained assets passed standalone browser checks at 390 and 1,366 px. Both rendered the Miami-Dade Q2 count of 65 front-line rescue units, searched an award recipient by UEI and exported 5,551 operator questions. An initial preview in a separate process environment was unreachable. Repeated with the server and browser in one environment.

The 109,109 retained AFG and historical station ledger rows partition into 33,854 already linked, 198 excluded and 75,057 open. Candidate references point to 9,093 distinct existing routes. All remain uncredited. The check compares each native recipient observation, award, state, source ID and URL. The public data coverage snapshot is unchanged because the retained inputs and provider relationships did not change. Run node --import ./scripts/node_modules/tsx/dist/loader.mjs scripts/audit-retained-depth.mts from the root after the frontend build to repeat the 91-field and held-source audit. GitHub verification, release and live checks are separate.

The final local replay of 45,581 unique provider routes had zero missing edition errors. Of 4,147,871 checklist cells, 274,652 were source-reported (6.62%), 272 disputed and 3,872,947 empty. Compared with 233,460 reported at Phase 14, 41,192 additional cells were supported across 29,156 profiles in all 51 jurisdictions. Of those profiles, 9,597 lacked a saved-account match. The median rose from four to five documented fields. Historical station listings contributed 16,873 additional cells. No candidate links, current operator assignments, patient outcomes or replacement dates were inferred. The profile replay measures source documentation, independent of authenticated field confirmations.

## Phase 16 · Retained evidence checks · 2026-12-29

Base main 3b11ac1. Local pnpm run typecheck, API production build, node scripts/test-ems-unit.mjs (1,431 passes) and node --test scripts/test-field-review.mjs scripts/test-retained-identity.mjs scripts/test-workspace-contracts.mjs (114 passes) succeeded. The local production frontend build ran the catalog assembler and Vite in separate processes with the saved directory index injected by the same builder. All 2,424 catalog files matched the earlier edition byte for byte. Vite reported a label component source-map warning and chunk-size warnings. Regenerating DATA_COVERAGE_REPORT.json with python3 scripts/report-project-coverage.py produced no category or state changes. The --check and python3 scripts/check-project-continuity.py checks passed.

A route-by-route replay of providerPanel, readSourceHistory, sourceFields and fieldCoverage against the generated public files returned 45,581 distinct routes across 51 jurisdictions without load errors. There were 297,897 reported entries (7.18%), 272 disputed and 3,849,702 gaps out of 4,147,871 cells. No prior reported or disputed field was lost. The increase of 23,245 consists of 18,710 reporting years, 4,203 staffing entries, 329 Florida document fields and three California agreement fields. One additional California gain was a reporting year. Of 23,008 improved routes, 18,643 gained only the NFIRS reporting year. Among 16,425 unchanged in Phase 15, 8,850 improved here, including 5,163 with only a year. These are dated checklist observations including optional fields. The underlying source coverage, clinical case counts and verified identities are separate measures.

Run the following checks from the repository root with Node and the scripts workspace tsx loader after assembly.

- scripts/verify-provider-delivery.mts verified 45,581 canonical URLs, 44,567 distinct supported state keys, 1,014 unsupported keys and 100,771 pending records in the national ledger.
- scripts/build-station-review-depth.mts --check reproduced 97 leads and 493 conflicts over 52,955 in-scope and 132 excluded station rows.
- scripts/verify-held-source-review.mts verified 75,057 distinct open rows, 33,854 linked, 198 excluded, 9,093 candidate routes and 1,279 unique recipient IDs. The 1,369 grant and 590 station reviews with added context carry zero assignment credit. CSV review generation left the original ledgers unchanged.
- scripts/check-mobile-field-polish.mjs, scripts/check-profile-redesign.mjs and scripts/check-evidence-cycle.mjs passed, including 60 responsive topic checks and 234 rendered evidence checks. Separate guest checks at 390 and 1,366 pixels covered four provider routes, grant and station filtering, and CSV content. Local browser widths do not establish physical phone behavior.

GitHub verification and deployed application checks remain separate release steps. No database migration or authentication change is included.

### Phase 16 · Follow-up to PR 600

GitHub run 52679921921 failed its department workflow assertion on AL/registry/usfa:AL:05203. The new headquarters check took priority over the route-specific operator question in Discovery and coaching. Restored the original question and kept the headquarters check alongside the source summary. Added a regression using a real held Alabama row that checks both question paths and the retained explanation. All 17 focused candidate, station and depth tests passed. No source data, coverage math, mappings or permission changes were needed for this correction. PR 600 merged while CI was still running. Its revision was withheld from the Replit deployment.

### Phase 17 · December 30, 2026 · Provider evidence

The source-only replay compared 91 fields across the same 45,581 canonical routes as Phase 16. It used only retained editions, with no new acquisitions, TM confirmations, edits to source identities or database migrations. Development had 34,533 agency records. The production read replica had 34,530. Neither environment supplied new field history or equipment observations.

| Cohort | Profiles | Gained a field | Only a headquarters role | No new field |
| --- | ---: | ---: | ---: | ---: |
| No gains in Phases 15 and 16 | 7,575 | 5,461 | 4,876 | 2,114 |
| Priority station subset | 123 | 123 | 117 | 0 |
| All providers | 45,581 | 29,262 | 26,634 | 16,319 |

The 123 have independent agency headquarters evidence and six also gained a reported fire capability. All 123 historical operators remain unresolved. The 7,575 now each have at least one scoped question. Of the 2,114 with no new field, 1,042 are state EMS listings (730 Ohio, 297 Massachusetts and 15 Florida), 485 USFA, 368 NERIS, 210 location-only and nine regional.

There were 31,485 previously empty fields supported by the new projections. Reported headquarters roles account for 28,803, named fire capabilities for 2,081 and staffing models for 541. Historical equipment accounted for 57 fields on 21 profiles. Exact clinical months and count units accounted for three fields on two profiles. These last two groups overlap and reach 22 providers in all. The Nowthen AED payment is the only additional equipment observation in the priority cohort. It cannot establish current installation.

Six previously reported fields became disputed on three Missouri routes. One of those providers also gained a headquarters role. The net change is 31,479 entries, with 29,261 profiles showing a positive net change. Of 4,147,871 possible entries, 329,376 are reported (7.94%), 278 disputed and 3,818,217 empty. The median is seven fields per profile. Eleven fields still lack automatic mappings, and three mapped fields still have no eligible entries. A historical observation does not certify current operations.

Source checks cover 1,236 medical roles including the three disputed credentials, 38 observations of provider outcomes and 106 equipment or service questions. There are still no supported age bands, signed asset replacement dates or unit prices among the new records. Station checks cover 590 held records with no relationship or score changes.

The initial clean catalog rebuild exposed 354 Florida document observations missing from the delivery contract. Registered each value, key, scope and source label, date and URL for both public and saved views. The only mixed-case FDID in the directory retained its exact source spelling while matching the normalized registry key. Washington and Florida were replayed after correction. Only the West Mason route changed. Type checking, the API build, 115 field and workspace checks and 1,453 unit tests passed locally.

The rebuilt public catalog registered 13,564,407 values across 1,528 fields with zero unregistered values. The 354 document rows covered 164 Florida profiles. The four changed catalog files were the Florida and national field and public delivery reports. All other files matched the prior edition. Field lineage, independent source delivery, ten delivery tests, the 590 station checks and the 75,057 open-row reconciliation passed. This confirms delivery of retained observations, not independent verification of every underlying claim.

The local department workflow check exercised 45,581 routes and 182,324 product plans against the previous source edition. The fresh production build passed ten targeted provider checks at 390 and 1,366 pixels, grant and station filter and export tests, the mobile field test, 60 responsive topic checks and 234 rendered evidence checks with no attempted writes. The offline worklist passed browser tests at 320, 390 and 1,366 pixels. The repository checks on the final revision and live deployment remain separate gates.

### Phase 18 · Provider visit briefs and roster evidence

The local comparison replayed 45,581 canonical routes against the Phase 17 baseline. Each route returned a six-topic visit plan with a contact role and opening question. All dated topic references passed source URL checks. There were 35,557 directory phone paths. The replay found no missing feed requests, lost reported fields or changes to the 278 disputes. Of 4,147,871 possible source-only checklist values, 331,440 were supported (7.99%, previously 329,376). Questions, review leads and directory phone paths add no field credit.

Of 2,114 priority profiles, 1,091 gained a field. The 1,042 State EMS profiles accounted for 1,001 of them (702 of 730 Ohio, 295 of 297 Massachusetts, 4 of 15 Florida). Another 62 USFA, 22 NERIS and six regional profiles gained context. Of these 1,091 improvements, 1,090 were organization details alone. One service gained an operations leader and role. All 1,023 remaining priority profiles have an open check, including all 210 location-only entries. Seventeen Ohio roster comparisons remain unconfirmed.

Nationally, 2,053 profiles gained 2,064 fields. Of those profiles, 2,030 gained organization context, eight gained operations leadership information and 15 gained dated equipment or competition evidence. The latter includes nine deployment descriptions, six incumbent entries and one manufacturer/model pair. No new medical director, outcome cohort, current owner, purchase date or approved replacement date qualified. The register still has source outcomes on 15 routes and no populated equipment replacement date.

The fresh catalog matched 2,420 of the prior 2,424 files byte for byte. Only Florida and national lineage and delivery summaries changed. Document role observations rose from 354 to 366 and registered values from 13,564,407 to 13,564,479. All raw attributes registered. Independent provider delivery, the 590 station checks and the 75,057 open-row reconciliation passed. Local type checking, API and UI builds, 1,475 unit tests, project continuity and ten anonymous provider visits at each of 390 and 1,366 pixels passed. The visits attempted no writes. These checks cover the local release candidate.
