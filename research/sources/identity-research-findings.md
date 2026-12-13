## Key Facts

- **The clearest public department crosswalk is NERIS ↔ legacy FDID, but use the state as part of the match.** NERIS’s public department layer documents `neris_id` as its own unique agency ID and `internal_id` as the legacy FDID used for linkage; its station layer has a station `neris_id` plus `department_neris_id`. The layer includes department, station, jurisdiction, and unit layers. USFA separately says states assign FDIDs and the same FDID may occur in multiple states. Treat `state + FDID` as the candidate crosswalk—not a bare FDID—and confirm identity against a source agency record. ([NERIS dataset](https://hub.arcgis.com/datasets/0ac459746be44023a1b33ba00bb5f628); [USFA registry download](https://apps.usfa.fema.gov/registry/download))
- **NERIS is not documented as a complete census of every US fire/EMS provider.** Its public layer covers active departments in NERIS and the page says records are reported by departments or supplied through partners; it changes daily as departments engage. No completeness denominator or reporting period is specified. Its department/station locations and unit counts do not establish who owns an ambulance or other EMS asset. ([NERIS dataset](https://hub.arcgis.com/datasets/0ac459746be44023a1b33ba00bb5f628))
- **USFA’s public registry provides department-level identifiers and attributes, not an individual responder crosswalk.** Its national download covers the 50 states and territories and provides Department ID/FDID, name, headquarters and mailing addresses, county, contact fields, department/organization type, station count, staffing counts, and primary emergency-management status. A separate station download is limited to registered departments that provided station information. The page does not document an update cadence or reporting period. ([USFA registry download](https://apps.usfa.fema.gov/registry/download))
- **NEMSIS public-release data cannot be used to match EMS agencies.** NEMSIS explicitly says the public dataset does not identify EMS agencies, states, patients, or receiving hospitals. Its page describes the 2025 release as 63,635,893 activations submitted by 14,801 agencies in 54 states and territories during calendar 2025, while cautioning that submissions may not represent all state events and state submission criteria vary. The dataset is request-accessed; the page does not state a refresh cadence. ([NEMSIS public-release data](https://nemsis.org/using-ems-data/request-research-data))
- **NPI is a health-provider identifier, not a verified EMS/fire employer or service-area key.** The CMS fact-sheet search excerpt says the NPI was adopted as a standard unique identifier for health care providers. The NPPES registry search excerpt exposes NPI number, NPI type (individual/organization), and taxonomy search options, but the reviewed official excerpts do **not** provide the requested credentialing disclaimer. Do not treat an NPI alone as proof of current licensure, credentialing, employment, department affiliation, or operational service. ([CMS NPI Fact Sheet](https://www.cms.gov/files/document/npi-fact-sheet.pdf); [NPPES Registry](https://npiregistry.cms.hhs.gov/))
- **Comparison with existing app source models (read-only):** `providerProfileEvidence.ts` attaches identity sources to a profile keyed by a registry key, and supports station directories, contacts, service areas, and other evidence. It does not itself define a universal typed crosswalk or coverage/refresh metadata. `providerBillingIdentity.ts` makes a deliberately narrow billing-only link: exact organization name + city + five-digit ZIP, requiring a unique NPI match in both directions; its comment says not to merge NPPES identity into operational facts. That restraint is consistent with these public-source limits. The model should not infer asset ownership from a station location or EMS agency identity from an NEMSIS public-release record.

## Notable Claims Requiring Cross-Reference

- **NPI credentialing disclaimer:** CMS’s surfaced excerpts confirm NPI’s identification role but did not surface an official disclaimer that the NPI is not a credential or licensure check. The claim is a prudent matching limit, but its exact CMS wording remains unverified here; obtain and review the full authoritative NPPES/CMS documentation before quoting a formal disclaimer.
- **NERIS-to-FDID crosswalk:** NERIS explicitly labels `internal_id` as legacy FDID for linkage, while USFA says FDID is state-assigned and non-unique across states. Verify that a particular NERIS row’s state and internal ID correspond to the intended USFA department; the fields do not justify a national bare-FDID join.
- **Coverage:** NERIS describes active departments in NERIS, and USFA offers a registry list, but the reviewed pages do not provide a common denominator or evidence that either is exhaustive for all individual EMS/fire providers. NEMSIS agency counts describe submitters, not a public agency roster.
- **Station versus asset ownership:** NERIS and USFA publish station location/address information and, in NERIS, unit counts. Neither reviewed source establishes legal ownership of the station, ambulance, or other EMS equipment. Confirm ownership separately from a public owner/operator record.

## Source Quality Assessment

- **NERIS Public Fire Departments | ArcGIS Hub — Tier 1 institutional/official partnership.** Dataset operated by UL Research Institutes’ Fire Safety Research Institute in collaboration with USFA and the American Fire Service. Published Dec. 4, 2025; dataset page showed update Nov. 27, 2026 and says it updates daily. Strong for its field definitions and stated coverage, not completeness beyond active NERIS participants.
- **Request Research Data — NEMSIS — Tier 1 academic/official program source.** Live page is undated; it reports the 2025 calendar-year release and links to a May 2026 press release. Strong first-party evidence for data scope and the explicit agency-identification limitation.
- **Download Departments — USFA — Tier 1 government.** Live page is undated; reporting period and update cadence are undocumented there. Strong primary source for registry fields, state-assigned FDID caveat, and station-download limitation.
- **The National Provider Identifier (NPI) Fact Sheet — CMS — Tier 1 government.** December 2024 (older than 18 months as of Nov. 29, 2026); the identifier standard is relatively stable, but use current NPPES documentation for present registry behavior. This research used the search excerpt only.
- **NPPES NPI Registry — CMS/HHS — Tier 1 government.** Live page, publication date not stated; its excerpt specifies a query-limit notice effective June 25, 2024. Search-result excerpt only; it does not establish credentialing status.
- **NPI: What You Need to Know — CMS — Tier 1 government.** Publication date not shown in the search excerpt. Search-result excerpt only, so the narrow identifier description should not be stretched into a credentialing claim.

## Gaps & Unanswered Questions

- No authoritative, national public crosswalk from individual EMTs/paramedics/firefighters to their current employer, agency, credential status, or service territory was established in this research.
- The official CMS credentialing disclaimer and the underlying NPPES definitions/limitations need a direct full-page review; only search excerpts were saved for CMS/NPPES sources.
- NEMSIS state configuration repositories are state-specific and versioned, but this research did not establish a public, standardized agency-identifier crosswalk or validate state-unique-number availability state by state.
- USFA’s page does not document freshness cadence or a common data “as of” period. NERIS’s daily update statement does not quantify enrollment completeness or data validation.
- Publicly listed stations and station-level unit counts do not answer asset title, operator, lease, deployment, or shared-service ownership. Those require separate authoritative local records.

## Sources

1. **NERIS Public Fire Departments | ArcGIS Hub** — https://hub.arcgis.com/datasets/0ac459746be44023a1b33ba00bb5f628 — published Dec. 4, 2025; page updated Nov. 27, 2026 — Tier 1 institutional/official partnership — fetched evidence: `research/sources/identity-01-neris-public-departments.md`.
2. **Request Research Data — NEMSIS** — https://nemsis.org/using-ems-data/request-research-data — live page undated; describes 2025 calendar-year data — Tier 1 academic/official program — fetched evidence: `research/sources/identity-02-nemsis-public-release.md`.
3. **Download Departments — USFA** — https://apps.usfa.fema.gov/registry/download — undated — Tier 1 government — fetched evidence: `research/sources/identity-03-usfa-registry-download.md`.
4. **The National Provider Identifier (NPI) Fact Sheet — CMS** — https://www.cms.gov/files/document/npi-fact-sheet.pdf — December 2024 — Tier 1 government — search excerpt saved in `research/sources/identity-2026-snippets.md`.
5. **NPPES NPI Registry — CMS/HHS** — https://npiregistry.cms.hhs.gov/ — undated live page; snippet notes query-limit notice effective June 25, 2024 — Tier 1 government — search excerpt saved in `research/sources/identity-2026-snippets.md`.
6. **NPI: What You Need to Know — CMS** — https://www.cms.gov/files/document/icn902603npibookletpdf — date not shown in snippet — Tier 1 government — search excerpt saved in `research/sources/identity-2026-snippets.md`.

```json
[
  {
    "source": "NERIS Public Fire Departments | ArcGIS Hub",
    "owner": "UL Research Institutes' Fire Safety Research Institute operates NERIS in collaboration with USFA and the American Fire Service",
    "stable_url": "https://hub.arcgis.com/datasets/0ac459746be44023a1b33ba00bb5f628",
    "native_identifiers": ["neris_id (agency; unique NERIS agency identifier)", "internal_id (legacy FDID)", "station neris_id", "department_neris_id (station-parent link)"],
    "available_fields": ["agency name and HQ address", "state and ZIP", "station/unit counts", "department/entity/staffing type", "EMS/fire service offerings", "EMS-only and firefighter staffing counts", "station name/address/unit count", "jurisdiction polygons", "export_date"],
    "geography": "Fire departments operating in the United States; layer is for active departments in NERIS, not a documented complete census",
    "reporting_period": "Current active NERIS records/snapshot; no reporting period specified",
    "update_cadence": "Daily, as departments engage with NERIS (page statement); individual feature-service timestamp shown Nov. 27, 2026",
    "access_method": "Public ArcGIS Hub dataset with department, station, jurisdiction, and unit layers; linked feature service",
    "safe_match_classification": "Department-level candidate crosswalk via NERIS internal_id and state-qualified FDID; confirm the same state and department. NERIS neris_id identifies agency; station ID links to parent department. Not an individual responder ID or asset-ownership proof.",
    "publication_date": "2025-12-04",
    "evidence_path": "research/sources/identity-01-neris-public-departments.md"
  },
  {
    "source": "Request Research Data — NEMSIS",
    "owner": "NEMSIS public-release program (the page does not specify the underlying data owner/operator)",
    "stable_url": "https://nemsis.org/using-ems-data/request-research-data",
    "native_identifiers": [],
    "available_fields": ["public-release research EMS activation data; the page explicitly says the release does not identify EMS agencies, patients, receiving hospitals, or reporting states"],
    "geography": "2025 release submitted by agencies serving 54 states and territories; not all events in each state are necessarily represented",
    "reporting_period": "Calendar year 2025",
    "update_cadence": "Unknown; not documented on page",
    "access_method": "Request through NEMSIS Help Desk Ticket; page permits requesting a single year for an initial request",
    "safe_match_classification": "No agency identity crosswalk possible from this public-release dataset; do not match activation records to individual agencies.",
    "publication_date": "Undated live page; linked press release is dated May 2026",
    "evidence_path": "research/sources/identity-02-nemsis-public-release.md"
  },
  {
    "source": "Download Departments — USFA National Fire Department Registry",
    "owner": "U.S. Fire Administration (USFA), U.S. government registry",
    "stable_url": "https://apps.usfa.fema.gov/registry/download",
    "native_identifiers": ["Department ID / FDID (assigned by individual states; may duplicate across states)"],
    "available_fields": ["department name", "HQ and mailing addresses", "phone/fax", "county", "website", "department and organization type", "station count", "active firefighter and nonfirefighting staff counts", "primary emergency-management department status", "optional station addresses for departments that supplied them"],
    "geography": "National list states it includes all 50 states and U.S. territories; state-level downloads also offered",
    "reporting_period": "Unknown; not documented on page",
    "update_cadence": "Unknown; not documented on page",
    "access_method": "Public CSV downloads by state, national list, and station list",
    "safe_match_classification": "Use state + FDID as a candidate department key; never use bare FDID nationally. Department-level, not individual staff identity. Station address is not evidence of EMS asset ownership; station list only includes registered departments that provided information.",
    "publication_date": "Undated live page",
    "evidence_path": "research/sources/identity-03-usfa-registry-download.md"
  },
  {
    "source": "The National Provider Identifier (NPI) Fact Sheet",
    "owner": "Centers for Medicare & Medicaid Services (CMS), HHS",
    "stable_url": "https://www.cms.gov/files/document/npi-fact-sheet.pdf",
    "native_identifiers": ["NPI (standard unique identifier for health care providers; format not specified in search excerpt)"],
    "available_fields": ["Search excerpt establishes the NPI identifier role only; field list not available in excerpt"],
    "geography": "U.S. federal program; geographic coverage not stated in saved excerpt",
    "reporting_period": "Not stated",
    "update_cadence": "Unknown; not documented",
    "access_method": "Public CMS PDF",
    "safe_match_classification": "NPI is evidence of a health-provider identifier only. Do not treat as proof of current licensure/credentialing, employer affiliation, fire/EMS operational agency identity, or service territory; the formal CMS credentialing disclaimer was not verified in the excerpt.",
    "publication_date": "December 2024",
    "evidence_path": "research/sources/identity-2026-snippets.md"
  },
  {
    "source": "NPPES NPI Registry",
    "owner": "Centers for Medicare & Medicaid Services (CMS), HHS",
    "stable_url": "https://npiregistry.cms.hhs.gov/",
    "native_identifiers": ["NPI number", "NPI type (individual or organization)"],
    "available_fields": ["NPI number, NPI type, and taxonomy description are visible in saved search excerpt; full record fields not reviewed here"],
    "geography": "U.S. national registry; scope not detailed in saved search excerpt",
    "reporting_period": "Current registry records; no period stated",
    "update_cadence": "Unknown; not documented in excerpt",
    "access_method": "Public web registry; search queries rate-limited (effective 2024-06-25 per snippet); bulk registry queries directed to DDS file",
    "safe_match_classification": "Candidate cross-reference to a specific NPPES entity, not proof of credentialing or affiliation to a fire/EMS operating agency; organization-level association requires independent corroboration.",
    "publication_date": "Undated live page; query-limit notice effective 2024-06-25",
    "evidence_path": "research/sources/identity-2026-snippets.md"
  },
  {
    "source": "NPI: What You Need to Know",
    "owner": "Centers for Medicare & Medicaid Services (CMS), HHS",
    "stable_url": "https://www.cms.gov/files/document/icn902603npibookletpdf",
    "native_identifiers": ["NPI (unique identification number for covered health care providers)"],
    "available_fields": ["Search excerpt describes NPI purpose only; record fields not stated"],
    "geography": "U.S. covered-provider program; geographic limits not stated in saved excerpt",
    "reporting_period": "Not stated",
    "update_cadence": "Unknown; not documented",
    "access_method": "Public CMS PDF",
    "safe_match_classification": "Supports that NPI identifies a covered health care provider, but the excerpt cannot substantiate credentialing status or operational EMS/fire affiliation.",
    "publication_date": "Not stated in saved search excerpt",
    "evidence_path": "research/sources/identity-2026-snippets.md"
  }
]
```