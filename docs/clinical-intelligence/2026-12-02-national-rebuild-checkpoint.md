# National clinical intelligence rebuild checkpoint | 2026-12-02

## Executed acquisition and evidence

- Source acquisition: https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46958647152
- Canonical application directory and Texas physician resolution: https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46959999413
- Exact source route ledger and additional state sources: https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46960921451

All three runs completed successfully. Downloaded artifacts were reconciled locally into the SQLite master V7; acquisition success is separate from completeness of evidence. The application build yielded 45,580 canonical directory profiles, 70,553 exact native source routes, and 51 jurisdictions (50 states plus DC). Directory denominator is not an independently verified active licensed EMS population. County reference includes 3,144 counties/county equivalents. 45,311 profiles have county associations; 269 do not. 12,777 profiles are classified EMS or combined; medical-direction eligibility for fire-only profiles is not established.

## Medical direction and physician mapping

| Evidence category | Canonical profiles |
|---|---:|
| Independently corroborated appointment from existing application evidence | 98 |
| Texas named state-roster director, exact credential route | 1,130 |
| Missouri roster profile candidate, review required | 101 |
| Legacy candidate, review required | 304 |
| Unresolved | 43,947 |

Texas December 1, 2026 public extended rosters: 1,458 raw provider and first-responder rows; 420 distinct reported physician licenses searched through NPPES. 354 exact active individual NPI/name/reported TX license matches; 65 had no exact result; one query was truncated. No conflicting NPI overwritten. State roster plus NPPES does not independently verify active physician licensure or current appointment. Florida contributes 20 license-matched NPIs; Texas 354. Across all accepted appointment routes, 1,091 canonical profiles have at least one license-matched director NPI (74 independently corroborated appointment profiles, 1,017 state roster profiles). 255 deduplicated Texas credential-matched appointment rows were absent from the actual canonical build and withheld. Missouri: 582 ground, EMRA and air source role rows; air lacks a service license identifier.

## Medicare and clinical evidence

2024 Original Medicare Part B ambulance organization snapshot: 30,822 HCPCS/place-of-service records, 9,315 billing NPIs. Exact native routes and billing links attach 17,587 procedure rows to 5,179 canonical profiles. 134 ambiguous billing NPIs quarantined. Billing is organization-level, not physician performance or total call volume. Physician API: 354 requests, 1 published result, 1 no published row, 352 failed (503 or timeout); failures are not zero. Prior physician aggregates preserved separately (17 physician records in total); MIPS not acquired. The next acquisition should use the official bulk CMS provider-level PUF rather than repeating hundreds of individual requests.

13 existing app profile-level clinical observations recovered across 5 profiles. Agency-level patient outcomes cannot be inferred from county totals, Medicare, NPPES or national NEMSIS public data. Restricted datasets require authorized access.

## Local database schema and checks

Single local deliverable: US_EMS_Medical_Director_Master_v7.sqlite. Database not committed to GitHub; avoid large binary and unnecessary raw contact material in source control. Core read views: v7_app_intelligence_status, v7_exact_route_intelligence_status, v7_app_state_coverage, v7_county_intelligence_coverage, v7_app_medicare_detail, v7_app_physician_medicare. Supporting tables: v7_appointments, v7_physicians, v7_bulk_physician_api_result, v7_cms_physician_query, v7_audit, v7_release_gates, v7_api_acquisition, v7_reproducibility. SQLite integrity check OK; zero foreign-key violations. No billing association accepted through ambiguous name-only matching. Retain audit and provenance on import.

## Remaining release gates

- Acquire authoritative appointment sources state by state; confirm current license and appointment independently. No inferred director assignment.
- Resolve Texas absent routes and NPI exceptions; verify Missouri candidates by native identity.
- Ingest official bulk physician PUF, resolve billing ambiguities, acquire MIPS when available.
- Seek authorized agency-level quality data; preserve metric cohort, denominator and attribution.
- Import validated data into app schema, run application tests, review branch, and deploy only after approval. No production write, main merge or Replit deployment performed in this stage.
