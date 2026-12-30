# Research backlog

## Pediatric and clinical reporting

The 45,581-profile baseline has 17 quality briefs, eight with structured clinical observations. None of those observations identifies a separate pediatric cohort. Review retained aggregate reports for the exact agency, cohort, period, measure, scope and reported counts before mapping further values. Retain unsourced legacy percentages outside verified profiles. Verify authorized snapshot coverage separately without copying workspace data into public artifacts.

## Historical operator review after 1d4fe8e

The matching-ID worklist now has 7,163 records. Review the dated operating name on 6,151, direct phone evidence on 607, jurisdiction evidence on 246 and physical site on 159. A common dispatch line can serve several departments. Keep 149 different-ID or registry-system cases and 1,051 missing IDs separate. [Review instructions](docs/provider-evidence-routing.md#historical-operator-review) document the comparison and its limits.

## Remaining operator and recipient evidence

Seven single-candidate billing rows still need a dated relationship between the municipality and the operating agency. Five have an owner or department name conflict and two have unresolved county placement. The latter require both geography and operator review. Keep the municipality separate from the responding department.

For unresolved historical stations, use the historical department ID filter to distinguish matching, different and absent identifiers. A shared place, matching number alone or current operator cannot establish the historical operator. Of the 200 equipment documents without candidate routes, 185 name federal contractors and 15 are state EMS awards. The former need a receiving agency. For the latter, compare the original award recipient and the licensed entity before assigning an account.

## Remaining provider evidence after service routing

Of the 27,865 profiles without an explicit service report, 10,795 lack a usable EMS clue in the retained comparison. The directory includes 10,718 fire and 77 combined organizations in that group. The checked native EMS capability fields are empty. Keep fire evidence visible and ask the operator about response and transport separately. A roster value of “None” in 15 Ohio records cannot supply a clinical tier.

The Damascus, Ohio records disagree on ZIP and the comparison address lacks a mapped point. Confirm the physical site before assigning a county. All 200 unlinked equipment documents currently lack candidate routes. Compare the original order, receiving site and operating agency before creating any inventory relationship. The 319 empty provider paths retain their prior dispositions. Do not attach geographic aggregates to individual providers.

## December 7 retained NERIS incident identity review

The current adapter has 16 incident-summary records without a unique verified provider route. A targeted exact-ID query against the public NERIS department layer returned one department for those IDs. `FD53039264` names Klickitat County Fire District #1 in Trout Lake, WA, at 2415 Highway 141. The district confirms that address as its operating station. The retained USFA source names the same district under `FDID:WA:20D01` and reports 2483 Highway 141. The retained department, station, and map shards do not contain the NERIS identity. The candidate stays visible at source-state scope. Obtain direct crosswalk or dated address evidence before publishing a provider relationship, and preserve each source address under its reported scope. The other 15 exact IDs returned zero department rows in this public query. Retain their original incident summaries and seek a dated department edition or an explicit identifier-change record. [NERIS department layer](https://services5.arcgis.com/lPbcyJOcoLyZmvo6/arcgis/rest/services/NERIS%20Public%20Fire%20Departments/FeatureServer/0) · [District source](https://www.klickitatfiredistrict1.gov/about)

## December 7 retained billing contact field review

The billing contact field review joined every billing-only contact association to the pinned NPPES organization extract by exact NPI. All 434 associations have a distinct original identity. The retained native extract provides practice address and telephone fields. It has no fax, mailing address, organization type, website, or emergency-management field for these identities. The five corresponding paths remain registered. Future verification can use the relevant original publication fields at billing scope when available, while USFA operational and fire department fields retain their own scope.

## December 5 retained evidence delivery

The shared context connects retained public evidence to preparation and coaching. No source acquisition or broad completeness claim is added. Six supplemental families have independent local value receipts; other upstream originals, original API responses, private workspace relationships and business calculations still need verification. Identity-held records remain held. Directory coverage and field occurrence counts do not establish equipment inventories or clinical completeness. See [the checkpoint](docs/intelligence-source-context-2026-12-05.md).

## Nationwide ambulance source gaps · December 1, 2026

The federal reconciliation leaves 3,497 cohort records unresolved across source, identity, locality and ambiguity categories. Their state dispositions are retained in the [nationwide checkpoint](docs/national-ambulance-provider-reconciliation.md). Resolve role and address conflicts before linking a billing entity to an operating department. Continue acquisition of equipment, clinical measures and decision authority in all jurisdictions.

## North Carolina operating provider gaps · December 1, 2026

The first reproducible county EMS cohort resolved 39 of 43 targeted roster rows. Caswell, Martin, Surry and Union remain open for an exact link or a standalone state source identity. Caswell publishes an EMS base. Martin lists a county ambulance service. Surry has multiple organizational billing names requiring an operator check. Union EMS reports a contracted manager, so public operating identity and billing representation require separate review. The December 3, 2026 directory still contains those 43 names and identifiers. Its separate rescue-squad and fire-EMS name format retains 34 observations: Henderson County Rescue Squad and Pamlico County Rescue Squad link to their own billing identities; the other 32 stay held. A rescue squad is not matched to a county government billing name. Existing federal identities stay unassigned.

## OpenFEMA Assistance to Firefighters Grants recipient review · December 1, 2026

The exact-program source edition contains **56,022** public records for
FY2005–FY2024. In the current state/DC directories, **15,365 rows attach to
7,615 unique profiles across 49 states**, **1,312 are ambiguous**, and
**39,279 are unmatched**. The 55,956 row state/DC partition is checked by the
build. The remaining 66 source rows from AS, GU, MP, PR and VI stay retained
but unrouted. The local development profile build contains these source links;
no production release has occurred.

Next steps are to resolve held names with authoritative state/local identities
without broad fuzzy or county matching, then acquire independently sourced
itemized equipment, suppliers, receiving/payment, clinical and additional
grant evidence. AFG recipient/award/amount fields do not identify the seller,
purchased item, delivery, current inventory, service area or clinical outcome.
See `SOURCE_REGISTRY.json` and `research/sources/afg-procurement-census-04-openfema-current.md`.

## OpenFEMA Public Assistance category-E mapping · November 30, 2026

Acquired 2,650 distinct public category-E project rows across 47
state/territory jurisdictions. The app's 50-state/DC directories cover 2,534
rows, of which 2,324 are eligible and obligated. Exact unique normalized
applicant name and same-state canonical profile matching maps 902 observations
to 432 profiles across 38 states; 132 ambiguous and 1,290 unmatched rows
remain unattached. 116 territorial rows remain acquired but unrouted. FEMA's
applicant county field remains source context and does not
change provider county or service-area placement. Every linked row is labeled
as a federal-share obligation for its own project version, not expenditure or
equipment delivery. Negative adjustments are preserved and versions are never
summed. Exact source details and retained counts:
`research/sources/fema-public-assistance-category-e.md`.

This adds public funding evidence, not itemized EMS/fire equipment, a last
supplier, clinical outcomes or complete provider coverage. Review the held
applicant identities and separately acquire itemized official receiving,
payment, equipment, supplier, and provider-reported quality sources. Continue
outside the 38 matched states and avoid assuming a missing source is zero.

## Portfolio-relevant equipment priority · November 30, 2026

The current public build has source-backed equipment evidence on **44 canonical provider profiles** across **68 equipment records**: AED on 30 profiles, monitor/defibrillator on 21, mechanical CPR on four, a ventilator on one and supplies on one. These overlapping category counts form the first evidence-review queue. Include all makers; do not restrict research to existing ZOLL records.

The new queue retains each profile's exact assembled route and its source status. It is not a complete equipment census. Start follow-up with the AED records, then monitors/defibrillators, mechanical CPR and ventilators, then supplies; check supplier, quantity, owner, purchase and lifecycle details against the cited source. Continue broader acquisition only through attributable provider sources. Do not infer current inventory from grants, approvals, planned purchases or contract records.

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
| 1 | 242 public profiles with no county candidate. Another 138 carry conflicting counties, including some that already have other documented places. | Start with Ohio (58), Texas (46), Pennsylvania (15), Illinois (12) and Georgia (11). Separate historical records, missing locality, out-of-state mailing addresses and conflicting jurisdictions. Query authoritative state rosters, department station directories, Census matches and state GIS. Preserve the full disputed queue. | Exact source key, location role, dated provenance and an internally displayed association. A service area may support directory placement while leaving HQ unresolved. |
| 2 | 45,335 profiles without an equipment brief record. Only six profiles have an in-service quantity observation. | Research asset registers, check registers, council packets, bid awards and service agreements. Distinguish buyer, owner, operator and supplier. Prioritize counties containing several eligible providers under a shared public purchasing authority. | Retained item, date, reporting stage, attributable organization, units or amount as available. Render in Equipment & funding with corroborated identity. |
| 3 | 45,374 profiles without a clinical brief measure. | Search the agency’s annual cardiac arrest and quality reports. Record cohort, period, counts and any exclusions. Preserve system-level outcomes at system scope. | Correct denominator and cohort shown directly in Quality & outcomes. |
| 4 | Provider-specific payer denials, rates and payment mix. Three profiles have a named-payer denial figure. Ten have payment-source or payer-mix evidence. | Inspect published municipal billing reports and properly authorized aggregates when available. Missing denominators prevent rate calculation. Public CMS payment and service releases remain useful under their named payer. | Named payer, agency or billing identity, reporting period, units and numerator/denominator for any derived rate. |
| 5 | Headquarters, station and authority coverage. Source-reported map points have multiple meanings. | Reconcile headquarters against physical-address evidence. Audit the 1,139 NERIS station records without a boundary county, including outside-state and missing points. Research professional contacts and purchasing delegations independently. | Distinct station ID and parent, location role, dated role or authority, and point evidence. Record historical sites separately. |
| 6 | Public/private field parity, access, deployment and stale editions. | Trace each unregistered private import field and externally fetched fact to an in-app section. Test viewer and editor access using disposable data. Compare live shards after synchronization. | Field-level route, storage and permissions attestation, passing tests and live release comparison. |

When an agency publishes nothing, retain the identity, source attempted, date, research outcome and next usable source. Never publish patient records or fill gaps from county totals. Update population counts after each build.

## December 6 retained state EMS and federal procurement delivery increment

Retained source delivery, not new acquisition. Confirm independent source-to-destination validation for all retained state award and federal/Texas funding records. Continue authoritative recipient identity review; recipient-address geography is not a purchasing agency or service territory. Federal search remains first-page/partial and does not establish national procurement completeness. Preserve the last verified national exception baseline until a successful fresh build. Following funding validation, resume retained clinical, billing and operational source mapping without making unresolved identities block supported geography.

## December 6 retained physician and clinical original-value delivery

Complete independent verification of the original-value clinical delivery, including exact reporting context and no-published-row receipts. Continue held medical-director identity review and independent agency-outcome report verification. The 333 retained clinician NPIs do not measure nationwide director coverage; do not infer county or provider performance from clinician practice geography. Organization-level billing source-value delivery is a separate pending vertical slice. Preserve the 103,846 last-established exception baseline until verified reconciliation.

## December 6 retained organizational Medicare and Medicaid delivery

Complete original retained billing value delivery verification, then audit billing-derived calculations, geographic summaries and operational consumers. Source-grain Medicare averages and Medicaid claim lines do not establish actual claims, trip counts, paid agency revenue, denials or outcomes. No annual Medicaid address is retained. Hold unsupported relationships; do not add exceptions or close them merely because the original value is rendered. Continue NERIS/NFIRS, credentials and clinical-report mapping independently.

## December 6 retained NERIS and NFIRS operational intelligence delivery

Verify every retained NERIS incident and department source row and NFIRS source row, including unresolved identities. Verify native parent/child station field conservation and source address state separately from derived point county. Retained NERIS incident aggregates do not include individual classifications, response intervals or full annual call counts. NFIRS has only primary and 300-series rescue/EMS report counts for CY2024. No apparatus-level identity, historic time series or incorporated municipal boundary is inferred. Existing source-locality filtering is not verified municipal jurisdiction. Audit remaining unresolved provider links independently; preserve the existing 103,846 last-established exception baseline until fresh results. Next retained credentials/authority and operational calculation verification.


## National retained billing identity continuation · December 14

Replay the full retained 307-pair native CMS/USFA identity archive against the current directory and all retained payer identities. Preserve conflicting or unsupported rows as research candidates in the existing reconciliation ledger; never infer operating-provider, service area, current billing authority or revenue. Continue with other held NPIs using authoritative organization/credential and documented billing-service relationships. The reciprocal archive is only a subset of the nationwide payer and contact exception population; its completion does not close remaining NPI, funding, station, equipment, or functional gaps.


## December 14 national native evidence continuation

The exact PR #431 billing verification processed 307 previously retained native identity pairs: 207 existing, 78 no payer, 15 conflicts, five name-scope reviews and two unconfirmed counties; zero new relationships. The verified source ledger has 10,562 retained NPIs, 5,808 linked and 4,754 unlinked. Expand original reciprocal native proof over all retained original location statuses, and disposition every held payer NPI outside the prior cohort. The expanded research replay does not authorize automatic attachment. Independently connect the original identity-only station observations to the existing shared source projection, preparation and coaching while preserving compact measured rows, native zero and negative values and explicit missing fields. Never infer fleet, staffing, equipment, or purchasing authority. Require exact nationwide source and typed-value validation, measured research results, final-head and current-main checks. Production remains unverified.


## December 14 existing-data mapping completion increment

The user-authorized mapping-first directive takes priority over broad acquisition and unrelated features. Baseline main f96a287: 45,581 profiles, 51 jurisdictions, 3,144 counties; 1,406 registered provider field pathways, 1,066 observed, 340 unobserved; 508 of 894 retained files with observed build reads; 103,705 held relationships. This increment addresses the 178 independent federal field pathways with original values outside provider projection: existing national/state/county funding consumers now expose every registered original retained scalar with original array positions, null/empty/zero distinctions, lazy expansion and pagination. Reuse the existing allowlist and retained selectors; do not attach independent geography to provider records. Exact built-edition projection and source-scope verification is integrated into the existing source-destination report. Actual closure counts, final-head CI, broader file/consumer/API/database disposition and deployed verification remain pending. No new source acquisition, provider identity promotion or commercial calculation changes.


## December 14 mapping-first account research delivery

User-authorized development direction: map retained source intelligence into existing functional consumers; Territory Managers confirm or correct real-world facts. Do not introduce additional independent data certification frameworks. Preserve ordinary software correctness, security and existing repository gates. The exact main 1f9c35b worklist contains 12,666 held records with candidate routes, 15,396 distinct source-to-candidate associations and 11,922 candidate accounts across 51 jurisdictions. Previously these candidate routes did not reach the account-level source/functional context. This increment introduces a separate compressed state research projection of original retained rows and connects it to public/saved account preparation, applicable source sections, Discovery and coaching. Unresolved candidates never enter linked observations, commercial scoring, counts or geography. Also connect the existing registry-reported and accepted mapped addresses to their registered fields without changing coordinate assignment. Actual new build measurements and workflow results remain pending. The 145 source-specific pathways, 386 retained file dispositions and other full-stack mapping gaps remain open except for measured closures. No source acquisition or identity promotion.


## December 14 shared nationwide service classification consumers

Apply the user-authorized optimized mapping-first directive. Extend the existing post-credential-merge canonical service classification to every generated state directory row and publish the same segmentation rollups as national and state/county frontend assets. Public and area directory filters use exact reported clinical/transport pairings; fire-with-reported-medical, combined directory kind, no-medical, conflicting and no-source cases remain distinct. Geographic intelligence exposes the same reported counts, including unknown classifications; missing legacy payloads are not source-reported unknowns. No new source acquisition, invented classifications, provider identity changes, county reassignment, commercial scoring or independent data certification framework. Focused software regression checks cover directory/rollup parity. Prior baseline 1f9c35b showed 32,568 clinical unreported, 33,705 transport unreported and 29,042 without a recognized classification observation; those source recovery obligations remain open, along with public-to-working-account calculations, remaining field/source/API/database mapping and production deployment. Exact new build measurements pending.


## December 14 shared service delivery repair and functional context

Main fc6550b built successfully but the existing eligibility coverage report rejected the changed directory input hashes. Preserve the original directory asset byte contract and publish the exact same source-reported classifications in a separate state-scoped canonical route edition. Classification-aware directory and provider source consumers join only the complete matching edition; failures remain explicitly unavailable. Preserve the existing coverage checks and compare the new asset against the existing canonical population and geographic rollups. Connect original dated service designations to shared source context, Discovery, pre-call research and field coaching without changing canonical source counts, authority, commercial scores or source classifications. No acquisition or additional certification initiative. Exact-head checks and deployed delivery remain pending. Continue with actual source classification recovery and public-to-working-account calculation inputs.

## December 16 remaining source-bound obligations

Baseline artifact 17026388379 retains 297 provider-linked geographic exceptions (269 canonical directory placements plus 28 NPPES secondary practice records); 103,705 total held source records are not a unique-provider count. Work exact original address/identity conflicts separately from service and equipment acquisition. The 46 Ohio city-only agency records, 27 conflicting county observations and out-of-jurisdiction mailing addresses cannot be resolved by guessing.

Two specific source research leads from the December 16 review:
- CT/registry/usfa:CT:location-0e20025694b47b376536: the [Town of Winchester fire department page](https://winchesterct.gov/entities/fire-department-9) confirms the separate volunteer department and station in Winchester Center; Connecticut's [official municipality/planning region directory](https://portal.ct.gov/-/media/opm/igpp/municipal-directories/municipalities-planning-region-cog.pdf) identifies Winchester in Northwest Hills. Recover a native street-address/identity observation or implement a separately verified municipality-scoped association without inventing a pin or numeric FDID.
- MA/state-ems/AMB-3289: the [MA Office of EMS trauma hospital directory](https://www.mass.gov/info-details/trauma-hospital-destinations) and [state determination-of-need application](https://www.mass.gov/doc/application-pdf-beth-israel-lahey-health-inc/download) corroborate 41 Mall Road/Burlington Mall Road in Burlington, MA, including the institutional ZIP 01805. The retained roster's exact license and reported address must remain intact. Recover a unique native street-address/county match under the existing geography address contract; do not substitute a hospital site for an ambulance base or invent coordinates.

Both remain unresolved in the canonical county index. Remaining source-specific pathways require original source evidence: optional station contacts, actual lifecycle dates, procurement eligibility and outstanding quantities, current ALS/BLS/transport designations, and clinical/comparative field semantics. Unpopulated optional fields do not authorize synthetic values.

## December 16 remaining source scope

Retained service classifications and native USFA counts are not a current service-authority or operational census. The 32,568 clinical and 33,705 transport unreported populations remain subject to separate, authoritative state roster/native identity recovery. The 269 absent county memberships, 28 practice exceptions, 127 source-specific field investigations, 103,705 held source records and outstanding API/database/runtime gates are not closed by geographic subtotal or classification-consumer changes. Keep county and provider relationships independent. Continue the existing worklist at docs/atlas-implementation-worklist.md after exact-head verification.

December 16: Texas award source semantics are recovered for the 1,587 explicitly dated retained final-approval rows. Original recipient and county are evidence fields, not newly accepted geographic or purchasing-authority links. Actual purchasing, payment, deadline, installation, remaining quantity and other grant edition dates remain separate source-research obligations.

December 16 Texas first-responder registration follow-up: 643 native registrations, 416 existing accepted identity relationships, 407 eligible terms across 406 canonical profiles in local source replay. Nine accepted rows lack coherent dates; 227 remain without accepted identity. Recover original credential term and identity evidence without relaxing the existing gates. The national replay leaves 32,568 clinical and 33,432 transport classifications unreported; these are candidate-replay counts, not a new release measurement. Independently recover ALS/BLS and transport authorization from authoritative operational scope sources. The provider county and held-relationship counts are unchanged.


December 16 Ohio follow-up: 952 eligible native service-level rows (881 Paramedic, 71 EMT) in the 1,520-row retained directory. Independent generated coverage verification must determine canonical new ALS/BLS counts. Keep AEMT, EMR, missing and None records in their original source semantics. Continue licensing/transport acquisition and every other national category independently. Historical station candidates must retain disagreement holds pending proof of exact native FDID, agency name, physical headquarters address and absence of competing station identity.

December 17 mapping-only continuation: [retained integration execution](docs/retained-integration-execution-20261217.md). The retained NPPES native contact archive supplies other organization name/type, taxonomy codes and original update date; these are now mapped at the existing scope in the candidate. The archive does not supply fax/mailing values; leave unavailable, no additional confirmation research. Continue using the pinned existing field-path and relationship worklists and retained inputs for equipment, lifecycle, funding, procurement, service, operations and clinical consumers.


December 17 portfolio continuation: no new confirmation research. Existing source-field baseline contains 102 provider-linked documentary mentions; the previously disconnected report paths are mapped in the candidate. Retained AFG narratives contain no current four-family text references. Continue from unobserved path worklist and retained operational/purchasing evidence; territory managers confirm factual values.


December 17 no-new-research continuation: original retained grant/contract records with existing provider associations are delivered to the documentary equipment queue; 56 source-catalog funding records lack transaction IDs and remain documentary funding context, not inferred purchase relationships. Preserve remaining national held records and external evidence limitations.

## December 17 municipal leadership retained field disposition

Five existing native provider bindings, 28 named municipal leadership source observations and four office channels. The original retained contact fields are projected with explicit non-established authority and validation-required status; one corroborating directory remains attached to its contact. Names, roles and current contacts are for Territory Manager confirmation; do not treat leadership title as delegated purchasing authority. No new research or identity acquisition is requested. Remaining technical gates: exact-head build/field coverage and rendered consumer verification.

December 17 station audit correction: no new factual confirmation or provider-to-station link. Preserve unresolved station/agency identity candidates and all dated original observations; do not treat repeat station observations as new physical stations. Rerun the corrected national audit through exact-head CI or a full available checkout and evaluate the generated differences.

December 17 retained-source continuation from verified main 5411ad7: two retained research-value reconciliation files remain in the generated inventory. The non-personal municipal purchasing file is addressed through three pre-existing exact canonical source and project bindings; no new purchase, provider relationship or source confirmation. Do not promote physician candidates or convert unresolved provider/county relations without an existing supported relationship. Station directory activity and asset allocation scope are addressed independently.

## December 17 private snapshot delivery and exact account scope

December 17 PR #478 (dadd5f41d49bceab53377df7ef041688b8db0f32) passed all four exact-head workflows and merged as 2f9e38733145e03116d0e349ca176d122de60bbc; all four main push workflows also passed. Generated PR artifact 17174593099: 45,581 profiles, 51 jurisdictions, 3,144 counties, 1,453 defined / 1,133 observed paths, 12,003,572 mapped occurrences (28 new observed fields and 84 occurrences); unchanged 103,444 held records; one retained research file pending. This candidate repairs duplicate private snapshot consumers and conflicting cross-namespace account selection. Exact native primary key in existing private snapshot GET and historical revision prevents stale account reassignment from returning rows to the wrong profile; existing backend role checks and POST binding/revision remain unchanged. All six stored snapshot kinds are centrally routed to saved functional sections and public-linked authorized sections/Sources once per view. Public station reporting period is visible. Earlier isolated Node 24 destination and response identity tests passed 2/2 before workspace interruption; reconstructed candidate awaits exact-head full unit, build, disposable database integration and rendered gates. No production data, schema or permissions changed; no new source acquisition.

## December 19 · Service coverage after navigation correction

On the 45,581-profile comparison edition, 28,746 profiles lack a recognized service observation and 269 lack documented county membership. Reconcile retained evidence and exact identities independently. Keep unknowns, conflicting reports and secondary county associations visible. The 2,239 Fire matches recovered by EMS ALS transport search were already classified and do not change the unknown count.

## Retained roster and account review · 2026-12-19

Retain the two ambiguous Montana and three Connecticut name and city links for field review. Preserve all native rows including listings without a provider. Prior documentary replay covers unchanged source bytes only. Continue unresolved identity, county, site, equipment and procurement review without converting candidates to facts.

## Roster navigation and identity recovery · 2026-12-19

Preserve unmatched records for territory review. Expand only the controlled abbreviations in link_retained_ems_rosters.py. Reject duplicate identities, missing cities, disputed geography and mismatches in any supplied county column. Rate schedules remain billing research.

## Department field review · 2026-12-19

Continue field review where carrier billing is present but the operator remains unclear. Preserve dated equipment limitations, purchase authority gaps and uncertain geography. Do not assign funds, equipment ownership or clinical capabilities from billing.

## December 19, 2026 • Remaining retained evidence

The post-#520 build leaves 12,990 additional usable source points to reach 95%, 269 directory profiles without an assigned county, 28,508 without service reports and 103,353 held relationships. Reconcile against retained operator identifiers and addresses. Withhold conflicting points, current ownership and unsupported clinical or financial assertions. Territory managers confirm current site, scope, recipient and role.

## Provider evidence integration · 2026-12-20

Unreported clinical and transport services require provider-specific evidence. Keep Medicare units with the billing NPI. Territory managers confirm operator, clinical tier, station and transport role. Keep conflicting counties and unmatched awards separate.

## County roster integration · 2026-12-20

Keep unresolved Connecticut and North Dakota roster rows at state scope. County filters require a single linked department with an undisputed primary county. Retain Kentucky licenses listing out-of-state addresses in the statewide roster only.

## Department incident review · 2026-12-20

Keep 2,986 unlinked NFIRS rows withheld. Territory managers can review 8,224 departments with positive rescue and EMS reports and no service designation. Confirm current operating sites, clinical level and transport responsibility separately.

## Department award review · 2026-12-20

Territory managers should confirm current funding balances, installed equipment and decision authority with the operator. Retained project descriptions include buildings and other non-device projects. Historical grants and contract recipient records remain scoped to the original recipient.

## Roster operating names · 2026-12-20

Continue holding collisions, former names, cross-county disagreements, service areas and unmatched identities separately. Have territory managers confirm operator, current authority and site scope. No additional provider records were acquired.

## County directory and coverage follow-up · 2026-12-20

Territory managers should confirm the operating addresses. The retained street and city comparisons support county navigation only. Delano (93216 versus 93215), Alvo (68302 versus 68304) and North Sioux City (57409 versus 57049) have differing ZIPs. Mount Victory has two agreeing ranges at 212 S Wheeler St. No coordinates, affiliations or coverage areas were transferred. Leave other unmatched records in review.

## API startup and deployment diagnostics · 2026-12-20

The failed Replit build 103cf9b4 returned a truncated log ending at Vite completion. Request the first failed stage and exit code from the full build history if available. Earlier pre-listen errors on c082f0f7 do not identify the failed command. Preserve the prior deployment while investigating.

### Provider account review · supplemental evidence

No new acquisition. The previous 101,211 held relationships require independent identity evidence. For the 8,370 single candidates, compare archived operators and sites against dated identifiers. Unlinked records remain outside provider review.

### Historical station headquarters reconciliation

The previous 7,163 single-candidate same-ID station exceptions include different suffixes. Require exact jurisdiction stem, distinct operator, physical headquarters, direct unique line, county, city and postal match before historical attribution. Retain conflicting addresses, company names, missing identifiers and shared dispatch lines for review.

### State EMS award reconciliation and clinical counts

Florida, Idaho and Virginia grant descriptions establish the funded purpose. Delivery, manufacturer in service, deployment date, available balances and replacement timing remain open. Keep missing clinical denominators unresolved.

### Provider grant detail and field availability

The 16 recently linked state award items establish funded purposes only. Continue investigating unassigned records and source-linked dates without inferring purchase, transport authority, destination performance or survival.

### Historical service labels and annual billing history

The retained archive contains 3,016 station rows with a level across 53,087 source rows. Preserve ambiguous labels, negative flags and conflicting records for field review. No archive label supplies current agency outcomes, installed equipment, ownership or current transport authority. Continue tracing direct clinical cohorts, named assets and dated purchase records. Production parity remains unverified while Replit is unchanged.

### Provider scope, clinical denominators and evidence review

The baseline has 245 quality-category projections, including 228 with medical oversight but no brief quality metric. Seventeen profiles carry brief quality and 15 carry structured clinical observations. No provider-specific pediatric cohort is demonstrated by that baseline. Resolve the reporting agency and cohort from retained records. A single station candidate or a billing relationship cannot supply those results. No paired live database snapshots are available in the verified public build.

### Provider evidence and account preparation, December 24

Review held relationships against independent identifiers. Obtain age-specific cohorts and denominators where applicable. Verify device delivery, program allocation, purchasing authority and reporting years. Keep unknown eligibility open. No production write or publication is part of this pass.

### Provider evidence follow-up and payer periods

Baseline dd6d5527 has 8,049 single candidates, 15 profiles with structured clinical observations and none with a separate pediatric cohort. Seek retained age definitions and eligible counts. Missing saved production and development snapshots prevent live parity certification.

### Historical transport billing review

At e8f25be6, 4,313 historical billing leads included 4,149 missing both dimensions, 105 missing care level only and 59 missing transport only. Reconcile conflicts first within each profile. Seek operating agreements, dated rosters and transport authority.

### Single designation review

The retained review export has 105 missing levels and 59 missing transport statuses. Obtain care rosters or transport agreements through field review. Check ALS support arrangements on 18 profiles and operator continuity on 50 older listings.

### Operator history and provider evidence

Baseline 1360a1dc has 8,036 single-candidate relationships including seven unresolved billing entities. Seven separate billing conflicts involve 2024 services and 2026 no-medical reports. Neither an archived station nor a billing link proves current staffing. No separately identified pediatric outcome cohort in the public review export.

### Historical equipment and care process evidence

At 5ffa0dfb, 8,006 single-candidate relationships remained. Review matching locality names with independent registry evidence. Five of seven clinical processes lacked a denominator. Leave unknown replacement dates and private environment differences open pending evidence.

### Operator identity, federal recipients and account evidence

Review 5,593 historical operator holds using the full locality or service label, registry identity, exclusive physical headquarters and public line. The 178 unobserved federal paths represent 89 distinct geographic fields. A verified end user or provider identifier is still needed. Review the nine providers with incomplete clinical counts for exact eligible cohorts and separately reported pediatric observations. Maintain separate checks for the runtime database binding and recovery rehearsal.

### Staffing and equipment responsibility

Ask the operations chief which units the listed personnel staff, which agency responds, which transports and who supplies equipment. Compare the current roster with dated response agreements by site. Keep differently identified departments separate even if they share a canonical profile. Never infer an individual agency's patient volume from combined rescue reports or shared billing records.

### Phase 3 provider directory review

Obtain corroborating operator identifiers before joining same-name candidates. Keep license geography separate from a street match when counties disagree, and billing links separate from fire identifiers. Seek primary address evidence for missing streets. Keep postal-only locations out of driving directions. Keep the original identifier case for navigation while reviewing the state-specific normalized identity. Review both deactivation and subsequent reactivation dates before describing any NPI's current status. Complete an authorized fresh backup rehearsal before release.

### Residual map coverage

Separate missing evidence, conflicting sources, prior withdrawals, licensing conflicts and inferred associations. Use the matchedReview aggregate from the retained replay to select the next review. Preserve all evidence in place and do not send unresolved addresses to a geocoder.

### Protected provider profiles and map access

Reconcile source identifiers, physical sites and dated operator links separately. Keep ambiguous relationships as checks for the territory manager. A searchable map position requires independent provider evidence before it can become a profile link. Retain unresolved service, equipment, funding and outcome questions without counting them as current commercial signals. Use retained data only for this cycle.

### Concurrent storage readiness

The original isolated readiness failure has no conclusive timing trace. On recurrence, correlate the release and route with the connection or query stage, elapsed time, attempt count and outcome. Keep raw exceptions, credentials and records out of probe diagnostics.

### Private field verification

Missing staffing agreements, recipient identifiers, inventory dates and clinical count pairs remain open. Use the dated source and follow-up fields. Do not propagate a field observation across agencies or into public coverage.

### Private report search and history

The private release and saved identity crosswalk are unavailable in this source checkout. Compare retained identities in isolation before associating saved accounts. Preserve unmatched routes. Check cohort scope, ownership and finance periods before confirming additional reports.

Hold conflicting identities, regional references without a trusted crosswalk and unsupported jurisdictions. Reconcile saved records missing state codes separately.

## Private reconciliation
Recovery archive and production role checks remain outstanding. Keep unsupported identifiers separate. Validate agency and provider keys before copying any report. Review additional cohort definitions, applicability exclusions and source dates with retained evidence only.

## Unlinked directory entries
Review billing-only routes separately from service providers. Require a documented crosswalk for regional and location-only records. The original evidence release and an isolated authorized database restore remain unavailable. Confirm both before persistent backfill. No names or address-only matching.

## Phase 14 · Private registry review

Check private queue summaries against retained profiles after runtime reconciliation. Distinguish payer periods from coincidental year mentions and obtain explicit agency crosswalks before linking.

## Phase 14 · Signed-in source history

Open items include overlapping payer arrangements, missing annual observations, parent FDIDs, regional identity crosswalks and operating authority. Recheck against an isolated verified private release and test signed-in role boundaries. Do not infer ownership from service codes or site records.

## Phase 14 · Private provider evidence

Resolve outstanding operator identities only with explicit source relationships. Rehearse the protected schema on a verified isolated copy before validating live viewer and editor access. Preserve unavailable review totals as unknown.

## Phase 14 · Provider delivery and review · 2026-12-29

The retained national reconciliation reports 100,771 open source records, including 852 billing records with neither state nor route. Keep 90,380 identity gaps, 8,382 conflicts, 1,654 ambiguous records, 280 geography gaps and 75 reviews in their source queues. Do not create a fictitious operator from an address or payer ID. The 11,051 saved-account gaps require current account-by-account comparison, including 804 regional and 210 location-only records requiring a separate crosswalk. Restore a verified private dataset on an isolated target before running scripts/atlas-phase14-install.sql. Recheck the retained probe after installation.

All 45,581 profiles and 51 map envelopes matched the required production shape. There are 60,657 profile location entries and 68,457 state map entries. Different scope prevents treating the difference as unassigned locations without a key comparison.

December 29, Phase 14 verification. Keep the 11,051 unmatched profiles, 100,771 unresolved national source records, 7,800 unassigned points and 28 remaining automatic field rules separate. Recheck dated native keys, provider-specific clinical cohorts and documented inventory before populating those fields. The 40,262 open AFG and 34,795 historical station records need recipient or operator evidence.

## Phase 15 · Retained sources only · 2026-12-29

Of 40,262 open FEMA AFG awards, 1,368 carry one consistent recipient UEI across applicable retained observations (1,279 distinct UEIs). This includes 1,364 archive records and four additional award details. The other 38,894 split into 37,637 without candidates and 1,257 with competing names. Verify a dated beneficiary or subaward record for the specific award. Never transfer an award by name, county, parent or neighboring award. Of 34,795 open historical stations, 26,416 lack candidates, 440 have several, and 7,939 have one. Check operating names (5,551), direct lines (759), localities (267), physical sites (163) and other original roster conflicts (1,199). A historical site does not establish an operator today.

The following fields still need attributable sources. Keep all 45,581 profiles eligible for review and never use a default zero.

- Organization end date, crew size, mutual aid, staffing agency and staffed site need dated rosters or operating agreements.
- Purchasing delegation start, end, limit and currency need the signed delegation. A project budget or board vote cannot establish them.
- Medical contact and end date, leadership authority, start and end need explicit business directories or appointment records. Omit mailboxes and Texas mailing locations as service bases.
- Custodian, confirmed replacement date, unit purchase price and currency need delivered inventory or itemized transactions. Quotes and total contract amounts are insufficient.
- Existing approved replacement year, equipment station assignment and outcome age group rules remain empty. Request the original authorization, device-to-site assignment, or provider cohort definition. Avoid age assumptions from program or registry names.

## Phase 16 · Retained evidence gaps · 2026-12-29

Of 7,575 without a gain across either of the last two rounds, 3,209 are USFA, 2,980 NERIS, 1,139 State EMS, 210 location-only and 37 regional. Two location-only rows have no supported checklist field. Confirm a dated native agency or site identifier first. Among the remaining 7,573, check operator rosters, role appointments and annual operating reports independently of incident volume.

* Grants remain open for 40,262 awards. The 1,368 awards with 1,279 distinct recipient identifiers still need named beneficiaries. Reconcile 293 decreases to the signed amendments. Exclude the documented radio project from medical opportunities. The Nome audits explain one historical award and cannot establish a beneficiary through a later transfer.
* Of 34,795 stations, 7,939 have a single existing candidate. Within that group 493 identify the same headquarters by FDID, address, county and phone but have unresolved operating names. Separately, 97 rows without a reported FDID have a headquarters lead only. Obtain a dated roster or transfer record and resolve who staffed the site before attaching it.
* Eleven missing mappings require an organizational end date, crew size, mutual aid terms, purchasing authority start and end dates, direct medical contact and appointment end, device custodian, confirmed replacement date, actual unit price and currency. A quote, bundle total, service term or license expiry is insufficient.
* Three inactive rules still require a confirmed replacement year, actual equipment-to-station allocation or a provider outcome cohort with an explicit age group. Keep operational staffing distinct from equipment assignment. The reviewed outcome series and regional age groups cannot be combined.

The two queues are a subset of 100,771 nationwide pending source records. The remaining 25,714 consist of 9,554 archived contacts, 4,886 official enrollments, 4,754 organization billing records, 2,986 NFIRS and 16 NERIS incident groups, 1,404 public assistance records, 741 other funding records, 458 practices, 306 Washington rates, 252 geography cases, 184 credentials, 134 state EMS funding records and 39 Washington contractors. These counts describe records, not distinct providers.

The station review question correction adds no identities. Keep all 493 matching headquarters with unresolved operating names in the operator queue, even when a profile already has a specific follow-up question.

### Phase 17 · Evidence still required

- Of the 123 priority station records, 104 have operator-name conflicts and 19 have no historical department ID. Check the roster in effect on the archived contact date and any transfer or shared-service agreement. There are 57 additional station catalog comparisons, including 25 normalized station label agreements. Of the 57, 49 have only a NERIS text comparison with nine postal digits. Another 66 cases lack an eligible second station comparison. No historical operator was assigned.
- Reconcile Missouri ground credentials 189014, 189065 and 189201 with the issuing roster. Confirm each agency separately from the physician record before using its director or scope. Confirm business contacts and appointment terms with current rosters.
- Seek provider-level numerators, denominators, applicable periods and explicit age bands. No pediatric split can be recovered from the available aggregate cohorts.
- Check receiving records, device serials and dated asset lists for paid invoices. Require a signed replacement schedule and a named device for any replacement date. Verify equipment at response bases separately from a headquarters or mailing address.
- All 40,262 unresolved grants and 34,795 historical stations remain on hold. The 75,057 records are part of the 100,771 pending source rows. No new acquisitions or provider links were used.

### Phase 18 · Direct evidence still needed

- Resolve the 28 marked headquarters entries in the Ohio priority roster and competing medical direction listings across 17 Ohio agency codes. Verify signed scope and effective dates. Establish the role of the extra digits in the Hubbardston license phone before dialing it.
- Check renewals for Massachusetts AMB-3443 and AMB-3933 and the county discrepancy for Florida license 10095. Request current operating-base rosters independently of postal records.
- Compare the Gadsden County video laryngoscope grant with the final spending statement, receiving report and equipment inventory. Check the end user and source dates separately.
- Request provider-level aggregate outcomes with cohort definitions and reporting periods, an active inventory including owner and model, purchase and receipt documents and the approved capital schedule. Continue holding unconfirmed grant beneficiaries and historical operators.
