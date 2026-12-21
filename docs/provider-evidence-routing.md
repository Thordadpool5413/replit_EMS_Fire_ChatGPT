# How ATLAS routes provider evidence

## What the missing counts mean

The baseline is fcc4487. The retained directory covers 45,581 U.S. profiles across 51 jurisdictions and 3,144 county equivalents. Each profile has an organization type. Of the 27,865 without a normalized service report, 18,743 are fire organizations, 7,138 are EMS and 1,984 are combined. The normalized report measures service observations independently of the directory type.

| Without a service designation | Providers | What to verify |
| --- | ---: | --- |
| Corroborating source types | 4,653 | Identify the operator, dates and service agreement |
| Other retained clues | 12,417 | Distinguish a registry entry, response role or billing relationship from operating authority |
| No EMS clue in this comparison | 10,795 | Establish medical scope separately from organization and fire capability |

The first category requires either the same ambulance registration and billing NPI or at least two of incident activity, EMS-only staffing and ambulance records. A deactivated registration cannot corroborate another record. Two billing codes do not count as two independent sources. The second category also includes incomplete or dated roster entries, including Westchester regional rows. These are review categories, not probabilities.

## Backend and frontend destinations

| Original input | Rule at the canonical route | Where it appears |
| --- | --- | --- |
| NERIS department observations | Keep the native department identifier, date, explicit firefighting terms and positive full-time, part-time and volunteer EMS-only counts. Exclude training, general rescue and hazardous materials from firefighting totals. | Geography, profile overview, Sources, field review |
| NFIRS 2024 | Require the linked incident field, state and same FDID. Retain the rescue/EMS count and primary incident denominator. | Geography, department and service review |
| NPPES and state or regional rosters | Keep organization taxonomy codes, dated source keys and date limitations. Do not assign clinical scope from taxonomy. | Review evidence and account preparation |
| Medicare 2024 | Keep billing NPI, year and positive transport codes. Separate A0432 paramedic intercept from transport by the billing provider while preserving the original claim. | Review, pre-call planning, Discovery, TPS and coaching |
| County assignment | Use only documented state and county membership. Keep conflicts and missing address cases in their own filters. | Department field review, source questions and saved account review |
| Held source records and unlinked equipment | Show the original record next to current directory routes, retained candidates and manual search results. Maintain independent state boundaries. | National reconciliation, next verification step and equipment research |

The build joins the existing source facts on the exact state, source and ID. It adds reviewByRoute to service-classification-{state}.json and review totals to service-segmentation-{state or national}.json. The existing public asset loader serves these additions. No new privileged endpoint, table, migration or production write is required. Existing service observations, operating-authority checks, installed inventory, qualified opportunities and rankings stay separate.

Open National intelligence, then Service evidence to verify. Select a count and a state to browse matching providers. Open a provider and expand Sources for dated evidence. In saved accounts the existing fact review workflow accepts attributed notes and flags. TPS requires an explicit action to add a question to a hypothesis. A manual comparison cannot create a relationship.

## Remaining work and evidence limits

- Among profiles missing a designation, 2,068 explicitly report firefighting and 242 have EMS-only personnel. The groups overlap. The full population has 16,814 profiles with explicit firefighting and 3,620 with EMS-only staffing.
- Of 32,401 missing a clinical level, 4,254 have an ALS or BLS billing clue. Of these, 3,286 have ALS codes and 4,008 have BLS codes. The groups overlap. Of 32,894 missing a transport role, 4,583 have relevant historical billing. Confirm the crew, operator and period. Keep reported nonmedical scope separate.
- The 252 county cases after the two placements below split into 27 conflicts, 165 other cases with addresses, and 60 needing a site address. Confirm the physical site before changing county placement or coordinates.
- The 101,211 held records comprise 90,396 unresolved identities, 8,806 conflicts, 1,654 ambiguous matches, 280 geography cases and 75 requiring eligibility review. They include 40,262 fire grant records and 35,219 historical station records. Compare original identifiers, dates and operating sites before mapping. These are record counts across different sources and can overlap with other gap lists.
- Of 200 equipment references without confirmed operators, 185 are contracts and 15 are state EMS records. Confirm the buyer, receiving site and product before creating an inventory or replacement event.
- Of the 319 empty paths, 178 have geographic evidence only, 99 have empty adapter inputs, 16 are empty in the retained federal editions, 24 fall outside the incident schema, one is a diagnostic and one has no structured narrative. Preserve geographic evidence at the correct level and keep empty fields available for future editions.

## Validation

The independent Python comparison reconstructs group membership and geographic counts from the retained NERIS shards, original Medicare rows, NFIRS activity and linked eligibility records. The department workflow check compares the resulting review fields with rendered questions, saved-account field identities and commercial consumers. The two checks use the same canonical roster. They cannot establish a new real-world link where an original identifier is absent.

Reproduce after an audited production build with `python3 scripts/data/verify_service_review.py`, `python3 scripts/data/verify_service_segmentation.py`, `node scripts/test-ems-unit.mjs` and `(cd scripts && node --import tsx check-department-workflows.mts)`. Production persistence, recovery, private API behavior and end-to-end release verification require separate checks on the corresponding deployed revision.

## Service conversations

At baseline b5587c6, the 4,653 profiles with corroborating sources and the 12,417 with other retained clues include 8,025 fire, 7,138 EMS and 1,907 combined organizations. Each profile appears in one starting group. Billing takes precedence, followed by EMS-only personnel, a roster, response history and registration. This order chooses a useful question and does not rank sales opportunities. Multiple billing tiers on a profile may belong to different billing NPIs.

| Start with | Profiles | Ask about |
| --- | ---: | --- |
| ALS and BLS billing | 2,896 | Separate crews, operators and equipment pools |
| ALS billing without BLS | 240 | ALS staffing, monitors and replacement dates |
| BLS billing without ALS | 939 | AED coverage, handoff and intercept partners |
| Air or specialty billing without either tier | 372 | Transport agreements, monitoring and ventilation |
| EMS-only personnel | 237 | Units, response roles and training |
| Agency roster | 237 | Operating authorization and receiving station |
| Rescue or EMS responses | 7,812 | Medical response versus rescue and the transporting agency |
| Ambulance registration | 4,337 | Billing identity, operator and purchasing authority |
| **Distinct profiles** | **17,070** | **All other records remain available in Sources** |

### Where to find the records

Open Service evidence to verify and select the total or a starting group. The county directory and map use the same provider filter. Only a primary site with a point in that county receives a department pin. Station filters compare the actual parent. Clearing the selection restores the broader directory. Search by an original NPI, taxonomy, billing code, roster identifier or department identifier. In Department field review, narrow the group to profiles missing county placement or a map point, or those with funding or equipment records. These additional lists overlap. Among the 17,070 profiles, 13,600 have a primary point and 3,470 lack one. After the two directory placements, 172 still lack a county. The 4,447 profiles in the first four billing groups have 10,986 positive code and place-of-service lines across their retained billing records.

The Sources and Overview panels keep original dated evidence next to the service question. Discovery and coaching use that question. Adding it to TPS is explicit. Saved account review uses the full route and field key and cannot silently change the imported designation. Published service units describe the billing NPI, reporting year, code and place of service. They are not counts of patients, calls or fleet units. The billing descriptions come from the retained 2024 Medicare edition. An intercept cannot supply the transport role. Reported NPI reactivation dates are visible alongside deactivations without assuming current operating authority.

### County and relationship checks

East Windsor in Connecticut has a retained address point on the same street and ZIP with a transposed city spelling. The West Virginia comparison uses the retained USFA county at the same street and ZIP under Lizemore and Lizemores. The review accepts only the specified source pair, address and county. It rejects conflicting counties and does not assign a point, merge identities or change the source spelling. The Ohio comparison remains open.

The ledger and equipment panels can separate zero, one and multiple candidates within the current scope. A single candidate can still have a conflicting historical operator. Compare its station ID, date and address before linking. Never count a document as installed equipment based on candidate count.

### Rechecking commercial calculations

Run `python3 scripts/data/verify_commercial_scenarios.py` with the workspace dependencies installed. The script sends synthetic cases to the application functions in memory and compares the results with an independent Python calculation. It exercises four PulseIQ factors with the CMS denial weight disabled, half-up dollar recovery, replacement and credit limits, reported USD and CAD subtotals at active stages, and bid and contract date boundaries. The fixed date and seed make mismatches reproducible. A passing run does not verify live balances, market coverage, sales outcomes or access to private accounts.

## Single-candidate review

The review started with 10,317 records at fca01bd. The first pass linked 1,189 rows to 1,163 profiles. The operator review at baseline 1d4fe8e linked another 758 historical rows. The remaining 8,370 include 8,363 historical stations and seven municipal billing records.

Start in National intelligence, open the retained source records, select Historical stations, choose **Unresolved / review** and **One candidate to check**. The historical department ID filter separates the following cases within the selected geography.

| ID comparison | Held | Why the record remains held |
| --- | ---: | --- |
| Same FDID | 7,163 | The number is present on the expected state route, but the operator or site did not pass the retained evidence checks. |
| Different FDID or registry system | 149 | A physical site may be occupied by a successor. Confirm a dated relationship to the original operator. |
| No historical FDID | 1,051 | The named parent and physical site need sufficient independent support. |

Expand the verification question and compare the original address and ID with the directory entry. A search never changes an assignment. The seven municipal billing cases have their own question under Medicare and Medicaid. None contributes claims to the candidate department.

### Historical operator review

Select **Same FDID, operator unresolved** and use **First item to check** to narrow the list. Each held record appears once, under the first check it failed. Other issues may still apply. Open a row to see its original station information and a question for the territory manager. Search and filters never create a relationship.

| First item | Rows | What to check |
| --- | ---: | --- |
| Operating name | 6,151 | Confirm the dated operator. A district, company and department may be different organizations. |
| Direct department phone | 607 | Check for a site-specific line, a shared dispatch number, or a change in number. |
| Locality | 246 | Compare the reported county, city and ZIP with the registry. |
| Physical site | 159 | Check units, street details and competing occupants. |

Of the original 7,921 matching IDs, 758 passed all checks across 48 jurisdictions. ATLAS compares the site-designated HIFLD line against the entire pinned USFA headquarters phone column, including rows without a provider route. The line must occur on one USFA row and have no competing site-reported FDID in the state archive. The USFA record must already have an exact FDID, state, name, city and ZIP connection to the directory. The historical record must agree on the state FDID, county, city, ZIP and distinctive operator name. Standard fire department and fire rescue wording is accepted only for an unambiguous operator. A competing site, unit detail or competing operator blocks this recovery.

The resulting **Historical operator only** label appears in Stations and Discovery. The original address and phone remain historical. This evidence does not assign current station ownership, a station number, clinical scope, a service area, equipment, replacement spend or an opportunity. The comparison uses existing public records in memory. The review field contains only the category.

### Historical operators

The 1,159 additional historical rows cover 1,144 providers. Of those rows, 974 match a USFA headquarters, 177 match a NERIS site and eight match a USFA station. Measures or contact details are available on 1,077 rows. The other 82 establish identity only.

The additional rules compare the full street, city, state and ZIP. They preserve leading zeroes on the FDID. They expand a limited set of abbreviations and permit the presence or omission of a volunteer descriptor. A department and a rescue label may differ only with the same distinctive fire organization name, an exact state FDID and a unique native USFA headquarters address. A separate rule accepts a matching USFA station with its physical address and exact parent key. A NERIS-only site requires a unique physical parent match and matching operator names. A conflicting candidate or FDID blocks these rules.

On the provider profile, open Stations to see the source archive, its identity basis and any original figures. Discovery uses the same historical relationship. A station can have a verified operator association without a positive count or public station phone. Keep these identity-only records out of measured history, current apparatus totals, installed equipment and clinical scope.

### State grant recipients

The 30 reviewed rows bring the linked state EMS award count from 111 to 141. Seventeen recipients gained their first funding summary, bringing the total with funding summaries to 8,629.

The 30 individually reviewed source rows name 19 recipients in five retained documents. Reviews pin the document digest and row, source page, reported amount, recipient, state and canonical key. The vehicle report additionally specifies the award county. The retained directory tests check the original Florida license, USFA, NERIS or NPPES identity. Use **Equipment & funding** and **Grants** on the profile. Expand the recipient review for the original schedule and identity reference.

| State | Rows | Recipients | Reported USD across the retained cycles |
| --- | ---: | ---: | ---: |
| Florida | 8 | 8 | $477,187.81 |
| Idaho | 6 | 3 | $511,520.84 |
| Virginia | 16 | 8 | $553,354.61 |
| Total | 30 | 19 | $1,542,063.26 |

Amounts describe source award rows across multiple years. Do not add grantee matches or project totals to those amounts. Equipment wording supports a conversation about intended use. Confirm purchasing authority, vendor, receipt and operational status separately before creating a sales opportunity.

## Quality, pediatrics and payer evidence

| Evidence | Directory profile | Saved account | Interpretation |
| --- | --- | --- | --- |
| Department brief quality metrics | Overview and Quality & outcomes | Overview and Operations & Clinical | Preserve the original period and cohort. Separate process measures, outcomes and other performance figures. |
| Pediatric reports | Pediatric care on Overview, detail under Quality & outcomes | Overview and Operations & Clinical | Require an explicit pediatric cohort for a public clinical result. Mapped respiratory support describes a care process. Never substitute adult survival, equipment or physician data. |
| Public billing | Overview and Claims | Overview and Financial Intelligence | Group transport units and latest Medicaid payments by billing organization. Retain all source years in detail. Exclude mileage from transport units. |
| Workspace snapshots | Quality & outcomes or Claims for an authorized linked account | Operations & Clinical or Financial Intelligence | Summarize current agency rows and named payer periods within the existing permission boundary. Keep all rows in the source table, including scoped comparisons. |

Missing, loading, unavailable and reported zero have different meanings. A provider can have a medical director or a billing relationship without reporting its clinical performance. The summary adds no clinical or financial estimates to downstream scoring.
