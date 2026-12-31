# ATLAS · Phase 19 account evidence

Use **Before the visit** on a provider profile to compare the source, date and scope. **Find other accounts and notes** opens the Ohio leadership comparisons, original follow-up list, research and CRM profiles, unassigned records and Ohio source directory. Each matched account opens separately. **Record a field check** prepares a public-information note for copy or CSV export. Check the document before using the information as an established fact.

## Results on December 30, 2026

The national comparison uses the same 45,581 provider routes and 91 fields as Phase 18. Every route returned six visit topics, a contact role and an opening question. The comparison found no lost fields, missing source reads or changes to the 278 disputed fields.

| Measure | Phase 18 | Phase 19 |
| --- | ---: | ---: |
| Supported provider fields out of 4,147,871 | 331,440 | 335,988 |
| Share with source evidence | 7.99% | 8.10% |
| Profiles with a clinical outcome measure | 15 | 19 |
| Profiles with a documented equipment owner | 7 | 7 |
| Profiles with a confirmed replacement date | 0 | 0 |

Across 1,157 providers, 4,548 additional fields qualified. Gains by category overlap. Operations leadership improved on 1,151 profiles, grant information on 547, equipment on eight, outcomes on four and organization details on two. A dated field can document an earlier period. It does not necessarily describe operations today.

| Original follow-up list | Profiles | Next step |
| --- | ---: | --- |
| Added source-supported fields | 30 | Verify current scope for 26 Ohio, two Massachusetts and two Florida providers. |
| Additional review context only | 472 | Confirm the document or reported activity with the organization. |
| No additional field or source context | 521 | Establish the operator, credential or local evidence first. |
| Total | 1,023 | All remain searchable, including 210 listings without a department identifier. |

All 17 Ohio medical-direction disputes have a separate comparison route and additional evidence. Sixteen received a source-supported operations contact. The two conflicting Moorefield chief listings are visible for review. No agency received a current physician appointment from an unmatched roster. In Genoa, the [protocol cover](https://dam.assets.ohio.gov/image/upload/ems.ohio.gov/links/21-111_Delaware.pdf) and trustee action support historical direction. Request the current agreement.

## Evidence and field map

The [field map](fieldMap.json) lists all eligible fields by source. Empty arrays identify review material that carries no independent field credit. All amounts in the Ohio award file use integer US cents. Individual claims should be traced through their cited documents, including the original reporting period and exclusions.

| File | Records | Data layout and limitations |
| --- | ---: | --- |
| [Provider observations](documents.json) | 118 | 69 routes, 76 distinct source URLs before page anchors. Each observation includes a route, exact name, topic, date, finding, scope, public URL, suggested question and individually eligible fields. |
| [Ohio source entries](ohioDirectory.json) | 1,509 | Code, agency, locality, level, chief, stroke submission date. Of 1,507 chief entries, 1,154 reached provider pages. Of 711 submission dates, 622 reached provider pages. A submission date carries no outcome credit. |
| [Ohio awards](awards.json) | 665 | Agency code, priority category and award cents. The source has 658 agency codes totaling $2,506,060.34. The eligible provider subset has 635 rows on 630 profiles totaling $2,351,995.42. Keep multiple categories separate. |
| [Follow-up list](followUp.json) | 1,023 | Route, displayed name, review group, alternate candidate if present, optional Ohio CRM row. No automatic identity merges. |
| [CRM history](crm.json) | 134 | Candidate route, profile name, workbook account, model, category, quantity, date, qualification, status, product reference, CRM row and Ohio reference. Historical lines can overlap. |
| [Account notes](notes.json) | 80 | Candidate route, profile name, source account, stage, period, detail, follow-up, source link, reference and CRM row. Includes 61 purchasing records and 19 clinical observations. |
| [Study counts](studies.json) | 28 | Route, name, period, measure, numerator, denominator, scope, source and row. Rates use the stated count pair and one decimal place. City-level studies stay in context. |

The last three files contain 242 records. Of those, 198 appear as review notes on 80 profiles. The 36 unassigned equipment records and eight unassigned purchase records remain searchable by source account. Each line retains the source reference even when its profile fields are blank. The dated account and cohort extracts come from the Phase 19 workbook. Their original links are references, and availability can change. The 118 additional research observations are distinct from those extracts. An observation and a workbook entry may describe the same event.

The topic numbers run from zero to six in this order. Medical leadership, clinical performance, installed equipment, competing manufacturers, purchasing history, replacement timing, and service and operations.

Ohio sources include the [agency directory](https://ems.ohio.gov/ems-trauma-data/data-center-resources/ohio-ems-agency-list), [stroke submissions](https://ems.ohio.gov/programs-services/medical-direction/acute-stroke-guidelines) and [EMS awards](https://ems.ohio.gov/programs-services/ems-grants/ohio-ems-grants-awards). State source entries without an eligible provider observation remain in the source directory. The Texas award leads require independent beneficiary confirmation. One uses the Springlake spelling where the department lists Spring Lake.

## Implementation and review backlog

### Phase 19 · Public account evidence

Review the 17 Ohio leadership conflicts and the 1,023 records that did not gain a field in Phase 18. Keep public CRM history and account notes available on individual visits and in the searchable review lists. Use source dates and scope when comparing clinical studies, monitors, grant awards, purchasing decisions and deployment. Let the TM record a check against the displayed profile, copy it or download a CSV for review. Keep public release of the reviewed records independent of any database write.

### Phase 19 · Provider evidence and field verification

- Public access applies to the released CRM history and account notes. Preserve reference rows, dated scope, original account names and evidence limitations. Unassigned rows remain searchable without a profile link.
- Match a provider source on canonical route and exact displayed name. For the Ohio roster and grant supplement also require an admitted State EMS observation, exact code or confirmed membership, state, name, locality, level, edition and source URL. Never convert a similar ID or a chief listing into a medical appointment.
- Compare cohort counts only within the same agency, age group, reporting period and endpoint. Report 0 of a positive denominator. Withhold rates for absent, invalid or zero denominators. School and community case reports cannot supply provider survival rates.
- Maintain the distinction between award, proposed acquisition, authorization, purchase, receipt and documented service. Count equipment in service only when the source reports that assignment. Require separate evidence of ownership and funded replacement.
- The copy and CSV controls export a pending review for the active profile only. No automatic database write, credit, appointment, ownership inference or forecast follows a field check. A submitted document needs review before publication.

### Phase 19 · Documents to obtain

- For the 17 Ohio holds, request the signed agreement, agency identifiers, commencement and end dates, covered units and a signed protocol. Resolve Marion Township's two primary names separately. Check Genoa's renewal, Scioto Valley's activation date, the Troy protocol conflict, and the two Moorefield chief listings. Keep the state and department records distinct.
- Reconcile 38 alternate routes against the operating credential. Obtain department IDs for the 210 location-only rows. Agency names, shared localities and fire department numbers do not establish identity on their own.
- Request contemporary adult and pediatric outcome tables with exclusions, counts, period and cohort definition. Confirm sources for the excluded or unlinked cases in historical pediatric research. Keep community case narratives outside rates.
- Request the receiving log for Licking Township, the disposition of Jackson Township's donated units, serial-level custodian records, the final Gadsden vendor invoice and Monroe's approved capital amendments. Compare all 44 unassigned records with a source containing a service identifier. Review Ohio award recipients and Texas name-and-county leads before claiming expenditure or field use.
- Review TM exports independently. Field checks are portable copies. Automatic publication of new field entries, Replit synchronization and a live database reconciliation are separate work.

### Validation

The national comparison read all routes from an independently generated 2,424-file catalog and evaluated the 91-field register with no user-entered reviews. The release checks include the full unit suite (1,485 passing), application type checking, API build, style ownership and project continuity. The browser checks exercise anonymous visits at 390 and 1,366 pixels, identity comparisons, CRM search, brief copying, denominator validation, zero counts, replacement evidence and CSV download. GitHub checks and deployment are independent of the local preview.
