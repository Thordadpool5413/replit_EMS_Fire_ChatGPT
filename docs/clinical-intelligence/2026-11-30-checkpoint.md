# Clinical intelligence checkpoint · November 30, 2026

Baseline GitHub main was [0fb973b](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/commit/0fb973b6dbdf1dc160f78e7993c2ef07ab85442e). The clean production build reconciled 70,361 source routes to 45,388 directory profiles across 51 jurisdictions and 3,144 county equivalents. These counts measure directory representation and routing. The independently verified active and medically eligible populations are unknown.

## Acquired sources and exact bindings

| State | Existing provider profile | Native identity corroboration | Observations integrated |
| --- | --- | --- | --- |
| FL | Alachua County Fire Rescue Services | ALS service license 101 maps to FDID 11062. Florida MQA physician license ME115097 matches NPI 1699086843. | Jason Maury Jones, EMS medical director |
| FL | Brevard County Fire Rescue | ALS service license 501 maps to FDID 19182. Florida MQA physician license ME58708 matches NPI 1437260791. | John Ramey McPherson, EMS medical director |
| FL | Indialantic Fire Rescue | ALS service license 516 maps to FDID 19012 through the existing site aliases. MQA lists this license separately under the same physician. | John Ramey McPherson, EMS medical director |
| TX | Austin and Travis County EMS | Texas DSHS license 227007. The city's Office of the Chief Medical Officer establishes system scope and the physician's professional profile corroborates the role. Texas license N3637 matches CMS NPI 1972718757. | Mark Edward Escott, system medical director. Four FY2024 and FY2025 clinical observations. |

The Florida DOH medical director PDF has 18 pages and no edition date. The independent EMS license PDF was processed November 24, 2026, and its SHA-256 is `ad3c973d2b549b249fe171ee4a596ff3aa8f09d3296ebedbc67b972493c62525`. For the three Florida links, appearance in the director roster was cross-checked against the physician board pages containing the exact provider license number and a reported relationship effective date. The Florida NPPES taxonomy value ME0058708 and board value ME58708 agree after removing left padding from the numeric component; the ME namespace and FL state agree. Individual NPI values were independently obtained from the CMS NPPES 2.1 API on November 30. The Texas provider and first responder XLSX snapshots and detailed screening counts are in [the reconciliation results](2026-11-30-roster-reconciliation.json). Source-private contacts, full workbooks and CMS response payloads stay outside the application and repository.

The City of Austin's July 2026 public report identifies the FY2024 and FY2025 actual results. The 28.6% and 29.2% figures describe pulse upon arrival at a medical facility for the source's cardiac-cause cohort. The 49% and 51% figures describe naloxone administered before EMS arrival. These values are distinct clinical outcome and care process measures. The city did not provide case counts in this report. The evidence keeps numerator and denominator null, preserves the fiscal periods and excludes estimates and targets. Austin's outcome results are attributed to the reporting department. King County's existing systemwide figures stay outside provider observations.

## Coverage and release state

| Measure | Built profiles with qualifying evidence | Built directory denominator |
| --- | ---: | ---: |
| Reviewed medical oversight evidence | 4 | 45,388 |
| Oversight linked to a corroborated individual NPI | 4 | 45,388 |
| Provider-scoped structured clinical observations | 1 | 45,388 |
| Any sourced quality or response performance figure | 15 | 45,388 |
| Equipment evidence | 44 | 45,388 |
| Equipment supplier evidence | 23 | 45,388 |
| Funding evidence | 2,176 | 45,388 |

Four provider relationships cover three resolved physicians. Source and resolution counts are tracked independently of display and publication. The new series apply to the structured records adopted in this batch. Both the equipment and the existing quality category counts were stable versus the pinned baseline. Current-oversight coverage among eligible operating entities, nationwide individual clinical comparability and independent review of the remaining candidates are still open. No patient records, new database, schema migration or production workspace write.

The public and saved profile paths use the shared evidence reconciler and department brief. People and Sources/Evidence carry oversight provenance; Quality & outcomes and Operations & Clinical carry sourced fiscal-year observations. Physical public bindings reside in `src/data/providerProfileEvidence.ts`, `src/data/providerMedicalDirection.ts` and `src/data/departmentPublishedReports.ts` in the existing frontend package. Covered routes and evidence presence are reconciled by the actual Vite assembly. Existing private clinical snapshot binding remains `providerSourceSnapshotsTable` through the agency-workspace API; this batch did not change private storage.

Local production build passed, 709 unit tests passed, workspace persistence passed, and the coverage report and continuity validator passed. CI, deployed revision, and live parity are tracked separately in the validation report and the GitHub pull request. The live public Florida coverage endpoint independently responded with 776 profiles and nine quality profiles before the candidate release.

## Open work

Validate and enrich the remaining Florida candidates using exact Florida MQA provider license links. Review the 49 unjoined Florida rows by authoritative identifiers and independent names. Continue Texas corroboration from local agencies while resolving commercial bulk roster reuse. Expand independent official agency quality data, Texas and Washington scope fixtures, and the eligible denominators. The reciprocal physician view, historical oversight, protocols and QI research, financial and purchasing authority coverage, and the nationwide release gates remain open. See the active roadmap and research backlog for continuation.

## Florida expansion

Seven additional current roster relationships were independently checked against exact Florida MQA service license identifiers. This brings the build to ten Florida oversight profiles and one Texas oversight profile, with ten distinct state-qualified physicians across both states. Nine physicians have corroborated individual NPIs, linked from ten profiles. Christian Chastain Zuver qualified through the state license and the explicit provider relationship. No NPI was assigned from an inconclusive federal search.

| Existing provider profile | FL EMS license | Physician and FL medical license | Corroborated NPI |
| --- | --- | --- | --- |
| Baker County Fire Rescue Department | 201 | Grant Patrick Barker, ME154935 | 1477013555 |
| Bay County Fire Rescue | 304 | Huan Minh-Ngo Vu, ME82406 | 1164429874 |
| Bradford County Fire Rescue | 401 | Matthew Richard Odom, ME112150 | 1780828988 |
| Cape Coral Fire Department | 3611 | Douglas S. Lee, ME94545 | 1255354973 |
| Charlotte County Fire and EMS Department | 803 | Daniel Vincent O'Leary, ME77926 | 1376565606 |
| Citrus County Fire Rescue | 10021 | Roderick Neal Bennett, ME98577 | 1629166137 |
| Apopka Fire Department | 4803 | Christian Chastain Zuver, ME97144 | No exact Florida license match returned |

The Florida medical director PDF rows are on pages 2 and 3. The page for Cape Coral's provider license ALS3611 corroborates the director role and registry effective date, and its physician link leads to FL ME94545. The remaining physicians' board detail includes the exact provider licenses directly. Boca Raton and Bonita Springs require additional exact provider license relationship checks. Their oversight data remains unassigned.

On the first review revision `b7e3867148ad2fc91a147f41eadf32df4c6ff66c`, [Project continuity](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46479940681) and [Profile presentation, including evidence security](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46479940574) passed. An isolated Chromium preview verified public Florida People/Sources, Austin People/Quality, and Brevard's saved People & roles at 1366px and 390px. The Florida expansion is tracked on the same review branch. Replit production publication is pending.

## Approved merge and bounded Florida and DC continuation

PR #181 merged into `main` at `21354938665e71bde6e0a0d787a0d55beb04ed2f`. [Project continuity](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46487628993) and [Profile presentation](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46487629032) passed on that merge revision. The live Replit Florida evidence export contained 776 profiles and zero entries tagged for medical oversight when checked during this continuation.

The follow-on source batch inspected 20 official Florida MQA physician detail snapshots dated November 30. Their 118 EMS service relationship rows reconciled to 87 new relationships, two existing relationships, 25 disagreements between the state board and director roster candidates, and four rows lacking one exact roster candidate. A row qualifies when an active physician's board detail carries the same exact provider service license, compatible organization and roster physician identity, with a relationship date no later than the snapshot. The exact license identity is routed through the existing provider aliases. The 29 held rows remain outside provider evidence.

The new rows represent 18 distinct state physician licenses and 87 distinct existing profiles. Of those, 64 profiles carry verified individual NPIs across 13 physicians. The federal identity join requires a current individual record, matching Florida medical license prefix and number, compatible professional names and a valid checksum. Missing and ambiguous identifiers remain absent. Only selected professional facts, source record locators and snapshot hashes are committed. Raw state and federal responses stay outside the app bundle.

The source facts include Boca Raton Fire Rescue license 5003, Bonita Springs Fire Control & Rescue license 3606, the canonical Cocoa Fire Department alias for license 518 and Volusia County license 6407. The generated [reviewed batch](../../artifacts/ems-territory-intelligence/src/data/providerFloridaMqaBatch.json) contains the full attributable source row projection and checksums. Run `python scripts/data/stage_florida_mqa_relationships.py DIRECTOR_PDF MQA_SNAPSHOTS --nppes-dir NPPES_SNAPSHOTS --observed-on 2026-11-30 --already-published 101 501 516 201 304 401 3611 803 10021 4803` against the staged official editions. MQA snapshot names are `LicInd-ProCde.html`, and the CMS API 2.1 snapshots are named by the state-qualified medical license without the state prefix. The batch used MQA locators 130874/1501, 13506/1901, 74291/1501, 113227/1501, 59504/1501, 122675/1501, 109454/1501, 90241/1501, 96321/1501, 8293/1901, 85592/1501, 86882/1501, 130731/1501, 89195/1501, 123353/1501, 3358/1901, 54797/1501, 7380/1901, 8412/1901 and 95481/1501.

Two additional FY2025 clinical actuals are attributed to DC Fire and EMS, FDID DC 11001. The [council oversight submission](https://dccouncil.gov/wp-content/uploads/2026/03/FEMS-FY25-26-Oversight-Pre-Hearing-RESPONSES.pdf#page=25) reports 8.73% overall sudden cardiac arrest survival to hospital discharge and 36.5% layperson CPR on printed page 24. The acquired PDF SHA-256 is `3c67e723360d49e0f075932852a78cb1f9c70601d7c56eb0dbdb28c1813e1068`. The app retains the reporting department, fiscal period and outcome or process type. The percentages stay distinct from targets and from the separately reported nontraumatic CARES cohorts. The source table supplies no case counts for these two measures.

| Build evidence | Previous | Continued batch |
| --- | ---: | ---: |
| Public directory profiles | 45,388 | 45,388 |
| Profiles with verified medical oversight | 11 | 98 |
| Profiles whose oversight links to an individual NPI | 10 | 74 |
| Profiles with structured provider-scoped clinical observations | 1 | 2 |
| Profiles with any sourced quality or response figure | 15 | 15 |

Florida contributes 97 medically mapped profiles within its existing 776-profile directory, across 24 directory counties. Austin is the remaining mapped provider. Across both batches, 26 distinct qualified physicians are confirmed and 21 have corroborated NPIs. The denominator for all eligible active providers remains unmeasured. Regulatory board evidence is provider specific and no facts were applied to other agencies by county membership.

The full production build, 712 unit tests, snapshot regeneration, workspace persistence, nationwide coverage reconciliation, procurement continuity and project continuity passed. A Chromium preview confirmed the representative Florida People and Sources pages, DC quality and a saved Cocoa profile at 1366 and 390 pixels. GitHub CI and Replit publication of this continuation are tracked separately.
