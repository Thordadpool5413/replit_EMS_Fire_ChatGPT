# Phase 20 · Provider visits and follow-up

## What a territory manager can use

Open **Weekly visit planner** on a provider visit plan or the public fieldwork dashboard. Filter by state, topic or timing, then search by organization, model or identifier. Export the filtered list, or open a provider to carry the selected topic into the field check. The territory directory also filters its existing geographic selection by research topic. It keeps disputed county associations out of a documented match.

On a profile, **Questions to verify** identifies the local evidence gap. **Plan the conversation** gives a contact role, an opening question, a next step and a coaching question. The copied brief includes those prompts. Guided practice works without signing in. Role-play examples are fictional.

The priority list contains 1,087 distinct questions for 1,077 profiles across 49 states. All route and name pairs match the released catalog. Eight providers have two questions and one has three. The 17 Ohio appointment conflicts come first in the research list, followed by 107 evidence checks and 963 identity checks. An open question has no implied due date.

| Question | Count | Evidence to request |
| --- | ---: | --- |
| Medical direction | 18 | Signed appointment, covered bases, term and renewal |
| Organization | 753 | Exact agency identifier and operating entity |
| Station operator | 210 | Staffed location and current operating agreement |
| Operations | 58 | Dated roster and active bases |
| Equipment | 26 | Model, owner, custodian and unit assignment |
| Purchase authority | 16 | Authorized buyer, order, receipt and deployment record |
| Clinical outcomes | 5 | Provider cohort, age group, period and eligible counts |
| Grant | 1 | Beneficiary and proof of receipt |

The 1,023 earlier follow-up profiles remain in scope. Two also have account research in the 39-profile subset. The 77 candidate observations already appeared on the same routes in Phase 19. The review matched 46 equipment references, 25 purchasing records and six clinical references. Duplicating them would inflate apparent evidence volume. The unassigned research list still has 44 records. No appointment, recipient, owner or operator was inferred.

## Inventory

[Public fields](public-fields.csv) lists 1,528 paths across 62 groups. The catalog has 13,564,479 mapped values. No observed path fell outside the declared mapping. This measures routing to a general display or a declared destination. It cannot establish which individual observations are fit for a provider decision.

| Review state | Paths | Interpretation |
| --- | ---: | --- |
| No values in this edition | 445 | Seek source evidence before expanding calculations |
| Dedicated destination declared | 129 | Check actual rendered values and edge cases |
| General viewer with an additional workflow traced | 70 | Selected reads found in visit planning, call preparation or register logic |
| General viewer needing more review | 884 | Check the remaining 10,635,345 values for dedicated use before concluding any are absent from the interface |

Trace annotations are conservative. A path can have several consumers. The report identifies one relevant use where reviewed. Each record still has to pass the applicable identity and evidence conditions. After a production build run `python3 scripts/report-visit-fields.py` to reproduce the CSV on standard output. It covers the provider catalog. The follow-up, research and CRM inputs are reviewed separately.

## Provider coverage

The [91-field register](provider-coverage.csv) measures source-reported fields separately from disputes. A local replay of all 45,581 routes across the 50 states and DC built a visit plan and coaching prompt on every route. It found 335,988 source-reported fields out of 4,147,871 possible entries (8.10%), 278 disputed entries and 3,811,605 gaps. The median provider had seven fields and the maximum was 42. Two profiles had no credited fields. The count excludes user confirmations and does not certify that older evidence is current.

| Source-reported item | Providers |
| --- | ---: |
| Medical director | 1,226 |
| Clinical outcome measure | 19 |
| Outcome population or age group | 2 |
| Equipment manufacturer | 29 |
| Model | 30 |
| Listed owner | 7 |
| Competitor | 13 |
| Purchase date | 6 |
| Deployment date | 3 |
| Replacement year or exact date | 0 |

These counts overlap and have distinct tests. The two population entries cannot be treated as a pediatric cohort count. The 17 roster conflicts are work items and do not correspond one to one to register disputes. All 198 linked account notes remained available on 80 candidate profiles. There were 23 routes with at least one product question supported by the visit logic. No new question, historical CRM note or proposed link earned checklist credit.

## Calculation limits and next work

- An eligible count must be positive and the numerator must be a whole number between zero and the denominator. A reported zero stays zero. Age, cohort and period remain attached. Pediatric and all-age measures stay separate.
- An order does not establish delivery. A receipt does not identify the deployed unit. Replacement timing requires a plan reference. Expired terms, date conflicts and missing records generate review questions. No automatic replacement date is assigned from warranty expiry.
- Model references can trigger questions for ALS monitors, BLS AEDs and mechanical CPR. They do not establish current ownership, a purchase probability or projected revenue. Review product-specific eligibility and documented quantities separately.
- Medicaid payment totals use integer cents for display. Claim lines, unique transports and agency revenue are distinct. Annual comparisons require an adjacent positive base. An exact payer, period and billing entity remain necessary for attribution.
- Resolve the 17 Ohio medical appointments against signed scope and dates. Then obtain provider-level clinical reports and pediatric denominators, asset inventories, receiving logs and approved capital schedules. Verify relationships independently before changing the source register.

## API and release status

The source audit counted 74 existing HTTP operations. All 33 agency operations in the prior worklist are mounted and documented. The frontend calls 32 directly and obtains the dated lifecycle subset through the conversion response. The main specification covers 60 operations. The [discovery supplement](../discovery.openapi.json) describes the other 14, including three feed modes. It was checked against the routes and local error responses. Live upstream payloads still need validation. The supplements are separate from generated clients.

The [shared check contract](../public-visit-checks.openapi.json) describes two proposed operations. This frontend release includes no corresponding server or database changes. When the service is absent, the form allows copy and CSV export and omits publication. The weekly list remains available without shared reports. Device drafts are never uploaded automatically. The shared check interface, when available, treats reports as pending review and keeps disputes ahead of overdue checks, today and the next six UTC dates, followed by undated research and later reports.

Local checks for the public release included the full workspace type check, the API build and all 1,500 tests from `node scripts/test-ems-unit.mjs`. The public-only preview was exercised at phone and desktop widths with sharing unavailable. The catalog reconciliation used `python3 scripts/report-visit-fields.py` on the rebuilt production catalog and the provider replay used the same register and source loading functions as `scripts/audit-retained-depth.mts`.

Source integration, published revision and live database verification are separate checks. This report is a supplement to the project roadmap, display registry, validation record and research backlog. No changes to the scoring denominator or the raw catalog are required.
