# FEMA authoritative award evidence acquisition

The new acquisition command consumes the existing national reconciliation worklist, not a separate database or provider registry. It queries exact quoted retained award IDs against the USAspending assistance award search, restricted to grant award types and Assistance Listing 97.044. See https://api.usaspending.gov/docs/endpoints and the official spending_by_award contract. All result pages must agree with the exact native award ID, and duplicate or truncated pages are not treated as completed acquisitions.

Run the existing source-to-destination report after the verified catalog build, then:

```sh
python3 scripts/data/acquire_fema_award_identity.py --limit 10
python3 -m unittest discover -s scripts/data -p 'test_acquire_fema_award_identity.py'
```

The command retains checksummed public source responses and timestamps beneath the existing generated-artifacts/provider-intelligence directory, with resumable bounded acquisition, cache expiration and retry handling. The evidence report references the exact originating worklist fingerprint and source IDs. A state filter selects groups involving that source state; the group retains all related source observations so cross-state conflicts are not hidden.

A uniquely returned exact award with corroborating FEMA program and recipient-state context is classified as award/recipient evidence only. Ambiguous or inconsistent native identities, acquisition errors and legitimate empty search results remain distinct. A verified legal award recipient does not prove which operational provider benefited, and no existing relationship disposition, grant total, provider profile, or production database is changed. Separate corroboration of the operating provider is required before any source record can be linked.

No actual federal response or national exception closures are claimed by this code change. Execute a bounded live pilot from an authorized network after building the worklist, review real response schemas and coverage, and then integrate validated award evidence into the existing provider identity process. Do not promote a result merely because a FAIN matches.

## Actual source and reconciliation checkpoint

The PR 301 build artifact 16083958271 from run 47874764129 was downloaded and its complete held-record JSONL independently counted: 103,799 unique dataset/source-ID pairs. All per-dataset status totals matched the summary. The current artifact accounts for 591,820 source rows: 487,163 linked, 103,799 held, 858 excluded. It records 1,019 verified historical identity-only rows, separate from positive operating measures, and one net fewer held historical conflict. The 1,019 identity-only rows correspond to the net reduction in excluded rows, not 1,019 newly closed held exceptions. FEMA AFG contributes 40,539 held records with 40,539 distinct nonempty native award strings. The full PR browser verification and main production verification remain separate.

### Exact-award municipal corroboration: Nome, Alaska

Retained source ID: AK/3/14633fe6-0efc-4cbd-8a85-1b26d8cfb1f6; award EMW-2016-FO-05905; fiscal year 2016; retained recipient CITY OF NOME VOLUNTEER AMBULANCE DE; no verified route or candidate route in the held ledger.

- Original FEMA source: https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/14633fe6-0efc-4cbd-8a85-1b26d8cfb1f6
- City of Nome FY2017 audited financial statements, Exhibit J-1, printed page 65: https://www.nomealaska.org/DocumentCenter/View/402/FY-2017-Audited-Financial-Statements#page=73 — exact award, 97.044, $12,858 total grant award and $858 FY2017 expenditures.
- City of Nome FY2018 audited financial statements, Exhibit J-1, printed page 70: https://www.nomealaska.org/DocumentCenter/View/385/FY-2018-Audited-Financial-Statements#page=78 — same award, $12,858 total award and $12,000 FY2018 expenditures. These are reported fiscal-period expenditures, not independent new awards. PDF text was retrieved; visual screenshot access failed.
- Successor operator's May 2, 2024 announcement: https://www.nortonsoundhealth.org/press-release-nshc-assumes-nome-ambulance-services/ — identifies municipal operation from 1996 and reports NSHC commencing service on May 2, 2024. Do not use later succession to assign the historical award to NSHC or claim current equipment ownership.

This is corroborating award and historical legal/operational context, not a canonical provider identity match. No UEI or DUNS has been verified and no new provider relationship is approved. Retain the existing held disposition pending direct canonical route and historical award-beneficiary evidence. National exception count remains unchanged by this research.

Production probe returned revision 3bad175ae984d5f6bffbf990ce32677ce8969038 and readiness status ready. Comparing it to audited main e9a4e3e9ee3e9ddceddbd8d380180d1175dfea1a returned 140 commits ahead in main, zero behind; this is GitHub ancestry count, not first-parent count. No production synchronization was performed.
