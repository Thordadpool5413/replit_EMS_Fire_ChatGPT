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
