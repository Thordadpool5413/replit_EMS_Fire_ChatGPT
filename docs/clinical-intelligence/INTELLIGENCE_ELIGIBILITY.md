# Provider intelligence eligibility and 95% release gate

The national provider catalog is not proof of a complete universe of currently licensed or operating organizations. Scope, observed field presence, and complete intelligence are separate measurements.

The production build now emits source-native eligibility facts per canonical profile. `scripts/report-intelligence-coverage.py` reconciles all 51 jurisdictions, every county equivalent, the existing coverage report, and a per-provider ledger. The report includes 41+ explicit evidence measures, the documented, provisional, unknown, conflicting and source-reported-outside counts, and the exact integer gap to 95% evidence presence among potentially applicable directory profiles. County rows are nonadditive. Unassigned profiles remain visible by state.

## Operating definitions

* Directory research scope: all canonical routes, regardless of fire/EMS label. AED, equipment, leadership and funding research do not become not applicable merely because a department reports no regular medical response.
* Medical scope: state credentials and source-level service, NERIS service enums, documented oversight, clinical observations and historical transport evidence are distinct positive signals. A contradictory NO MEDICAL value is held, not erased. An explicit sole NO MEDICAL is a source-reported outside classification only when no contrary or candidate evidence exists. Do not infer legal exemptions.
* Billing scope: a linked organizational NPI or published evidence establishes lookup scope, not payer enrollment or claims completeness. Missing data never implies no billing.
* Transport scope: separately identify actual source-reported transport capability or positive historical transport units. Nontransport is not automatically no billing or no clinical oversight.
* Physician conditional coverage: known named oversight profiles are a secondary denominator, never a substitute for all potentially medically applicable profiles.

## Release and refresh

Run the normal production build, then `python3 scripts/report-project-coverage.py` if its observations change, and `python3 scripts/report-intelligence-coverage.py`. Commit both reports when changed. CI verifies both from the build. The provider facts and report use already public organization-level information. The ledger is keyed by exact canonical source routes. No patient or private workspace records are included.

A 95% evidence-presence threshold is not a 95% clinical or business intelligence certification. Full certification remains blocked until the operating universe, independently validated category eligibility, field sufficiency, source freshness, and production release are established. Do not change the scope to make the percentage look better.
