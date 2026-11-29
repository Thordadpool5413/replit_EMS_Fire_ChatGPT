# Public state EMS award adapter recheck

Rechecked on 2026-11-29. No production queries or writes.

## Sources and edition boundaries

The starting inventory is `research/provider-evidence-source-inventory.json`, entries
`provider-grants-24` and `provider-grants-26`, with saved PDF text in
`grants-02-florida-ems-matching-awards.md` and `grants-03-virginia-rsaf-awards.md`.
Both live PDFs were fetched again and their complete layout text extracted locally.
The saved research is extracted PDF content, not a binary PDF archive.

| Source | Live URL | PDF SHA-256 | Checked rows |
| --- | --- | --- | --- |
| Florida Health, State EMS Matching Grant Awards 2026 | https://www.floridahealth.gov/wp-content/uploads/2026/02/ems-matching-grants-awarded.pdf | d81ae05dac8db6f1e8384955daaf5e6f7537ce832061751873bd6c23fd42353d | 43 project rows, 2 pages |
| Virginia Health, RSAF awards July 1, 2026–June 30, 2027 | https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf | bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409 | 130 item rows, 63 recipients, 33 pages |

Florida's 43 state awards sum to the published $1,941,991.97. Separate local
matches and project totals are retained. A printed dash stays unknown, not numeric
zero, even where the project total equals the state award. Partial/Full/Fully are
source funding labels, not payment or delivery statuses.

Virginia's item awards sum to the published $4,603,214.62. The PDF reports
item amounts, State/Local match ratios, conditions and recipient totals. The adapter
does **not** turn the match ratio into separately reported state dollars, local
dollars or project totals. Recipient subtotals and the document grand total are
validation context, not additional award events. Grades are not clinical outcomes.

Neither document supplies an explicit publication date or item award transaction
date in the reviewed content. Neither upload path, file name nor award cycle fills
those fields. The Virginia cycle end is not imported as a spend-by deadline.

## Existing imports and identity review

The earlier Florida packet import contained five awards, not five new grant events:
two Baker County projects, one Jacksonville project, one Laurel Hill project, and
one Madison County project. Their previously reviewed provider keys are retained
explicitly for those five exact document rows. Prior source observations are kept
on the canonical events rather than listed as additional awards.

Jacksonville's earlier imported values were $25,872.19 award, $8,620.06 match and
$34,492.25 project total. The live schedule reports $25,872.19, **$8,624.06** and
**$34,496.25**. This is a discrepancy in the prior import; no formal amendment was
established. Both observations remain available with that qualification.

One Virginia identity was independently reviewed: RSAF MR-C01/06-26, Richmond
Ambulance Authority, is linked to organization NPI 1134124431. Its official contact
page (https://raaems.org/contact/) and the public NPPES organization API
(https://npiregistry.cms.hhs.gov/api/?version=2.1&number=1134124431) agree on
the agency office phone; the NPPES entity is a Richmond, VA land ambulance
organization. It is not Richmond Ambulance Service Inc. NPPES is not treated as
current EMS licensure proof. These are agent public-source identity reviews, not
user confirmation of an award or evidence of delivery.

All other rows remain unlinked public review candidates. A unique recipient-name
match, municipal parent, alias, shared geography or project brand cannot attach
one to a provider. See the explicit row-level links in
`artifacts/ems-territory-intelligence/src/data/stateEmsAwardLinks.ts`.

## Refreshing and checking locally

1. Download the two linked PDFs under ignored `generated-artifacts/state-ems-awards/`
   as `fl.pdf` and `va.pdf`; extract `fl.txt` and `va.txt` with `pdftotext -layout`.
2. From the web package, run:
   `pnpm exec tsx build/importStateEmsAwards.ts <absolute-input-directory> <absolute-output.json>`.
   The importer is deliberately bounded to these editions and checks row counts,
   recipient count, amount arithmetic and published grand totals. New editions
   need a deliberate adapter update, not a silent partial import.
3. A changed document hash changes every record ID. Do not carry reviews forward
   from recipient names. Review explicit duplicate/reprint or supersedes relations.
   Conflicting repeated IDs, unsupported revision chains and invalid relationships
   remain quarantined review candidates; original source rows are retained.
4. Run `pnpm run test:state-ems-awards`, typecheck, then the existing
   `build/assembleProviders.ts` into an ignored local output directory. Its directory
   validation rejects reviewed links whose exact provider identity no longer resolves.

Generated `awards-FL.json` / `awards-VA.json` expose `stateEms.records`,
`stateEms.candidates`, duplicate references and counters as public source data.
Only `byProvider` contains attachable funding evidence. Static profile views and
the directory assembly use the same reviewed award objects, preventing double
counting on reconciliation. No equipment, supplier, spendable balance, procurement
delivery, license status or expenditure is generated from these grant awards.
