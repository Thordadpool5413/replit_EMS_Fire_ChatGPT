# Nationwide ground ambulance provider reconciliation

This build reuses the existing provider and claims loaders across all 50 states and Washington, DC. It reviews 8,268 distinct organization NPI records with positive 2024 Original Medicare emergency ground ambulance activity. The source cohort excludes agencies absent from that release. It supplies neither a count of all licensed operators nor an estimate of all transports.

The starting point is commit `909cff9c9191b39a8b36af0edae2a1ea11e605f8`. The repeatable matcher hashes the retained NPPES Other Name and CMS/USFA reciprocal source reports. It reads each state’s registry, catalog, existing crosswalks and location records. The [CMS NPPES release](https://download.cms.gov/nppes/NPI_Files.html) defines the Other Name reference. [Original Medicare by provider and service](https://catalog.data.gov/dataset/medicare-physician-other-practitioners-by-provider-and-service-f9cd9) supplies the published emergency service observations.

For an operating profile, the active organization must have qualifying ambulance taxonomy, a unique explicit CMS DBA that agrees with the municipality or county legal name, compatible directory geography and no unresolved operating identity collision. For existing profiles, billing associations require a reciprocal CMS/USFA source match, an equivalent fire organization name with the same original street, city and ZIP, or an exact CMS DBA supported by the agency’s own ambulance record. Existing associations take precedence. Public claims stay attributed to their source NPI.

Connecticut Westport EMS is the town’s civilian ambulance service. Its current county equivalent comes from the official Western planning region directory. Honolulu EMS is the city and county’s separate Emergency Medical Services Division. Washington DC, Olive Branch, Mississippi, and Burlington, Vermont, use existing fire profiles with the corresponding fire agency ambulance evidence. The rules leave coordinates and service area tied to their existing sources.

[Westport EMS](https://www.westportct.gov/government/departments-a-z/emergency-medical-services) · [Connecticut planning regions](https://portal.ct.gov/-/media/OPM/IGPP/Municipal-Directories/Municipalities-Planning-Region-COG.pdf#page=5) · [Honolulu EMS](https://emergencyservices.honolulu.gov/contact-us/) · [DC Fire and EMS billing](https://fems.dc.gov/page/ambulance-billing-policy) · [Olive Branch EMS](https://www.obms.us/175/EMS-Division) · [Burlington EMS](https://www.burlingtonvt.gov/175/Emergency-Medical-Services)

The build adds 154 public operating profiles and 153 billing links on existing profiles across 273 county equivalents. Of the billing links, 131 use reciprocal source evidence, 19 use the exact name and address match, and 3 use the corroborated agency records. The state breakdown records both additions and outstanding source or identity gaps.

| State | Reviewed NPIs | New EMS profiles | New billing links | Still unresolved | Ineligible or inactive |
| --- | ---: | ---: | ---: | ---: | ---: |
| AK | 35 | 1 | 2 | 20 | 0 |
| AL | 117 | 1 | 2 | 38 | 1 |
| AR | 58 | 2 | 2 | 19 | 4 |
| AZ | 104 | 0 | 4 | 24 | 2 |
| CA | 237 | 1 | 2 | 81 | 3 |
| CO | 136 | 7 | 1 | 27 | 0 |
| CT | 135 | 1 | 0 | 30 | 0 |
| DC | 2 | 0 | 1 | 0 | 0 |
| DE | 59 | 0 | 5 | 7 | 2 |
| FL | 164 | 1 | 7 | 105 | 2 |
| GA | 154 | 2 | 2 | 92 | 2 |
| HI | 3 | 1 | 0 | 0 | 0 |
| IA | 195 | 8 | 4 | 114 | 5 |
| ID | 61 | 5 | 1 | 18 | 1 |
| IL | 492 | 7 | 12 | 172 | 4 |
| IN | 201 | 2 | 5 | 111 | 1 |
| KS | 121 | 22 | 1 | 67 | 11 |
| KY | 160 | 1 | 2 | 63 | 0 |
| LA | 36 | 1 | 0 | 9 | 0 |
| MA | 273 | 1 | 9 | 198 | 4 |
| MD | 96 | 2 | 2 | 32 | 2 |
| ME | 137 | 0 | 1 | 98 | 1 |
| MI | 224 | 2 | 4 | 139 | 4 |
| MN | 138 | 2 | 4 | 74 | 3 |
| MO | 177 | 1 | 0 | 36 | 5 |
| MS | 26 | 0 | 1 | 4 | 0 |
| MT | 74 | 5 | 1 | 23 | 0 |
| NC | 151 | 19 | 0 | 42 | 2 |
| ND | 72 | 1 | 0 | 4 | 2 |
| NE | 173 | 6 | 2 | 91 | 2 |
| NH | 111 | 0 | 6 | 85 | 0 |
| NJ | 224 | 4 | 1 | 87 | 3 |
| NM | 59 | 0 | 3 | 38 | 2 |
| NV | 38 | 2 | 2 | 16 | 0 |
| NY | 554 | 1 | 6 | 117 | 2 |
| OH | 776 | 3 | 15 | 512 | 5 |
| OK | 100 | 0 | 7 | 43 | 2 |
| OR | 102 | 7 | 0 | 14 | 4 |
| PA | 534 | 2 | 5 | 58 | 9 |
| RI | 48 | 0 | 1 | 28 | 0 |
| SC | 74 | 0 | 1 | 28 | 0 |
| SD | 91 | 2 | 1 | 33 | 5 |
| TN | 95 | 14 | 1 | 41 | 0 |
| TX | 480 | 2 | 12 | 260 | 3 |
| UT | 71 | 6 | 0 | 47 | 0 |
| VA | 227 | 0 | 1 | 103 | 0 |
| VT | 62 | 0 | 1 | 20 | 0 |
| WA | 182 | 0 | 2 | 57 | 1 |
| WI | 301 | 7 | 10 | 134 | 12 |
| WV | 112 | 1 | 0 | 32 | 0 |
| WY | 16 | 1 | 1 | 6 | 1 |
| **Total** | **8,268** | **154** | **153** | **3,497** | **112** |

The balance is 4,352 records already represented in the baseline. The unresolved records include 3,128 requiring stronger source evidence, 344 with existing identity conflicts, 17 with unresolved locality and 8 ambiguous candidates. The 112 ineligible or inactive records are outside the automatic association.

Reproduce with `python3 scripts/data/reconcile_national_ambulance_profiles.py /path/to/pinned/dist/public/data/providers --check`. The app publishes the 51 jurisdiction ledger at `/data/providers/national-ambulance-reconciliation.json`. Provider and county counts in DATA_COVERAGE_REPORT.json reconcile the build’s actual profiles and evidence.

## Measured build and validation

| Public coverage measure | Before | After |
| --- | ---: | ---: |
| Directory profiles | 45,426 | 45,580 |
| Profiles with a county directory association | 45,157 | 45,311 |
| Profiles with Medicare evidence | 5,140 | 5,447 |
| Profiles with Medicaid evidence | 4,274 | 4,496 |
| Profiles with funding evidence | 8,441 | 8,456 |
| Profiles with equipment evidence | 54 | 54 |
| Profiles with a quality brief measure | 15 | 15 |

The production build, the pinned source regeneration check, all 735 unit tests, workspace persistence, coverage reconciliation and project continuity passed. The built shards verified 154 unique new operating routes, 153 billing links on existing routes, exact county associations and Medicare evidence for all 307 changes. Chromium verified seven public routes and the saved Washington DC Claims view at 1366 and 390 pixels, including the agency source link and Medicare results. The Replit public deployment is independent of this repository update.
