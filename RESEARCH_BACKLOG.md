# Research backlog

## North Carolina operating provider gaps · December 1, 2026

The first reproducible county EMS cohort resolved 39 of 43 targeted roster rows. Caswell, Martin, Surry and Union remain open for an exact link or a standalone state source identity. Caswell publishes an EMS base. Martin lists a county ambulance service. Surry has multiple organizational billing names requiring an operator check. Union EMS reports a contracted manager, so public operating identity and billing representation require separate review. Review other roster naming formats, fire and EMS combinations, rescue squads and municipality-operated agencies after the county cohort.

## Municipal equipment follow-up · November 30, 2026

- Seek orders, receipts, payments and asset records for the nine decisions in the [procurement checkpoint](docs/procurement/2026-11-30-municipal-purchase-and-service.md). Request a signed agreement or issued order when an approval describes a service term or blanket package.
- Broken Arrow items 26-1516 and 26-1517 are corroborated by the council's October 6 vote in the meeting minutes attached to November 3 file 26-19. Review the companion cot and loading-system records, 26-1514 and 26-1515, for purchase and service evidence on the same department.
- Durham County approved the monitor and AED package in item 26-0145 and the EMS supplies amendment in item 26-0160. The county operating service, state directory ID and NPPES billing association are corroborated in the [Durham County EMS checkpoint](docs/procurement/2026-11-30-durham-county-ems.md). Obtain issued orders, signed agreements, receiving records and payments. Review the rest of the state directory against existing canonicals before adding new operators.
- Dearborn resolution 1-47-26 and Shaker Heights ordinance 26-39 are mapped as authorizations. Executed contracts, invoices, receiving records, inventory placement and warranty dates still need evidence. Use each city's decision identifier when searching so that later stages can be linked to the same transaction.
- El Paso item 23-59 is now corroborated by the adopted council motion and attached to the fire department under purchase reference 2023-0033. Track down the issued order, payment and receiving record for the next lifecycle stage.

## Clinical evidence pending by jurisdiction · November 30, 2026

- **Florida medical direction.** The published director document has 347 parsed rows. Of these, 298 have one exact candidate in the November 24 license roster and 49 require a different name or identifier path. Use Florida MQA provider relationship records to corroborate exact provider license identifiers. Ninety-seven Florida relationships are corroborated after the 87-record increment. The 20-physician MQA batch withheld 25 board/roster disagreements and four board rows lacking one exact roster candidate. The director PDF does not specify an edition date.
- **Texas medical direction.** The November 5 editions contain 784 EMS provider rows and 676 first responder rows. Texas DSHS's posted copying permission is for noncommercial, unaltered redistribution. Establish permitted bulk use before adding derived roster records to the published bundle. Continue municipal and physician organization corroboration in parallel. Official credential namespace matches are screening results. See [observed counts](docs/clinical-intelligence/2026-11-30-roster-reconciliation.json).
- **Agency clinical outcomes.** Continue with official named provider reports and separate regional context. Verify cohort, clinical stage, numerator and denominator before comparing or aggregating. The DC Council report contributes two department-scoped actuals. Prioritize directory profiles with no scoped observations.
- **Nationwide eligibility.** States and counties represented in the directory are tracked in the coverage report. Applicable active provider denominators and independent oversight discovery dispositions remain open across jurisdictions.

## Idaho source-linked awards · November 30, 2026

The FY2022–FY2026 report contains 35 vehicle-award rows. Six FY2025 rows were
verified duplicates of the previously imported schedule; 29 rows were retained,
six linked by exact review, and 23 left as candidates. The detailed FY2025
schedule now has 13 linked observations and 37 candidates. The six new links
reach Bannock County Ambulance District, Blackfoot Fire Department, Cascade
Rural Fire Protection District, Council Valley Ambulance, Garden Valley Fire
Protection District and Hagerman Fire Protection District. This adds funding
evidence only: equipment inventory, suppliers, delivery, payments and clinical
results remain unsupported by these sources. Full joins and source boundaries:
`research/idaho-emsave-multi-year-vehicle-integration.md`.

Do not resolve co-located East Boise, Marsing or Lincoln County EMS NPI identities
by name or proximity: each has more than one plausible same-locality record.
Keep all remaining awards as candidates until an authoritative unique identity
is available. Continue acquisition outside Idaho; neither these award reports
nor the existing national registry establish nationwide equipment, supplier or
clinical coverage.

## Backend to display audit · November 29, 2026

- **Source acquisition.** The current profile build has equipment evidence in 18 states and clinical measures in seven. Known missing evidence requires provider-level sources with a date, subject and operating scope. Published Medicare utilization has no denial rate. Existing aggregate state and county context stays at its published scope.
- **Location attribution.** Review the 15 cross-state NERIS station entries without a county FIPS and the existing 242 provider profiles with no county candidate. Validate station coordinates and headquarters independently.
- **Workspace parity.** Exercise real authorized workspace bindings before claiming production private coverage. Independently verify the source fields and rendering for each of the six snapshot types. Validate the public Claims and county station link changes again after Replit deploys the GitHub revision.

## County and identity reconciliation · November 29, 2026

The latest build reduces the nationwide population without a documented county candidate from 297 to 242. The original state and federal IDs remain supported. Published agency pages supply the two new county service associations and the retained station and contact details. The remaining no-candidate queue starts with Ohio (58), Texas (46), Pennsylvania (15), Illinois (12) and Georgia (11).

Keep these separate on the next pass:
- 27 profiles with competing county candidates and no other documented county association.
- Separately governed organizations with a common address. Morrow County EMS and the NPPES-listed Morrow County Firefighters & Squadmens Association share a street address. An independent billing relationship still needs documentation.
- Among the 242 exceptions, 149 have a retained address with no accepted registry geocode, 46 Ohio roster rows lack a street, and 14 are historical NPPES rows. Use authoritative street or station evidence before promoting any of these to a current location.
- For remaining roster-only records, verify the provider and the location independently. Ohio prefixes may reflect reporting relationships. Texas out-of-state mailing locations require operating-base evidence.

## Next executable evidence cycle

The two successfully refreshed records in SOURCE_REGISTRY.json are historical approval/contract observations. Resolve receiving reports or itemized paid orders for `brevard-legistar-7981` and `chicago-243444`, keeping exact purchaser/operator identity and one transaction linkage. Acceptance: any newly established supplier, delivery, quantity or payment must reach the public and saved detail views with its own evidence and period; do not treat the existing ceiling or approval as new spend. A missing receiving source remains a research gap, not zero inventory.

The procurement field registry now has 12 explicit scalar fields. Expand the same source-to-render contract to equipment lifecycle and station-specific observations next; other mappings remain category-level. Requirements for shared purchasing, cross-state operations, public/private field parity and physical-HQ adjudication remain open. No unattended acquisition job has been started.

Use the state maps and county columns in DATA_COVERAGE_REPORT.json for the current affected populations. A zero in a presence column means no qualifying bundled evidence was found. Private records are outside the public snapshot.

| Priority | Gap and population | Reason and research action | Acceptance evidence |
|---|---|---|---|
| 1 | 242 public profiles with no county candidate. Another 138 carry conflicting counties, including some that already have other documented places. | Start with Ohio (58), Texas (46) and Pennsylvania (15). Separate historical records, missing locality, out-of-state mailing addresses and conflicting jurisdictions. Query authoritative state rosters, department station directories, Census matches and state GIS. Preserve the full disputed queue. | Exact source key, location role, dated provenance and an internally displayed association. A service area may support directory placement while leaving HQ unresolved. |
| 2 | 45,335 profiles without an equipment brief record. Six profiles have an in-service quantity observation. | Research asset registers, check registers, council packets, bid awards and service agreements. Distinguish buyer, owner, operator and supplier. Prioritize counties containing several eligible providers under a shared public purchasing authority. | Retained item, date, reporting stage, attributable organization, units or amount as available. Render in Equipment & funding with corroborated identity. |
| 3 | 45,374 profiles without a quality brief measure. | Search the agency’s annual cardiac arrest and quality reports. Record cohort, period, counts and any exclusions. Preserve system-level outcomes at system scope. | Correct denominator and cohort shown directly in Quality & outcomes. |
| 4 | Provider-specific payer denials, rates and payment mix. Three profiles have a named-payer denial figure. Ten have payment-source or payer-mix evidence. | Inspect published municipal billing reports and properly authorized aggregates when available. Missing denominators prevent rate calculation. Public CMS payment and service releases remain useful under their named payer. | Named payer, agency or billing identity, reporting period, units and numerator/denominator for any derived rate. |
| 5 | Headquarters, station and authority coverage. Source-reported map points have multiple meanings. | Reconcile headquarters against physical-address evidence. Audit the 1,139 NERIS station records without a boundary county, including outside-state and missing points. Research professional contacts and purchasing delegations independently. | Distinct station ID and parent, location role, dated role or authority, and point evidence. Record historical sites separately. |
| 6 | Public/private field parity, access, deployment and stale editions. | Trace each unregistered private import field and externally fetched fact to an in-app section. Test viewer and editor access using disposable data. Compare live shards after synchronization. | Field-level route, storage and permissions attestation, passing tests and live release comparison. |

When an agency publishes nothing, retain the identity, source attempted, date, research outcome and next usable source. Never publish patient records or fill gaps from county totals. Update population counts after each build.
