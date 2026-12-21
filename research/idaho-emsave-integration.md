# Idaho EMSAVE public evidence integration · November 30, 2026

## Actual acquisition and identity scope

Retrieved the official [FY2025 EMSAVE awards](https://ems.idaho.gov/wp-content/uploads/2026/06/FY2025-Award-List-Final.pdf).
SHA-256: `5cbc79aaef5e45da97d422b1fad2211a3379777254682f148a3c6cb2913d02ba`.
All **50** source rows are retained: six vehicle and 44 equipment awards, with
**$850,000 in each section**. The total $1.7 million is the full document,
not the value newly attributed to profiles.

**12 observations were individually linked to 11 existing departments in nine
primary-location counties**. Source-native USFA organization/name/address/locality
was compared with the official [Idaho Fire Marshal directory](https://doi.idaho.gov/state-fire-marshal/fire-department-directory/).
Blackfoot, Burley, Cascade, Meadows Valley, Sun Valley, Donnelly, Ketchum, Lewiston,
Minidoka County, Shoshone County District 2 and Teton County are the reviewed
organizations. Cascade has separate vehicle and radio awards.

The remaining **38 observations** stay in the existing state-award review queue.
For example, the generic “Shoshone County FPD” award is not assigned to District 1,
2 or 3 based on proximity; only the explicitly named FPD2 row has a reviewed link.
Kamiah's two registry fire organizations share an address, so the “Kamiah Fire-Rescue”
award remains unresolved. No missing/held organization was automatically promoted.

## Source to screen

`build/importIdahoEmsAwards.ts` validates the pinned PDF and extracted-text hashes,
section order, consecutive rows, amounts, counts and section totals before writing
the imported snapshot. A changed source requires another review; a partial or
malformed extraction does not replace prior evidence. Repeated processing produces
the same deterministic document-row IDs.

`idahoEmsAwardRecords.json` and `idahoEmsAwardLinks.ts` feed the existing
`resolveStateEmsAwards` and `reviewedStateAwardEvidence` pathways.
The public bundle and generated `data/providers/awards-ID.json` are hosted by the
existing Replit app. Public and saved profiles use the same provider evidence and
equipment/funding renderer. Existing provider/county relationships determine
discovery; a county is never used as the provider join key.

This is public source evidence in the existing bundled path, **not an insertion
into PostgreSQL, a change to private snapshots, or a production publication**.
Saved-profile identities and notes/history remain unchanged.

## Interpretation

“AED (4),” “Mechanical CPR Device,” and “X-Series Advance Kit (3)” are retained
as grant project descriptions. They do not create current installed-device
quantities, supplier relationships, delivered equipment or payments. Award dates,
publication dates, local match, project totals and deadlines remain absent when
not separately reported. FY2025 is not a transaction date or current grant deadline.

## Reproduce the reviewed edition

```sh
mkdir -p generated-artifacts/idaho-ems-awards
curl --fail --location --max-time 45 \
  https://ems.idaho.gov/wp-content/uploads/2026/06/FY2025-Award-List-Final.pdf \
  -o generated-artifacts/idaho-ems-awards/fy2025.pdf
pdftotext -layout generated-artifacts/idaho-ems-awards/fy2025.pdf \
  generated-artifacts/idaho-ems-awards/fy2025.txt
pnpm --filter @workspace/scripts exec tsx \
  ../artifacts/ems-territory-intelligence/build/importIdahoEmsAwards.ts \
  ../generated-artifacts/idaho-ems-awards/fy2025.pdf \
  ../generated-artifacts/idaho-ems-awards/fy2025.txt \
  ../artifacts/ems-territory-intelligence/src/data/idahoEmsAwardRecords.json
```

Raw downloaded files remain ignored by Git and deployment. Source observations,
hashes, reviews, parser and regression tests are source controlled.

## Remaining nationwide obligations

This cycle does **not** complete Task #65. The previously held 10,855 identities
have not been resolved by this import. Broader state/county/provider equipment,
actual suppliers, payments, receiving documents and clinical outcome acquisition
remain open. Neither the 38 Idaho reviews nor nationwide restrictions can be
resolved by inventing an attribution. Production remains unchanged.

## Verified results

All 703 unit tests, workspace TypeScript, the final frontend production build,
56-jurisdiction source checks, 51-scope/3,144-county identity/routing checks,
coverage freshness and 71-requirement continuity passed. National funding
presence increased from 2,161 to 2,172 profiles. The 12 attached awards total
$332,980.84 as **awards**, not actual spend or delivered assets.

Read-only Chromium checks verified the actual public and saved Burley profile
award at 1366×900 and 390×844, including Cassia County saved-profile navigation,
source row, award-only scope, and no horizontal overflow/storage alert.
`node scripts/check-idaho-award-display.mjs` reproduces that check with production
hostnames blocked and no form submissions. See `VALIDATION_REPORT.md` for commands.


## December 13 FY2027 public award-table acquisition candidate

The official [FY2027 EMSAVE award schedule](https://ems.idaho.gov/wp-content/uploads/2026/06/Award-List-Published-062926.pdf) was read and independently checked against the rendered original page. Direct binary retrieval from the execution environment failed. The **original PDF hash is not established**; the existing pinned-edition importer and production source registry are unchanged. The following 39 rows are a review-only machine-readable transcription (five vehicle, 34 equipment; $1,020,000.00 and $679,640.00, respectively). The total is $1,699,640.00 as published rows, not a new appropriation or available balance. Normalized row checksum: `c3df22288e8714842409f585c9b076c9b6ecbd538c4167050d898864dfe3d056` (UTF-8 compact JSON array, lexicographically sorted keys, no ASCII escaping). Confirm this checksum from the rows and independently compare all rows against the original downloaded PDF before import. No new provider identity reviews have been authorized for this edition. Six Monitor/AED descriptions are ambiguous; a 12 Lead description does not establish three monitors. Award notification is not a purchase, executed subgrant, delivery, installed device or current bid.

```json
[
  {
    "awardCents": 23000000,
    "ordinal": 1,
    "page": 1,
    "purpose": "Patient Transport",
    "recipient": "Bear Lake County Ambulance Service",
    "section": "vehicles"
  },
  {
    "awardCents": 23000000,
    "ordinal": 2,
    "page": 1,
    "purpose": "Patient Transport",
    "recipient": "Camas County Ambulance",
    "section": "vehicles"
  },
  {
    "awardCents": 11500000,
    "ordinal": 3,
    "page": 1,
    "purpose": "Non-Transport",
    "recipient": "Priest Lake Emergency Medical Technicians",
    "section": "vehicles"
  },
  {
    "awardCents": 23000000,
    "ordinal": 4,
    "page": 1,
    "purpose": "Patient Transport",
    "recipient": "Shelley-Firth Ambulance",
    "section": "vehicles"
  },
  {
    "awardCents": 21500000,
    "ordinal": 5,
    "page": 1,
    "purpose": "Patient Transport",
    "recipient": "Lemhi County EMS System",
    "section": "vehicles"
  },
  {
    "awardCents": 2322643,
    "ordinal": 1,
    "page": 1,
    "purpose": "Monitor/AED",
    "recipient": "Albion Quick Response",
    "section": "equipment"
  },
  {
    "awardCents": 316000,
    "ordinal": 2,
    "page": 1,
    "purpose": "12 Lead (3)",
    "recipient": "Atlanta Emergency Medical Services",
    "section": "equipment"
  },
  {
    "awardCents": 1407952,
    "ordinal": 3,
    "page": 1,
    "purpose": "Communication Devices (12)",
    "recipient": "Burley Fire Department",
    "section": "equipment"
  },
  {
    "awardCents": 111683,
    "ordinal": 4,
    "page": 1,
    "purpose": "Desktop Package",
    "recipient": "Cambridge Ambulance",
    "section": "equipment"
  },
  {
    "awardCents": 2715428,
    "ordinal": 5,
    "page": 1,
    "purpose": "Stryker Power Kit",
    "recipient": "Caribou County EMS",
    "section": "equipment"
  },
  {
    "awardCents": 3250000,
    "ordinal": 6,
    "page": 1,
    "purpose": "Monitor/AED",
    "recipient": "City of Riggins Ambulance Service",
    "section": "equipment"
  },
  {
    "awardCents": 423300,
    "ordinal": 7,
    "page": 1,
    "purpose": "AED (3)",
    "recipient": "Clark County Ambulance",
    "section": "equipment"
  },
  {
    "awardCents": 1179000,
    "ordinal": 8,
    "page": 1,
    "purpose": "Titanium Litter (2)",
    "recipient": "Clark Fork Valley Ambulance Services",
    "section": "equipment"
  },
  {
    "awardCents": 1236000,
    "ordinal": 9,
    "page": 1,
    "purpose": "Spreader",
    "recipient": "Deary Ambulance",
    "section": "equipment"
  },
  {
    "awardCents": 2402784,
    "ordinal": 10,
    "page": 1,
    "purpose": "Communication Devices (4)",
    "recipient": "East Boise County Ambulance District",
    "section": "equipment"
  },
  {
    "awardCents": 3520000,
    "ordinal": 11,
    "page": 1,
    "purpose": "Mechanical CPR Devices (2)",
    "recipient": "Elmore Ambulance Service",
    "section": "equipment"
  },
  {
    "awardCents": 3250000,
    "ordinal": 12,
    "page": 1,
    "purpose": "Monitor/AED",
    "recipient": "Emergency Response Ambulance",
    "section": "equipment"
  },
  {
    "awardCents": 1540000,
    "ordinal": 13,
    "page": 1,
    "purpose": "Mechanical CPR Device",
    "recipient": "Franklin County Ambulance Association",
    "section": "equipment"
  },
  {
    "awardCents": 210105,
    "ordinal": 14,
    "page": 1,
    "purpose": "PED Restraints (3)",
    "recipient": "Gateway Fire Protection District",
    "section": "equipment"
  },
  {
    "awardCents": 414400,
    "ordinal": 15,
    "page": 1,
    "purpose": "iPADs (3)",
    "recipient": "Gooding County Emergency Medical Services",
    "section": "equipment"
  },
  {
    "awardCents": 963246,
    "ordinal": 16,
    "page": 1,
    "purpose": "Communication Devices (3)",
    "recipient": "Grand View Ambulance Service",
    "section": "equipment"
  },
  {
    "awardCents": 1260000,
    "ordinal": 17,
    "page": 1,
    "purpose": "Ram",
    "recipient": "Hailey Fire Department",
    "section": "equipment"
  },
  {
    "awardCents": 1650000,
    "ordinal": 18,
    "page": 1,
    "purpose": "Stair Chair",
    "recipient": "Harrison Community Ambulance Association",
    "section": "equipment"
  },
  {
    "awardCents": 1237000,
    "ordinal": 19,
    "page": 1,
    "purpose": "Extrication TNT",
    "recipient": "Kooskia Ambulance",
    "section": "equipment"
  },
  {
    "awardCents": 1273000,
    "ordinal": 20,
    "page": 1,
    "purpose": "Spreader",
    "recipient": "Lowell QRU",
    "section": "equipment"
  },
  {
    "awardCents": 4000000,
    "ordinal": 21,
    "page": 1,
    "purpose": "Communication Devices (6)",
    "recipient": "Marsing Ambulance EMS District",
    "section": "equipment"
  },
  {
    "awardCents": 3250000,
    "ordinal": 22,
    "page": 1,
    "purpose": "Monitor/AED",
    "recipient": "McCall Fire & EMS",
    "section": "equipment"
  },
  {
    "awardCents": 1908336,
    "ordinal": 23,
    "page": 1,
    "purpose": "Communication Devices (3)",
    "recipient": "Meadows Valley Rural Fire District",
    "section": "equipment"
  },
  {
    "awardCents": 1318000,
    "ordinal": 24,
    "page": 1,
    "purpose": "Cutter",
    "recipient": "Minidoka County FPD",
    "section": "equipment"
  },
  {
    "awardCents": 3250000,
    "ordinal": 25,
    "page": 1,
    "purpose": "Monitor/AED",
    "recipient": "Moscow Fire Department",
    "section": "equipment"
  },
  {
    "awardCents": 3988900,
    "ordinal": 26,
    "page": 1,
    "purpose": "Communication Devices (3)",
    "recipient": "MRW EMS",
    "section": "equipment"
  },
  {
    "awardCents": 1470000,
    "ordinal": 27,
    "page": 1,
    "purpose": "Extrication - Combi",
    "recipient": "New Plymouth Fire Protection District",
    "section": "equipment"
  },
  {
    "awardCents": 3250000,
    "ordinal": 28,
    "page": 1,
    "purpose": "Monitor/AED",
    "recipient": "North Custer Hospital District",
    "section": "equipment"
  },
  {
    "awardCents": 2300000,
    "ordinal": 29,
    "page": 1,
    "purpose": "Communication Devices (5)",
    "recipient": "Parma Ambulance Service",
    "section": "equipment"
  },
  {
    "awardCents": 2415000,
    "ordinal": 30,
    "page": 1,
    "purpose": "Power Pro Stretcher",
    "recipient": "Shelley-Firth Ambulance",
    "section": "equipment"
  },
  {
    "awardCents": 4000000,
    "ordinal": 31,
    "page": 1,
    "purpose": "Power Gurney and Load System Kit",
    "recipient": "South Custer County Ambulance",
    "section": "equipment"
  },
  {
    "awardCents": 1687500,
    "ordinal": 32,
    "page": 1,
    "purpose": "NOS System (3)",
    "recipient": "Syringa General Hospital Ambulance",
    "section": "equipment"
  },
  {
    "awardCents": 1933103,
    "ordinal": 33,
    "page": 1,
    "purpose": "Radio/Vehicle Accessories",
    "recipient": "Teton County Idaho Search and Rescue",
    "section": "equipment"
  },
  {
    "awardCents": 2510620,
    "ordinal": 34,
    "page": 1,
    "purpose": "Communication Devices (20)",
    "recipient": "Wilderness Ranch Fire Protection District",
    "section": "equipment"
  }
]
```

### Verified original integration

GitHub Actions run 49206269925, artifact 16714414162 independently retrieved the original FY2027 PDF and reproduced all 39 retained rows ($1,699,640). The original and layout hashes are pinned in `build/importIdahoEmsAwards.ts`; `research/idaho-emsave-fy2027-source-receipt.json` retains the acquisition receipt. The existing state-award resolver now consumes this edition. Eight independently reviewed recipient rows ($154,115.72) are eligible for exact canonical attachment; 31 remain in review. These are grant awards, not installed devices, supplier relationships or available funds. Production deployment is not asserted.
