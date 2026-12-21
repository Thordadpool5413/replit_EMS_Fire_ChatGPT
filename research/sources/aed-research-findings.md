## Key Facts

- **District of Columbia:** The public AED dataset is an inventory of device locations and program information. Documented fields include physical and placement addresses, availability days/hours, manufacturer/model/serial number, battery/electrode types and expiration, and people managing or inspecting AED sites. The dataset is public and offers ArcGIS, OGC, CSV, GeoJSON, KML, and Shapefile access. The page does not establish that the named program personnel or site are the device owner, nor does it identify an EMS/fire provider as owner. (https://catalog.data.gov/dataset/automated-external-defibrillator)
- **New York City:** NYC REMSCO maintains an AED location inventory, including locations required by state public health law and additional NYC public-school locations documented by the Department of Education. The fetched catalog page reports an update on **July 15, 2026** and downloads in JSON, XML, CSV, KML, KMZ, and GeoJSON. Described fields are location-focused; the fetched page does not establish provider ownership. (https://catalog.data.gov/dataset/new-york-city-automated-external-defibrillator-aed-inventory)
- **Maryland:** MIEMSS oversees the Maryland Public Access AED Program. “Public access” describes AED availability at participating business/organization premises before EMS arrives; the fetched About page does not say that registry records or an inventory are publicly queryable, or list public fields. (https://www.marylandaedregistry.org/about)
- **Maine:** Maine EMS search snippet says AED owners are not required to notify the state of their ownership or equipment. This is evidence against assuming a complete statewide owner inventory; page was not fetched. (https://www.maine.gov/ems/AEDregistry; snippet saved at `research/sources/aed-2026-snippets.md`)
- **Hillsborough County, Florida:** The county Fire Rescue page offers adding, modifying, or removing an AED registration in its database. The snippet does not establish public browsing/download access, what fields are exposed, or that these entries represent EMS/fire-owned assets. (https://hcfl.gov/residents/public-safety/fire-rescue/register-an-aed; snippet saved at `research/sources/aed-2026-snippets.md`)
- **Seattle / King County:** Search found an official King County AED registration / registered-owners page, but its result snippet exposed no inventory fields or evidence of public data access. This is not evidence of a Seattle citywide public inventory. (https://kingcounty.gov/en/dept/dph/health-safety/health-centers-programs-services/emergency-medical-services/community-programs/automated-external-defibrillator/registered-owners; snippet saved at `research/sources/aed-2026-snippets.md`)
- Across the evidence reviewed, **public device location, public-access availability, registration, and ownership are distinct concepts**. None of the located records establishes an authoritative, nationwide inventory of AEDs owned by individual EMS/fire agencies.

## Notable Claims Requiring Cross-Reference

- The DC dataset includes site managers/inspectors and device identifiers, but the fetched description does not say those people or the host organization own the AED. Match only to a provider when a source field explicitly identifies the provider/owner and the identity is independently validated.
- NYC’s catalog search preview showed a **March 31, 2026** dataset update, while the fetched catalog page reports **July 15, 2026**. Use the fetched page’s date provisionally; confirm against the live NYC Open Data record before operational use.
- Maryland’s registry branding and public-access program description do not by themselves establish that its device-level registry is public. The homepage snippet says it was updated January 1, 2025 and legacy-data reconciliation was ongoing; this is more than 18 months old as of 2026-11-29 and needs current confirmation.
- Florida’s Hillsborough registration workflow and King County’s registration page establish registration-related processes, not a public downloadable inventory or EMS agency ownership. Their discoverability and fields need direct verification.
- Maine’s snippet says notification is not required, but does not prove that no voluntary, local, or operational AED inventories exist.

## Source Quality Assessment

- **DC Data.gov dataset page — Tier 1 (government data catalog):** Publication date not shown. Fetched page describes public fields and formats; dataset update cadence is not established here.
- **NYC Data.gov dataset page — Tier 1 (government data catalog):** Catalog reports last update July 15, 2026; search preview gave a conflicting March 31, 2026 date. Specific field definitions are linked from dataset distributions.
- **Maryland AED Registry About page — Tier 1 (state-program information; MIEMSS oversight stated):** Publication date not shown. It describes the program but not public registry data access or fields.
- **Maine EMS AED Registry page — Tier 1 (state EMS agency):** Publication date not shown; search snippet only. No notification requirement stated in snippet.
- **Hillsborough County AED registration page — Tier 1 (county government):** Publication date not shown; search snippet only. Snippet establishes a registration-management workflow, not public access.
- **King County EMS registered-owners page — Tier 1 (county government):** Publication date not shown; search snippet only. Snippet provided no inventory details.
- **Maryland AED Registry homepage — Tier 1 (state-program registry page, snippet only):** Publication date not shown; snippet cites a registry update of January 1, 2025 and legacy reconciliation. Treat freshness as stale.

## Gaps & Unanswered Questions

- Whether Maryland’s device-level registry is publicly searchable/downloadable, and which fields are visible without login.
- Whether Florida counties or the state maintain public, exportable inventories, and whether any field explicitly denotes an owning EMS/fire agency rather than a host site or registrant.
- Whether Seattle proper or King County has a public dataset beyond the registration pages surfaced in search.
- Current DC/NYC field dictionaries, identifiers, update cadence, and reporting-period definitions should be checked at the underlying portals before matching. The catalog pages reviewed did not establish a common native agency identifier.
- No source reviewed establishes a safe automated link from an AED site/location to an individual EMS/fire provider. Location-based proximity is not ownership evidence; manual, source-backed verification is necessary.

## Sources

1. **District of Columbia - Automated External Defibrillator** — https://catalog.data.gov/dataset/automated-external-defibrillator — publication date not shown; Tier 1; fetched page: `research/sources/aed-01-dc-registry.md`.
2. **City of New York - New York City Automated External Defibrillator (AED) Inventory** — https://catalog.data.gov/dataset/new-york-city-automated-external-defibrillator-aed-inventory — last update reported July 15, 2026 (search preview differed); Tier 1; fetched page: `research/sources/aed-02-nyc-inventory.md`.
3. **About Maryland AED Registry** — https://www.marylandaedregistry.org/about — publication date not shown; Tier 1; fetched page: `research/sources/aed-03-maryland-about.md`.
4. **AED Registry | Maine Emergency Medical Services** — https://www.maine.gov/ems/AEDregistry — publication date not shown; Tier 1; search snippet saved in `research/sources/aed-2026-snippets.md`.
5. **Register an AED | Hillsborough County, FL** — https://hcfl.gov/residents/public-safety/fire-rescue/register-an-aed — publication date not shown; Tier 1; search snippet saved in `research/sources/aed-2026-snippets.md`.
6. **King County EMS registered AED owners** — https://kingcounty.gov/en/dept/dph/health-safety/health-centers-programs-services/emergency-medical-services/community-programs/automated-external-defibrillator/registered-owners — publication date not shown; Tier 1; search snippet saved in `research/sources/aed-2026-snippets.md`.
7. **Maryland AED Registry homepage** — https://marylandaedregistry.org/ — publication date not shown; snippet states updated January 1, 2025; Tier 1; search snippet saved in `research/sources/aed-2026-snippets.md`.

### Source Metadata (JSON)

```json
[
  {
    "title": "District of Columbia - Automated External Defibrillator",
    "owner": "District of Columbia; dataset catalog publication credited to the DC Office of the Chief Technology Officer",
    "stable_url": "https://catalog.data.gov/dataset/automated-external-defibrillator",
    "native_identifiers": "Not established from fetched page",
    "available_fields": ["AED manufacturer", "make/model", "serial number", "physical address", "placement location", "availability days/hours", "battery/electrode type and expiration", "site program managers/inspectors"],
    "geography": "District of Columbia",
    "reporting_period": "Not stated",
    "update_cadence": "Unknown; not documented in fetched page",
    "access_method": "Public catalog; ArcGIS GeoService, OGC WMS, CSV, GeoJSON, KML, Shapefile, ArcGIS Hub",
    "safe_match_classification": "Location/inventory evidence only. No confirmed EMS/fire asset owner or provider identifier; do not infer ownership from site manager, site location, or proximity.",
    "evidence": "research/sources/aed-01-dc-registry.md"
  },
  {
    "title": "NYC Automated External Defibrillator (AED) Inventory",
    "owner": "NYC REMSCO maintains inventory; NYC Department of Education documents additional public-school locations",
    "stable_url": "https://catalog.data.gov/dataset/new-york-city-automated-external-defibrillator-aed-inventory",
    "native_identifiers": "Not established from fetched page; field/distribution descriptions linked from catalog",
    "available_fields": ["AED location information; complete field list not established in fetched-page answer"],
    "geography": "New York City",
    "reporting_period": "Not stated",
    "update_cadence": "Unknown; last update reported July 15, 2026, cadence not documented",
    "access_method": "Open data catalog downloads: JSON, XML, CSV, KML, KMZ, GeoJSON",
    "safe_match_classification": "Location evidence only. No owner/provider field confirmed; not safe to match as EMS/fire-owned assets without explicit owner evidence.",
    "evidence": "research/sources/aed-02-nyc-inventory.md"
  },
  {
    "title": "About Maryland AED Registry",
    "owner": "MIEMSS oversees the Maryland Public Access AED Program",
    "stable_url": "https://www.marylandaedregistry.org/about",
    "native_identifiers": "Unknown; not stated",
    "available_fields": "Unknown; page does not identify disclosed fields",
    "geography": "Maryland",
    "reporting_period": "Not stated",
    "update_cadence": "Unknown; not documented",
    "access_method": "Program information page fetched; public access to registry data not established",
    "safe_match_classification": "No device-level public records or owner/provider identifiers confirmed; no match.",
    "evidence": "research/sources/aed-03-maryland-about.md"
  },
  {
    "title": "AED Registry | Maine Emergency Medical Services",
    "owner": "Maine Emergency Medical Services",
    "stable_url": "https://www.maine.gov/ems/AEDregistry",
    "native_identifiers": "Unknown",
    "available_fields": "Unknown from snippet",
    "geography": "Maine",
    "reporting_period": "Not stated",
    "update_cadence": "Unknown",
    "access_method": "Official state EMS webpage; snippet says owner notification is not required; inventory access not established",
    "safe_match_classification": "No statewide complete owner inventory established; no match.",
    "evidence": "research/sources/aed-2026-snippets.md"
  },
  {
    "title": "Register an AED | Hillsborough County, FL",
    "owner": "Hillsborough County Fire Rescue",
    "stable_url": "https://hcfl.gov/residents/public-safety/fire-rescue/register-an-aed",
    "native_identifiers": "Unknown from snippet",
    "available_fields": "Unknown from snippet",
    "geography": "Hillsborough County, Florida",
    "reporting_period": "Not stated",
    "update_cadence": "Unknown",
    "access_method": "County web registration workflow to add, modify, or remove a registration; public query/download not established",
    "safe_match_classification": "Registration workflow only; no public owner/provider match established.",
    "evidence": "research/sources/aed-2026-snippets.md"
  },
  {
    "title": "King County EMS registered AED owners",
    "owner": "King County Public Health / EMS (official page; search-result title)",
    "stable_url": "https://kingcounty.gov/en/dept/dph/health-safety/health-centers-programs-services/emergency-medical-services/community-programs/automated-external-defibrillator/registered-owners",
    "native_identifiers": "Unknown from snippet",
    "available_fields": "Search snippet showed no inventory fields",
    "geography": "King County, Washington; not established as Seattle citywide coverage",
    "reporting_period": "Not stated",
    "update_cadence": "Unknown",
    "access_method": "Official registered-owner page URL found; public downloadable inventory not established from snippet",
    "safe_match_classification": "No public inventory fields or AED asset owner evidence confirmed; no match.",
    "evidence": "research/sources/aed-2026-snippets.md"
  },
  {
    "title": "Maryland AED Registry homepage",
    "owner": "Maryland AED Registry; homepage associated with MIEMSS Maryland program",
    "stable_url": "https://marylandaedregistry.org/",
    "native_identifiers": "Unknown from snippet",
    "available_fields": "Unknown from snippet",
    "geography": "Maryland",
    "reporting_period": "Not stated",
    "update_cadence": "Unknown; snippet reports registry updated January 1, 2025 and legacy reconciliation in progress",
    "access_method": "Homepage; public record access not established by snippet",
    "safe_match_classification": "No device-level public fields or owner/provider match established.",
    "evidence": "research/sources/aed-2026-snippets.md"
  }
]
```