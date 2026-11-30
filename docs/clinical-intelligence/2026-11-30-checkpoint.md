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
