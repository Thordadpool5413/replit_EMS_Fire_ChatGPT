# Federal award detail acquisition and commercial activation, December 7, 2026

## Actual retained evidence

The existing national AED procurement source snapshot contains 377 distinct native contract IDs in 51 jurisdictions, all partial. Three exact public award detail responses were recovered through the public API's rendered response and retained as original JSON objects in build/data/federal-award-detail-source.json. These are not claimed to be an original byte-for-byte HTTP capture. The build checks the exact original native ID, legal recipient name, recipient state and compatible county, hashes the retained JSON representation and publishes a deliberately limited public detail projection (not executive compensation, contact addresses or arbitrary nested payloads).

- FA252124P0099: Panakeia LLC; $117,948.39 reported obligations, total award outlay null, account outlay 0. Recipient Collier County 12021; place of performance Brevard County 12009. The description names Stryker LIFEPAK cardiac monitors; the reported PSC description differs in scope. Neither establishes installed inventory.
- 80NSSC25PA449: CPR Savers & First Aid Supply LLC; $40,951 obligation and $40,951 total award outlay; Maricopa County 04013 in both source roles. Product text names LIFEPAK CR2. Not a provider purchase.
- 80NSSC26P1476: HH Health System Emergency Medical Services LLC, UEI USFASNDLKR95, $132,527 obligations, Madison County 01089. Reported performance November 1, 2026 through October 31, 2027. NASA onsite EMS and AED program management service award.

## Verified relationship research and actual commercial context

The independent PR 301 build artifact (run 47874764129, artifact 16083958271) contains the canonical NPI:1255193140 and distinct NPI:1336178458 profiles in Madison County. The official NPPES record for 1255193140 has the same legal organization name as the federal recipient and an active organization record for land ambulance transport; HEMSI's official locations list the NPPES address and a NASA location. The parent authority's FY2026 audited statements describe the subsidiary's assumption of the previous HEMSI operations on January 1, 2024. The audit PDF text was retrieved but screenshot access failed. The official parent procurement document, ITB-2025-002, pages 1–2, was visually checked and independently corroborates the ownership/operator distinction, ten ambulances, $2.5 million federal share, expired August 25, 2025 bid deadline and planned April 1, 2027 delivery/final purchase. These are separate projects and must not be aggregated or attributed to the NASA contract. The evidence is added through the existing providerDocumentRecords path, not a new registry; no automatic merger of historical NPIs or award identities.

- https://npiregistry.cms.hhs.gov/provider-view/1255193140
- https://www.hemsi.org/locations
- https://www.usaspending.gov/recipient/4061bf21-6db0-32a8-37e4-26eb4c5d7dab-C/latest
- https://alison.legislature.state.al.us/files/pdf/eopa/audit_reports/27-062_27-062-CPA-HCA%20of%20the%20City%20of%20Huntsville-26.pdf#page=24
- https://hh.health/wp-content/uploads/ITB-for-10-Ambulances-for-EMS-Operations.pdf#page=3

## Existing architecture integration

The existing departmentAwards build attaches the normalized supplement only to an already linked exact native contractor award; no existing held dispositions are changed. Both existing funding/retained-awards lineage groups register each projected field. The provider funding timeline, department awards ledger and shared source context consume the same evidence. The geographic and reconciliation views show separate recipient-address and place-of-performance roles. Canonical county validation does not infer service areas or station ownership. The existing source context provides qualified research questions to applicable preparation consumers; it does not update opportunity scores or verified pipeline.

The bounded acquisition command accepts the prior retained pack and produces a candidate pack with a separate receipt. Re-running with the reviewed new pack resumes from unacquired native IDs. Transaction history is retrieved and retained at distinct transaction IDs, with signed obligations and explicit incomplete or unavailable statuses. Live transaction acquisition and publication are not claimed from tests. The 3 FEMA pilot inputs come from the previous verified national held-source ledger, not synthetic samples or a new source population. For full AFG acquisition, continue using the existing source-destination record exceptions worklist and acquire_fema_award_identity.py. Official advanced search coverage can restrict pre-October 2007 records; use authoritative bulk downloads for older evidence, not a no-match conclusion.

Run:
```sh
python3 -m unittest discover -s scripts/data -p 'test_acquire_federal_award_details.py'
python3 scripts/data/acquire_federal_award_details.py --limit 10 --transaction-awards 3 --output generated-artifacts/provider-intelligence/federal-award-detail-candidate.json --receipt generated-artifacts/provider-intelligence/federal-award-detail-receipt.json
```

Review candidate source data and conflict receipts before replacing the retained pack. Exact candidate and main workflows, build receipts and deployment checks remain required. No new canonical links or national exception closures are claimed from this increment. Do not classify an expired procurement as active or calculate available grant balances by subtracting incompatible financial measures.
