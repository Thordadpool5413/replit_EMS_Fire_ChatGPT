# North Carolina county EMS identity and claims mapping

The [North Carolina Office of State Fire Marshal directory](https://www.ncosfm.gov/nc-fire-department-rescue-ems-directory-including-fdid) published on November 4, 2026 provides OSFM identifiers and county roster scope. The new mapper uses the exact archived edition, the bundled November NPPES organization records, the existing address snapshot and positive 2024 Original Medicare emergency ground ambulance evidence. Distinct state identifiers and organizational NPIs remain visible as separate source identifiers on the same operating profile.

The first batch processes conventional county EMS and county ambulance service names. It requires one qualifying organization, a matching county government or operating name, an ambulance taxonomy, an emergency ground ambulance billing record and agreement on county, ZIP or municipality. An existing competing provider identity or contrary county evidence holds the row for review. The generated crosswalk retains the state roster page, agency ID, county FIPS, organizational NPI and locality match basis. The four pending rows are Caswell, Martin, Surry and Union. Other state roster formats and ownership models remain outside this cohort.

Operating names and source links render on the existing public provider profile. The existing claims loader reads the organization's retained CMS records. The state roster can supply a county directory association when a physical location has yet to be matched. Physical map points retain their original location evidence. The existing Durham County EMS route and equipment and procurement evidence remain available.

To regenerate the snapshot, download the official PDF edition and run `python3 scripts/map-north-carolina-county-ems.py /path/to/directory.pdf`. Add `--check` to verify that the checked in crosswalk matches the pinned source. The state profile assembly checks each qualifying row's canonical route, operating name, EMS classification and county association.

## Verified build results

| Measure | Before | After |
| --- | ---: | ---: |
| North Carolina provider profiles | 1,525 | 1,562 |
| North Carolina profiles with a county association | 1,519 | 1,556 |
| North Carolina profiles with Medicare evidence | 67 | 104 |
| North Carolina profiles with Medicaid evidence | 78 | 115 |
| Nationwide provider profiles | 45,389 | 45,426 |

The operating identity crosswalk covers 39 profiles, including Durham and Stokes, which were already in the directory. All 39 exact routes match the roster's county and show attributable Medicare evidence in the built snapshots. Sixteen rely on the roster's county association without a physical location match. The identity expansion adds no equipment inventory or clinical outcome observations. The combined build retains the existing OpenFEMA evidence and recomputes award joins against its directory.

The production build, 734 unit tests, workspace persistence, regeneration against the pinned OSFM edition, coverage reconciliation and continuity passed. Local Chromium verified Alexander, Cabarrus, Stokes and Wake source records at 1366 and 390 pixels. The live Replit directory omitted Durham, Alexander and Wake when checked against this build.
