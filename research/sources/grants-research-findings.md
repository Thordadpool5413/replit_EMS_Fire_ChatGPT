## Key Facts

- OpenFEMA’s Non-Disaster and Assistance to Firefighter Grants dataset is version 1; the search-result dataset record reports a last refresh of **2026-06-04** and annual update frequency (`R/P1Y`). Its API endpoint is identified as `/api/open/v1/NonDisasterAssistanceFirefighterGrants`. The FEMA page itself failed to load on fetch, so these specifics are supported by the saved search snippet only. (https://www.fema.gov/openfema-data-page/non-disaster-and-assistance-to-firefighter-grants-v1)
- FEMA’s Assistance to Firefighters Grants award search covers fire departments, state fire training academies, and EMS organizations, and advertises search by organization/program plus filtering by state or year. This is organization-level award evidence, not evidence of asset ownership. (https://www.fema.gov/grants/preparedness/firefighters/assistance-grants?format=csv)
- Florida DOH’s 2026 EMS Matching Grants award document separates recipient label, funded status, state award, grantee match, project total, and approved project summary. Examples include Baker County Fire Rescue (state award $117,000; match $13,000; total $130,000 for LifePak 35s) and Tampa Fire Rescue (state award $12,468.59; match $4,156.20; total $16,624.79 for infusion pumps/accessories). These amounts are from the 2026 document and are not current recurring funding amounts. (http://floridahealth.gov/wp-content/uploads/2026/02/ems-matching-grants-awarded.pdf)
- Virginia VDH’s RSAF award listing covers **July 1, 2026–June 30, 2027**, with named organizations, requested items, award amounts and state/local match shares. Example: Accomack County Department of Public Safety, Type III ambulance, $165,000 award, 50/50 match. The source is a program award list, not a registry of equipment ownership or operational deployment. (https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf)
- USAspending’s API documentation is publicly accessible without authorization according to the endpoint-doc search snippet and includes recipient-award documentation. The evidence reviewed did **not** establish a specific UEI query parameter, return fields, grant-only coverage, or the exact recipient-to-provider match behavior; verify the documented request/response schema before implementation. (https://api.usaspending.gov/docs/endpoints; https://api.usaspending.gov/docs/endpoints/recipient-awards)
- Florida DOH identifies Florida Statutes §401.113 as authority for dispensing EMS Trust Fund money. Virginia VDH describes RSAF as assistance for nonprofit licensed EMS agencies or other qualifying Virginia EMS organizations. Eligibility/authority information is not itself an award record. (https://www.floridahealth.gov/funding-grants/emergency-medical-services-grants; https://www.vdh.virginia.gov/emergency-medical-services/administration-finance/rsaf-grants-program)
- For matching provider records, agency/organization names are candidate identity evidence only. State/county/city ownership of an award recipient’s location or the appearance of a public agency name does not demonstrate that a specific EMS asset is owned by that provider.

## Notable Claims Requiring Cross-Reference

- **USAspending recipient UEI matching:** The requested search angle is not resolved by the snippets returned. Confirm that the current recipient-awards endpoint accepts UEI directly, identify its required search filters and response fields, and distinguish prime awards from subawards before describing UEI as a safe match key.
- **FEMA awardee vs. EMS agency identity:** FEMA award search supports organization-level discovery, but the reviewed evidence does not provide a validated EMS license identifier or crosswalk. Common names and parent/local department relationships require independent corroboration.
- **State award amounts and actual assets:** Florida and Virginia pages establish awards/approved project descriptions, not whether funding was disbursed, equipment was purchased, remains in service, or is owned by the named EMS provider. Cross-check procurement, financial closeout, or agency inventory sources for those claims.
- **Florida funding period:** The award PDF is a 2026 listing; the retrieved evidence does not specify a formal reporting-period boundary or update schedule.

## Source Quality Assessment

- **FEMA OpenFEMA dataset record — Tier 1 (federal government).** Search snippet reports refresh 2026-06-04 and annual frequency; page fetch failed, so source detail is snippet-only. It is under 18 months old as of 2026-11-29.
- **FEMA Assistance to Firefighters Grants award search — Tier 1 (federal government).** Official award search; publication/update date not stated in snippet.
- **USAspending API docs — Tier 1 (federal government).** Official API documentation; publication date not stated in snippet. Endpoint documentation is useful, but the UEI behavior/fields were not established from retrieved text.
- **Florida DOH EMS matching award PDF — Tier 1 (state government).** Official 2026 award listing, fetched and saved. URL path indicates February 2026; precise publication date not found.
- **Florida DOH EMS grants page — Tier 1 (state government).** Official authority/program page; publication or update date not stated in snippet.
- **Virginia VDH RSAF awards PDF — Tier 1 (state government).** Official award listing for July 2026–June 2027, fetched and saved. Filename suggests 2026-06-08; no explicit publication date confirmed.
- **Virginia VDH RSAF program page — Tier 1 (state government).** Official program/eligibility page; publication or update date not stated in snippet.

## Gaps & Unanswered Questions

- Need direct verification of USAspending’s current recipient UEI filters, response schema, award transaction identifiers, and treatment of subawards; none are inferred here.
- FEMA dataset’s full data dictionary, native record identifiers, detailed available fields, and actual API behavior remain unverified because the page fetch failed. Search-result evidence gives the dataset endpoint and cadence only.
- Florida PDF appears to be a 2026 awards document, but its program-year boundaries, amendments, disbursement status, and publication date need confirmation from the DOH program page or award notices.
- Virginia’s award list gives the grant cycle and line-item awards, but this review did not establish the full update cadence, final payment status, or any asset inventory link.
- No reviewed source supplies a universal identifier connecting state award grantees to EMS licenses, station/service areas, individual providers, or specific owned assets.

## Sources

1. **Non-Disaster and Assistance to Firefighter Grants - v1**, https://www.fema.gov/openfema-data-page/non-disaster-and-assistance-to-firefighter-grants-v1 — publication date unavailable; metadata snippet last refresh 2026-06-04; Tier 1; saved snippet evidence: `research/sources/grants-2026-snippets.md`. Fetch attempt saved a technical-difficulties response at `research/sources/grants-01-fema-openfema-data-dictionary.md`.
2. **Assistance to Firefighters Grants**, https://www.fema.gov/grants/preparedness/firefighters/assistance-grants?format=csv — publication date unavailable; Tier 1; saved snippet evidence: `research/sources/grants-2026-snippets.md`.
3. **USAspending API endpoint documentation**, https://api.usaspending.gov/docs/endpoints — publication date unavailable; Tier 1; saved snippet evidence: `research/sources/grants-2026-snippets.md`.
4. **USAspending API recipient-awards documentation**, https://api.usaspending.gov/docs/endpoints/recipient-awards — publication date unavailable; Tier 1; saved snippet evidence: `research/sources/grants-2026-snippets.md`.
5. **Emergency Medical Services Grants**, Florida Department of Health, https://www.floridahealth.gov/funding-grants/emergency-medical-services-grants — publication date unavailable; Tier 1; saved snippet evidence: `research/sources/grants-2026-snippets.md`.
6. **EMS Matching Grants Awarded (2026 PDF)**, Florida Department of Health, http://floridahealth.gov/wp-content/uploads/2026/02/ems-matching-grants-awarded.pdf — URL indicates February 2026; Tier 1; fetched page saved at `research/sources/grants-02-florida-ems-matching-awards.md`.
7. **RSAF Grant Awards, July 1, 2026–June 30, 2027**, Virginia Department of Health, https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf — filename suggests 2026-06-08; Tier 1; fetched page saved at `research/sources/grants-03-virginia-rsaf-awards.md`.
8. **RSAF Grants Program**, Virginia Department of Health, https://www.vdh.virginia.gov/emergency-medical-services/administration-finance/rsaf-grants-program — publication date unavailable; Tier 1; saved snippet evidence: `research/sources/grants-2026-snippets.md`.

### Source metadata JSON

```json
[
  {
    "owner": "Federal Emergency Management Agency (FEMA)",
    "stable_url": "https://www.fema.gov/openfema-data-page/non-disaster-and-assistance-to-firefighter-grants-v1",
    "native_identifiers": ["Dataset: NonDisasterAssistanceFirefighterGrants", "Dataset version 1"],
    "available_fields": "Full dictionary not verified; snippet identifies dataset and API endpoint, but not record-level fields.",
    "geography": "United States; awardee organizations (exact geographic fields not verified).",
    "reporting_period": "Dataset page snippet does not state period; last refresh 2026-06-04.",
    "update_cadence": "Annual (R/P1Y), as stated in search-result metadata.",
    "access_method": "OpenFEMA public API endpoint /api/open/v1/NonDisasterAssistanceFirefighterGrants; data-page fetch failed during research.",
    "safe_match_classification": "Organization-name candidate only until record fields and recipient crosswalk are verified; not proof of EMS asset ownership."
  },
  {
    "owner": "Federal Emergency Management Agency (FEMA)",
    "stable_url": "https://www.fema.gov/grants/preparedness/firefighters/assistance-grants?format=csv",
    "native_identifiers": ["Award year/program and organization labels are exposed in award search; exact record identifier not verified."],
    "available_fields": "Snippet confirms organization/program search and state/year filtering; detailed fields not verified.",
    "geography": "United States; searchable by state.",
    "reporting_period": "Award-year filter; years covered not confirmed from snippet.",
    "update_cadence": "Unknown; undocumented in retrieved evidence.",
    "access_method": "Public FEMA web award-search page; snippet URL includes CSV-format query.",
    "safe_match_classification": "Awardee organization label is a candidate entity match only; no provider or asset-ownership crosswalk verified."
  },
  {
    "owner": "USAspending.gov / U.S. Treasury",
    "stable_url": "https://api.usaspending.gov/docs/endpoints/recipient-awards",
    "native_identifiers": ["Recipient UEI behavior not confirmed from retrieved snippet; award identifiers not reviewed."],
    "available_fields": "Recipient-awards API documentation exists; exact response fields and UEI filter behavior were not verified.",
    "geography": "United States federal spending records; precise coverage not verified here.",
    "reporting_period": "Unknown; endpoint documentation snippet does not specify.",
    "update_cadence": "Unknown; undocumented in retrieved evidence.",
    "access_method": "Public API documentation; general API endpoint snippet says authorization is not currently required.",
    "safe_match_classification": "UEI could be a strong legal-entity key if supported by the specific endpoint and independently validated; no UEI-based match is asserted from this evidence."
  },
  {
    "owner": "Florida Department of Health",
    "stable_url": "http://floridahealth.gov/wp-content/uploads/2026/02/ems-matching-grants-awarded.pdf",
    "native_identifiers": ["Recipient/organization name and project line; no stable grant record identifier observed in fetched content."],
    "available_fields": "Organization, funded status, state award, grantee match, total project amount, approved project summary.",
    "geography": "Florida.",
    "reporting_period": "2026 awards; formal program-year boundaries not stated in retrieved evidence.",
    "update_cadence": "Unknown; static award PDF and cadence undocumented.",
    "access_method": "Public downloadable PDF; fetched and saved.",
    "safe_match_classification": "Exact awardee text can support candidate entity matching; no EMS-license crosswalk or asset ownership proof."
  },
  {
    "owner": "Florida Department of Health",
    "stable_url": "https://www.floridahealth.gov/funding-grants/emergency-medical-services-grants",
    "native_identifiers": ["Florida Statutes §401.113; EMS Trust Fund (as stated in snippet)."],
    "available_fields": "Program authority and grant-program description; award fields not verified from snippet.",
    "geography": "Florida.",
    "reporting_period": "Not specified in snippet.",
    "update_cadence": "Unknown; undocumented.",
    "access_method": "Public state-government web page; snippet-only evidence.",
    "safe_match_classification": "Program-authority context only; not a provider or asset identity source."
  },
  {
    "owner": "Virginia Department of Health, Office of Emergency Medical Services",
    "stable_url": "https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf",
    "native_identifiers": ["Award-list code examples include ES-C03/06-26; full identifier semantics not verified."],
    "available_fields": "Recipient name, grant item, award amount, state/local match, average grade and conditions in the fetched listing.",
    "geography": "Virginia.",
    "reporting_period": "July 1, 2026–June 30, 2027.",
    "update_cadence": "Unknown; award-list cadence not documented in retrieved evidence.",
    "access_method": "Public downloadable PDF; fetched and saved.",
    "safe_match_classification": "Named award recipient is a candidate EMS organization match; no license identifier, asset ownership, payment, or deployment crosswalk verified."
  },
  {
    "owner": "Virginia Department of Health, Office of Emergency Medical Services",
    "stable_url": "https://www.vdh.virginia.gov/emergency-medical-services/administration-finance/rsaf-grants-program",
    "native_identifiers": ["Rescue Squad Assistance Fund (RSAF) program name."],
    "available_fields": "Program eligibility/description snippet; detailed fields not verified.",
    "geography": "Virginia.",
    "reporting_period": "Not specified in snippet.",
    "update_cadence": "Unknown; undocumented.",
    "access_method": "Public VDH program webpage; snippet-only evidence.",
    "safe_match_classification": "Eligibility/program context only; not an award-recipient or asset ownership record."
  }
]
```