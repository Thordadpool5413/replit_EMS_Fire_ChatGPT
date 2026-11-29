# Brevard and Chicago Procurement Evidence Audit

**Research Date:** 2026-11-29
**Depth:** Quick
**Sources Consulted:** 8

## Executive Summary

The two examples now have different evidence levels. Brevard County Fire Rescue’s file 7981 confirms the Board approved a $397,667.78 purchase request for six Stryker Power-LOAD systems and six stretchers on May 20, 2025. The record’s six-month delivery statement is conditional on an order being placed; the public pages accessed here do not establish an order, invoice, payment, or receipt. That remains an evidence gap, not proof that no purchase occurred. [[1](https://brevardfl.legistar.com/LegislationDetail.aspx?GUID=9F254495-784C-45CB-99E8-095777FDD297&ID=7398381)] [[2](https://brevardfl.legistar.com/MeetingDetail.aspx?ID=1237313&GUID=511C93D6-8E29-4655-B5F3-6D204AD51904&Options=&Search=)]

Chicago has stronger payment evidence. Contract 243444 names ZOLL Medical Corp and Chicago Fire Department, with a ceiling of up to $10 million. The City’s contract payment page and Open Data records identify payments under that same contract and department. The retrieved rows sum to $9,399,198.40: a summarized $8,666,476.35 for 2024, $315,912.56 across 30 dated 2025 entries, and $416,809.49 across 13 dated 2026 entries through October 15. The 43 individually displayed checks show “Cashed: Yes.” These are real contract-level payment observations, not evidence of which device models or quantities were delivered. [[3](https://webapps1.chicago.gov/vcsearch/city/contracts/243444)] [[4](https://webapps1.chicago.gov/vcsearch/city/vendors/31286790H/contracts/243444/payments)] [[5](https://data.cityofchicago.org/resource/s4vu-giwb.json?$where=contract_number%3D%27243444%27&$limit=1000)] [[6](https://data.cityofchicago.org/api/views/s4vu-giwb.json)]

The profile data now carries the nonoverlapping 2024, 2025, and 2026 payment periods under Chicago’s existing purchasing vehicle. The previous $3,570 voucher is included in the 2026 rollup rather than counted again. The $10 million contract ceiling remains a separate authorization fact. Brevard stays approval-only until a matching order, receipt, or disbursement record is available. No production database was read or changed, and nothing was published.

## Background

This review followed two exact department records already in Territory Intelligence: Brevard County Fire Rescue (FDID:FL:19182) and Chicago Fire Department (FDID:IL:CS931). The question was whether those records support actual supplier payments or delivered equipment, rather than simply an approval or contract limit. The review used public county, city procurement, and open-data pages and matched the Chicago payment rows by contract number, department, and named vendor. Chicago’s published payment search covers city contract and payment records, while its Open Data metadata explains how older payment amounts are summarized. [[7](https://webapps1.chicago.gov/vcsearch/payments)] [[6](https://data.cityofchicago.org/api/views/s4vu-giwb.json)]

The contract record names Chicago Fire Department as the original department and describes portable cardiac monitor/defibrillators and AEDs. Its award amount is expressly “up to” $10 million and the City explains that this requirements contract does not guarantee the vendor any particular order amount. A vendor contract listing points users to contract details for amendments, but the retrieved payment and contract pages do not provide device-level receiving documents. [[3](https://webapps1.chicago.gov/vcsearch/city/contracts/243444)] [[8](https://webapps1.chicago.gov/vcsearch/city/vendors/31286790H/contracts)]

## Key Findings

### Brevard County Fire Rescue: approved, not shown as delivered or paid

The May 20, 2025 meeting record shows item 7981 was approved and passed. The adopted text requests approval for six power-load systems and six stretchers at a total of $397,667.78 and says receipt and installation were anticipated within six months after approval and order placement. That schedule is a forecast tied to a future order; it is not a purchase order, proof of payment, or receiving report. [[1](https://brevardfl.legistar.com/LegislationDetail.aspx?GUID=9F254495-784C-45CB-99E8-095777FDD297&ID=7398381)] [[2](https://brevardfl.legistar.com/MeetingDetail.aspx?ID=1237313&GUID=511C93D6-8E29-4655-B5F3-6D204AD51904&Options=&Search=)]

No matching order, invoice, payment, or receiving document was verified in the public material accessed for this review. The county finance page was not accessible to the public fetch used here, so this report does not claim the transaction did not happen. The Stryker brand in the approval also does not, by itself, establish the final contracted supplier. The existing profile therefore remains an authorization and should not show these 12 systems as delivered or currently in service.

### Chicago Fire Department: contract-matched payments are published

The City’s contract entry identifies ZOLL Medical Corp, contract 243444, specification 1235914, and Chicago Fire Department. It lists original and current award amounts of up to $10 million and a term ending December 19, 2028. The City describes this as an as-needed contract, so the ceiling must not be presented as money spent or as a remaining balance. [[3](https://webapps1.chicago.gov/vcsearch/city/contracts/243444)] [[8](https://webapps1.chicago.gov/vcsearch/city/vendors/31286790H/contracts)]

The contract-specific City payment page lists voucher/check details and marks the 43 individually displayed 2025–2026 entries as cashed. The filtered Open Data query returned 44 matching rows: one 2024 contract-year summary, 30 dated 2025 entries, and 13 dated 2026 entries. Every row identifies contract 243444, Chicago Fire Department, and ZOLL Medical Corp. [[4](https://webapps1.chicago.gov/vcsearch/city/vendors/31286790H/contracts/243444/payments)] [[5](https://data.cityofchicago.org/resource/s4vu-giwb.json?$where=contract_number%3D%27243444%27&$limit=1000)]

| Published period | Record basis | Amount |
|---|---|---:|
| 2024 | One summarized contract payment row | $8,666,476.35 [[5](https://data.cityofchicago.org/resource/s4vu-giwb.json?$where=contract_number%3D%27243444%27&$limit=1000)] |
| 2025 | 30 dated payment rows | $315,912.56 [[5](https://data.cityofchicago.org/resource/s4vu-giwb.json?$where=contract_number%3D%27243444%27&$limit=1000)] |
| 2026 through 2026-10-15 | 13 dated payment rows | $416,809.49 [[4](https://webapps1.chicago.gov/vcsearch/city/vendors/31286790H/contracts/243444/payments)] [[5](https://data.cityofchicago.org/resource/s4vu-giwb.json?$where=contract_number%3D%27243444%27&$limit=1000)] |
| **Total of retrieved rows** | **2024 summary plus 43 dated entries** | **$9,399,198.40** [[4](https://webapps1.chicago.gov/vcsearch/city/vendors/31286790H/contracts/243444/payments)] [[5](https://data.cityofchicago.org/resource/s4vu-giwb.json?$where=contract_number%3D%27243444%27&$limit=1000)] |

The Open Data dataset is updated daily, but totals older than two years are summarized by vendor and contract. Its payment records identify amount, date, department, contract, vendor, and voucher where available; they do not specify delivered model, unit count, line-item invoice, or receiving date. The 2024 value is therefore an annual contract summary, not a set of individually verifiable invoices. [[6](https://data.cityofchicago.org/api/views/s4vu-giwb.json)] [[7](https://webapps1.chicago.gov/vcsearch/payments)]

## Analysis

The source gap is not uniform across providers. Chicago’s existing profile already had a 2024 expenditure and one later voucher, but it omitted the 2025 and remaining 2026 contract payment entries. Replacing the single voucher display with annual rollups keeps the evidence current through the latest dated entry without adding the same $3,570 voucher twice. The total is derived from contract-matched city payment data; it should not be added to the $10 million award ceiling as if both were separate spending. [[4](https://webapps1.chicago.gov/vcsearch/city/vendors/31286790H/contracts/243444/payments)] [[5](https://data.cityofchicago.org/resource/s4vu-giwb.json?$where=contract_number%3D%27243444%27&$limit=1000)] [[3](https://webapps1.chicago.gov/vcsearch/city/contracts/243444)]

Payment and delivery are separate lifecycle stages. The Chicago records support that the named vendor received recorded payments under the department contract, but they do not identify the goods or quantities paid for. They therefore do not establish ZOLL as the last supplier of every monitor or AED currently used by the department. Brevard has not yet reached even the same payment-evidence level in the records available here. Neither example supports inventing current inventory.

## Limitations

The web search/fetch callbacks returned HTTP 402 in this environment, so the official public pages and Chicago’s bounded Open Data query were retrieved directly and saved with their URLs, dates, and response status. Brevard’s Finance and Administrative Services page returned HTTP 403. No private records, customer information, production database, or backend records were accessed. The Chicago payment snapshot’s latest dated entry is October 15, 2026; the City’s dataset metadata says it updates daily, but the retrieved snapshot does not establish whether a later payment was posted after that check date. The 2024 figure is summarized, and neither city record set here provides itemized receiving proof. [[4](https://webapps1.chicago.gov/vcsearch/city/vendors/31286790H/contracts/243444/payments)] [[5](https://data.cityofchicago.org/resource/s4vu-giwb.json?$where=contract_number%3D%27243444%27&$limit=1000)] [[6](https://data.cityofchicago.org/api/views/s4vu-giwb.json)]

## Recommendations

Keep Chicago’s $10 million ceiling separate from the new annual payment history and describe the $9,399,198.40 as the total of retrieved contract-matched payments through October 15, 2026, not as a final contract balance. Keep the 2026 voucher inside its annual rollup. Do not infer device inventory, delivery count, or a last equipment supplier from the payment record. [[3](https://webapps1.chicago.gov/vcsearch/city/contracts/243444)] [[4](https://webapps1.chicago.gov/vcsearch/city/vendors/31286790H/contracts/243444/payments)] [[5](https://data.cityofchicago.org/resource/s4vu-giwb.json?$where=contract_number%3D%27243444%27&$limit=1000)]

For Brevard, obtain a publicly releasable purchase order, vendor invoice, receiving report, or disbursement record tied to adopted file 7981 before changing the status beyond approval. For Chicago, seek itemized purchase-order/release documents and receiving reports for contract 243444 if the goal is to map paid amounts to specific devices and quantities. Any later record should attach to the exact department and contract and retain its own source date and lifecycle status.

## Sources

1. [Brevard Fire Rescue adopted purchase, file 7981](https://brevardfl.legistar.com/LegislationDetail.aspx?GUID=9F254495-784C-45CB-99E8-095777FDD297&ID=7398381) -- Published Not established; use reporting period separately; Tier 1. Evidence: research/sources/followup-brevard-action.md
2. [Brevard County Board of County Commissioners meeting, May 20, 2025](https://brevardfl.legistar.com/MeetingDetail.aspx?ID=1237313&GUID=511C93D6-8E29-4655-B5F3-6D204AD51904&Options=&Search=) -- Published 2025-05-20; Tier 1. Evidence: research/sources/brevard-7981-meeting-action.md
3. [City of Chicago, Procurement Services](https://webapps1.chicago.gov/vcsearch/city/contracts/243444) -- Published Not established; use reporting period separately; Tier 1. Evidence: research/sources/procurement-2026-02-chicago-contract.md
4. [Payment Details for Contract 243444](https://webapps1.chicago.gov/vcsearch/city/vendors/31286790H/contracts/243444/payments) -- Published Not established; latest dated row 2026-10-15; Tier 1. Evidence: research/sources/chicago-243444-02-payment-detail.md
5. [City of Chicago vendor payments filtered to contract 243444](https://data.cityofchicago.org/resource/s4vu-giwb.json?$where=contract_number%3D%27243444%27&$limit=1000) -- Published Latest dated payment 2026-10-15; retrieved 2026-11-29; Tier 1. Evidence: research/sources/chicago-243444-05-open-data-payment-rows.md
6. [City of Chicago Payments dataset metadata](https://data.cityofchicago.org/api/views/s4vu-giwb.json) -- Published Originally published 2018-12-20; data updated 2026-11-29; Tier 1. Evidence: research/sources/chicago-243444-06-open-data-metadata.md
7. [City of Chicago Vendor Payments search and reporting details](https://webapps1.chicago.gov/vcsearch/payments) -- Published Not established; retrieved 2026-11-29; Tier 1. Evidence: research/sources/chicago-243444-04-payment-search-methodology.md
8. [City of Chicago, Procurement Services](https://webapps1.chicago.gov/vcsearch/city/vendors/31286790H/contracts) -- Published Not established; use reporting period separately; Tier 1. Evidence: research/sources/procurement-2026-snippets.md
