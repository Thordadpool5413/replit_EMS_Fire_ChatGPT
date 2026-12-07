# OpenFEMA Public Assistance category-E acquisition

Retrieved 2026-11-30 for the local Replit application build. This source is
public institution/project evidence. It does not access a customer record,
private database, or production environment.

## Official source and field meaning

- Dataset API (version 2):
  <https://www.fema.gov/api/open/v2/PublicAssistanceGrantAwardActivities>
- Official field dictionary:
  <https://www.fema.gov/api/open/v1/OpenFemaDataSetFields?%24filter=openFemaDataSet%20eq%20%27PublicAssistanceGrantAwardActivities%27%20and%20datasetVersion%20eq%202>
- FEMA dataset portal:
  <https://www.fema.gov/openfema-data-page/public-assistance-grant-award-activities-v2>

The field dictionary defines `applicantName` as the applying eligible
government or private nonprofit entity, `applicantId` as its unique FEMA
Public Assistance applicant identifier, `stateAbbreviation` as the applicant
state, and `county` as the applicant's county/parish/borough or other
political subdivision. The county field is kept as source context, never used
as a provider service-area or profile-location join.

`damageCategoryCode` value `E - Buildings and Equipment` covers buildings,
contents, systems, heavy equipment, and vehicles. It does not establish an
itemized EMS device, a ZOLL or competing manufacturer, a supplier, purchase
completion, payment, delivery, or present inventory. `projectTitle` is retained
as FEMA's project description, not converted into an equipment asset.

`federalShareObligated` may be partial, can be negative when funds are
de-obligated, and does not necessarily include earlier or later obligations.
`versionNumber` distinguishes project revisions. Versions are rendered as
separate dated observations; they are not summed. Only source records with
eligible status `E` and funding status `O` (obligated) are attached. Signed
zero-dollar and ineligible/cancelled rows are not presented as awards.

## Acquisition and identity rules

The refresh script makes four source-filtered applicant-name searches:
`Fire`, `EMS`, `Ambulance`, and `Rescue`, restricted to category E. Each query
uses FEMA counts, 1,000-row pages, ordered IDs, and duplicate checks. The
resulting 2,650 distinct source rows span 47 state/territory jurisdictions and
obligation dates from 1998-12-15 to 2026-11-18. The source field dictionary
reports its latest relevant field refresh as 2026-07-21.

The app's provider directory covers 50 states and DC, not territories. In that
scope, 2,534 source rows include 2,324 eligible and obligated rows. Of those,
902 observations attach to 432 exact, unique same-state canonical provider
profiles across 38 states. Matching uses the existing documented recipient
name normalization and canonical provider crosswalk. No county or proximity
match is used. 132 rows with multiple canonical owners and 1,290 rows with no
profile-name match remain unattached. 116 territorial rows (86 eligible and
obligated) remain in the retained acquisition but are not routed to a provider
profile. Signed-zero and ineligible records are excluded from the award display.

Source-native `id` is retained in the acquired edition for traceability, but
FEMA documents that record UUIDs can change between refreshes. The visible
source link instead queries stable applicant, disaster, project worksheet and
version fields. The in-app evidence ID is based on applicant, disaster, project
worksheet, version, obligation date, and amount; repeated identical rows are
deduplicated.

## Replit display path

`scripts/data/refresh_fema_public_assistance.py` writes the retained source
edition to
`artifacts/ems-territory-intelligence/build/data/fema-public-assistance-e.json.gz`.
`build/departmentAwards.ts` joins only exact unique same-state names and writes
per-state `awards-{state}.json` assets. `loadDepartmentBrief` shares the
resulting funding evidence with the existing public provider profile and the
saved-profile view. Existing directory county relationships continue to
control state/county browsing. FEMA's applicant county appears only as a
source-reported applicant jurisdiction.

The integration is local and does not write PostgreSQL or production. The
current edition's source-to-profile counts are recorded in
`SOURCE_REGISTRY.json`; the build-generated `DATA_COVERAGE_REPORT.json`
measures state and county profile coverage. Production publication remains
separate.

## Remaining work

This is a meaningful nationwide funding acquisition increment, not completion
of nationwide data mapping. Applicant-name queries can miss organizations
whose name does not include one of the four terms. The unmatched and ambiguous
rows need authoritative operating-identity review. Category E does not fill
provider-specific equipment inventories, suppliers, itemized purchasing,
clinical outcomes, all grant programs, or current operation status.
