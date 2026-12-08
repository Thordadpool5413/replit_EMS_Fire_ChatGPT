# CMS full-file physician intelligence checkpoint | 2026-12-02

## Completed acquisition

The official CY2024 CMS public-use releases were downloaded in GitHub Actions and scanned locally against the 528 unique physician NPIs from the V7 SQLite master. No individual NPI API calls were used. The selected matched projections were imported into a copy of V7 locally. The full source CSVs were temporary runner files; the matching projections are GitHub Actions artifacts, not committed copies of the full releases.

- Provider/service run: https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46962353819
- MIPS run (corrected CSV header normalization): https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/actions/runs/46962647090
- Earlier MIPS attempt failed header validation; the corrected run succeeded.
- Reproducible acquisition: scripts/data/acquire_cms_physician_bulk.py and .github/workflows/clinical-cms-bulk.yml; MIPS workflow .github/workflows/clinical-cms-quality-bulk.yml.
- Pinned NPI inputs: docs/clinical-intelligence/cms-bulk-npi-targets-2026-12-02.txt.

| Source | CMS dataset ID | Full source rows | Bytes | Matched unique NPIs | Matched rows |
| --- | --- | ---: | ---: | ---: | ---: |
| Physician by provider | 4d0b2df0-1e99-4db7-a574-a571d99217f1 | 1296739 | 508819864 | 413 | 413 |
| Physician by provider and service | 335e5f35-eca6-482d-87b3-f99883e213e3 | 9781673 | 3250282192 | 400 | 2249 |
| MIPS clinician measures | 7d6a-e7a6 | 541422 | 70865658 | 16 | 212 |
| MIPS clinician overall scores | a174-a962 | 520011 | 40750261 | 150 | 175 |

Total full-file rows scanned: 12,139,845. Total bytes: 3,870,717,975. Total matched rows: 3,049. Across all sources, 421 distinct target NPIs had at least one published record; 107 had none. A missing published record is not a zero, proof of no Medicare participation, or proof of no services.

Official provider source byte count and row count matched CMS metadata exactly; all four complete downloads were hashed. Service full-file count observed during acquisition, with schema, minimum expected rows, and duplicate-grain checks. Overall MIPS full-file count observed during acquisition. Provider prior API values matched all five core numeric fields for every one of 17 previous physician aggregates. Of the 352 previous Texas individual CMS request errors, 267 now have a published annual provider result and 272 have a record in at least one acquired source.

Source SHA-256:
- Provider e9e779645b5dd8fdd39e8533df525899b488a66863bb51ea8644ec59861feefc
- Service 509dc7ce4cd02d8dd160d50d33ce5d942cd120ea306ff1eb2b6ece4f59cb2c23
- MIPS measures c86ad15430563c11bb647cf65396eaf1d35a107416c2f4430999fc9975873901
- MIPS overall defbf8403322dcc1b1e73511d1ab090544aed9a2d34c6e9f307be1642ce1fa22

## V8 national SQLite master

Local deliverable: US_EMS_Medical_Director_Master_v8.sqlite (139,849,728 bytes at validation). It is not committed as a large binary. V7 physician identity status and native provider relationships were preserved. The target set contains 374 application license-matched NPIs, four additional legacy license-matched NPIs and 150 legacy provisional NPIs. The CMS match establishes a published record for that NPI, not the correctness of a provisional director appointment.

Among 1,091 canonical profiles already linked to a license-matched physician NPI and accepted appointment, 876 have physician annual utilization, 863 physician procedure evidence, 62 clinician MIPS measure evidence, and 237 clinician MIPS overall scores. 879 have at least one of the four types. Do not sum physician-level amounts across repeated provider relationships. MIPS measures may be cost, rate or attestation; MIPS group participation is not EMS clinical quality. 15 MIPS overall rows have no published quality category score; those remain null.

Preserved: 45,580 canonical profiles, 70,553 exact source routes, 1,800 appointment rows and 30,822 existing organization ambulance service rows. SQLite integrity and foreign keys passed; every source/target pair has a disposition (2,112). See v8_cms_import_validation, v8_cms_bulk_source, v8_cms_bulk_disposition, v8_physician_npi_targets, v8_app_physician_cms_coverage, v8_app_physician_annual_utilization, v8_app_physician_procedure_evidence, v8_app_physician_mips_measure, v8_app_physician_mips_overall. Local import code is embedded in v7_reproducibility under v8_merge_cms_bulk.py.

## Release boundary

Bulk CMS acquisition and matching for the pinned target universe completed. The entire US physician roster is not an EMS medical director roster. Current nationwide appointment discovery, independent verification of director relationships, missing physician NPI resolution, authorized agency-level outcomes and production app integration remain incomplete. CMS records are public Original Medicare Part B aggregate services and payments and clinician MIPS reports, not individual claims, all-payer data, agency outcomes, or physician medical-director compensation. No main merge or Replit deployment was performed.
