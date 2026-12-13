# Idaho EMSAVE FY2022–FY2026 vehicle-award evidence

## Result

The official Idaho Bureau of EMS report contains 35 vehicle-award table rows
across FY2022, FY2023, FY2024, FY2025 and FY2026. The six FY2025 rows were
cross-checked against the previously imported detailed FY2025 schedule and
excluded from the new dataset. The other 29 rows are retained as separate,
source-linked award observations.

Six rows now attach to six existing provider profiles after individual
identity review:

| Report row | Award-report county | Existing provider profile | Identity evidence |
| --- | --- | --- | --- |
| FY2022-1 | Bannock | Bannock County Ambulance District | Exact CMS NPPES organization name, Pocatello location and ambulance taxonomy; Idaho program describes the award recipient cohort as licensed EMS agencies |
| FY2022-2 | Bingham | Blackfoot Fire Department | Exact organization and locality in Idaho Fire Marshal directory; same state-qualified USFA FDID |
| FY2022-9 | Valley | Cascade Rural Fire Protection District | Official directory name/locality and same state-qualified USFA FDID |
| FY2024-1 | Adams | Council Valley Ambulance | Exact CMS NPPES organization name, Council location and ambulance taxonomy; Idaho program describes the recipient cohort as licensed EMS agencies |
| FY2026-2 | Boise | Garden Valley Fire Protection District | Official directory name/locality and same state-qualified USFA FDID |
| FY2026-4 | Gooding | Hagerman Fire Protection District | Official directory name/locality and same state-qualified USFA FDID |

The old FY2025 Bannock County Ambulance District row was also linked to the same
NPI after review. It remains the original FY2025 observation; the multi-year
report's duplicate FY2025 row is not inserted as another event. This adds four
profiles with a funding observation (Bannock, Council Valley, Garden Valley and
Hagerman); Blackfoot and Cascade had other funding evidence already.

All 23 new report rows not individually linked remain candidate evidence. The
FY2025 detailed schedule now has 37 unattached rows. In particular, East Boise,
Marsing and Lincoln County EMS have multiple plausible same-locality NPI
identities; no row is assigned to one of them by name or proximity alone.

## Sources and reproducibility

- Idaho Bureau of EMS, [FY2022–FY2026 EMSAVE report](https://ems.idaho.gov/wp-content/uploads/2026/06/FY22-FY26-EMSAVE-Report_Final.pdf).
- The vehicle award tables are Figures 3–7 on PDF pages 7–11. The retained PDF
  SHA-256 is `69fbb80ffe27ceaba58581ce78f3ae2bee59cfcea3ff80a3fc0e1ec40539b69b`.
- The pinned layout-text SHA-256 is
  `5771c61e9a0c97e34f11228fbf6843290f0fdc8f1b474dce70a5a578cf3af3cb`.
- The [Idaho EMS Agencies page](https://ems.idaho.gov/agencies/) describes
  agency licensing and points to public agency lookup resources. No login,
  CAPTCHA, or restricted lookup was used.
- Fire identity checks used Idaho's [State Fire Marshal directory](https://doi.idaho.gov/state-fire-marshal/fire-department-directory/)
  and the existing state-qualified USFA directory row.
- EMS identity checks used the public CMS NPPES API for NPI 1962485946 and
  1861558868. NPPES is identity corroboration, not proof of a current ambulance
  license or service area; the award program's licensed-agency eligibility is
  retained as separate context.

`build/importIdahoEmsaveVehicleAwards.ts` verifies both pinned fingerprints,
parses all five year tables, requires the expected row counts and consecutive
ordinals, then checks each repeated FY2025 recipient and amount against the
existing six-row detailed schedule before excluding those duplicates.

## Where the facts display

The data is included in the existing state award source module and shared brief.
The same `ProviderEquipmentFunding` component renders it on anonymous public
profiles and saved provider profiles. A source field named **Award report
county** preserves the county printed in the source and explicitly does not
overwrite provider headquarters, county placement or service area.

This source is bundled with the Replit application and its public profile build.
It was **not inserted into PostgreSQL**, did not modify saved agency records,
and was not published to production. It does not add an import route or bypass
workspace authorization.

## What the source does not establish

These are grant award observations, not purchase orders, expenditure or payment
records. The report does not confirm vehicle delivery, commissioning, current
inventory, manufacturer/model, seller/supplier, the last equipment vendor or
clinical outcomes. A row's county is a source-reported award field, not a
provider's verified base or service territory. Equipment totals in the report
are aggregate and are not assigned to recipients.

This is an Idaho funding-data increment only. Nationwide provider acquisition,
the held identity queue, equipment inventory, supplier history, grants outside
this source and clinical/outcome evidence remain incomplete.
