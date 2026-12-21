# Validation report

## Continuity and profile evidence cycle · November 28, 2026

Baseline GitHub main was cd286dd33dfe2d0e0b8c61f03a7e8a0209f5d671. The preceding presentation workflow passed both jobs in [run 46214528505](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46214528505). The attached master was copied byte-for-byte. SHA-256 is 2c0ca73e6fdc544d69fe8a7cb02ad442de5491303cfde3db616669e1562a22b5.

| Built public directory | Baseline | This cycle |
|---|---:|---:|
| Profiles assembled from 70,361 source routes | 45,445 | 45,445 |
| Distinct curated evidence keys attached | 103 | 107 |
| Profiles with equipment observations | 43 | 44 |
| Profiles with clinical quality measures | 13 | 15 |
| Profiles with funding records | 2,159 | 2,159 |
| Profiles without a primary county or alternate documented directory association | 334 | 333 |
| Attributable Medicaid / Original Medicare billing profiles | 4,236 / 5,102 | 4,236 / 5,102 |

Five existing providers received 17 additional intelligence observations and one sourced service-area association. The observations include five West Palm Beach outcome measures, two Streator outcomes, one Winchester purchase, four Fairfax payment facts and five North Hays fleet or call figures. Fairfax already had other agency evidence. The North Hays directory association identifies its reported service area. It establishes no physical headquarters point.

The 333 directory exceptions include 27 whose only county information consists of disputed candidates. The remaining 306 have no county candidate. In total, 138 profiles carry a conflict, and 111 of those also have a documented directory association. The station population contains 65,970 distinct NERIS IDs. The 38,412 provider map points include approximate matches. The physical-headquarters target requires separate adjudication.

## Local verification

- Workspace type checking passed using pnpm 10.11.0. All 618 EMS unit tests passed with no skips.
- The production build passed with PORT=5173, BASE_PATH=/ and pnpm --dir artifacts/ems-territory-intelligence run build. Its existing large-chunk warning remains.
- The production assembler resolved every public brief, checked identity and provenance fields, joined each curated evidence key, and checked the section destination for each emitted brief fact. These are population-wide structural checks. They do not independently verify every source assertion.
- python3 scripts/report-project-coverage.py reconciled every built profile, 51 state/DC shards, all 3,144 Census county equivalents and all station IDs. The report provides the exact definitions and affected populations.
- Chromium rendered six public profile/tab combinations at 390 and 1440 pixels. All 12 showed the expected text with no horizontal overflow. West Palm Beach showed 10.4% and 5 of 52 in Quality. Streator showed 61.9% and 13 of 21. Winchester showed LIFEPAK 15 and 2015 in Equipment. Fairfax showed both FY2022 payment source shares in Claims. North Hays showed 2,990 calls and the fleet statuses in Operations, and Hays County with the service-area basis in Overview.
- These local UI checks exercised built public assets without signing in. Authenticated production workspace coverage and an offline-first cold start were outside this cycle’s visual sample. No database migration was required or executed.

## Deployment

Replit reports deployment 9897001a-0a1d-4af0-a4cc-7cb88fb8d5af successful. Direct HTTP retrieval from the [live app](https://territory-intelligence-EMS-fire.replit.app) returned a Florida state coverage shard with 670 profiles and eight profiles with clinical evidence. Requesting data/providers/evidence-presence-VA.json returned the HTML app shell. This distinguishes the previously published deployment from this build. The new release has not been certified on Replit.

After synchronizing the integrated commit and rebuilding through the existing Replit publication workflow, request the public coverage and evidence-presence JSON, confirm their content type and parsed values, then repeat the Winchester Equipment and West Palm Beach Quality checks in the deployed UI. Verify authenticated access through the existing release process without publishing private records.
