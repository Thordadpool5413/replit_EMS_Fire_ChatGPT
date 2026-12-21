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
- The 254 county cases split into 27 conflicts, 167 other cases with addresses, and 60 needing a site address. Confirm the physical site before changing county placement or coordinates.
- The 103,160 held records comprise 90,396 unresolved identities, 10,723 conflicts, 1,654 ambiguous matches, 282 geography cases and 105 requiring eligibility review. They include 40,262 fire grant records and 37,136 historical station records. Compare original identifiers, dates and operating sites before mapping. These are record counts across different sources and can overlap with other gap lists.
- Of 200 equipment references without confirmed operators, 185 are contracts and 15 are state EMS records. Confirm the buyer, receiving site and product before creating an inventory or replacement event.
- Of the 319 empty paths, 178 have geographic evidence only, 99 have empty adapter inputs, 16 are empty in the retained federal editions, 24 fall outside the incident schema, one is a diagnostic and one has no structured narrative. Preserve geographic evidence at the correct level and keep empty fields available for future editions.

## Validation

The independent Python comparison reconstructs group membership and geographic counts from the retained NERIS shards, original Medicare rows, NFIRS activity and linked eligibility records. The department workflow check compares the resulting review fields with rendered questions, saved-account field identities and commercial consumers. The two checks use the same canonical roster. They cannot establish a new real-world link where an original identifier is absent.

Reproduce after an audited production build with `python3 scripts/data/verify_service_review.py`, `python3 scripts/data/verify_service_segmentation.py`, `node scripts/test-ems-unit.mjs` and `(cd scripts && node --import tsx check-department-workflows.mts)`. Production persistence, recovery, private API behavior and end-to-end release verification require separate checks on the corresponding deployed revision.
