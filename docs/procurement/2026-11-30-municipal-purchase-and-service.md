# Municipal purchase and service approvals

| Existing provider | FDID | County directory scope | Decision date and item | Approved amount | Approval scope |
| --- | --- | --- | --- | ---: | --- |
| City of Merced Fire Department | CA 24030 | Merced, CA | 2026-10-05 · 26-798 | $60,000 ceiling | One Stryker LIFEPAK 35 and accessories under Sourcewell 041823-STY. Truck 51 was the intended placement. |
| Pittsfield Township Fire Department | MI 08108 | Washtenaw, MI | 2026-10-28 · 9.7 | $340,732.60 ceiling | Five LIFEPAK 35 monitors, accessories, service and data from Stryker Sales, LLC, with cooperative pricing and trade-in credit. |
| City of Ann Arbor Fire Department | MI 08101 | Washtenaw, MI | 2021-02-16 · 21-0125 | $95,793.67 base | Six LUCAS mechanical CPR devices from Stryker Medical. The $9,579.37 contingency is separate and conditional. |
| Borger Fire Department | TX KZ601 | Hutchinson, TX | 2025-02-04 · council minutes | $66,655.37 | One LIFEPAK 35 monitor package for the department’s EMS operation from Stryker Sales, LLC. |
| Cookeville Fire Department | TN 71333 | Putnam, TN | 2026-03-19 · consent item 6D | $45,728.94 | One X Series monitor from ZOLL Medical Corporation. Minutes establish the action and Appendix 6D gives the package price. |
| Broken Arrow Fire Department | OK 72002 | Tulsa, OK; also listed in Wagoner, OK | 2026-10-06 · 26-1516 | $642,760.12 | Twelve LIFEPAK 35 monitors from Stryker under Sourcewell 041823-STY. |
| Broken Arrow Fire Department | OK 72002 | Tulsa, OK; also listed in Wagoner, OK | 2026-10-06 · 26-1517 | $48,410.67 | Three LUCAS devices with accessories and four years of service from Stryker under Sourcewell 041823-STY. |
| Contra Costa County Fire Protection District | CA 07090 | Contra Costa, CA | 2025-02-25 · 25-683 | $100,900 ceiling | Stryker Sales, LLC maintenance authorization for 15 covered LIFEPAK units. The proposed agreement period is January 2025 through December 2027. |
| Orange Fire Department | CA 30060 | Orange, CA | 2025-06-24 · 25-0359 | $40,000 | FY2025–26 blanket authorization to Zoll Medical Corporation for EMS supplies, equipment and preventive maintenance. |

The source registry retains the decision URLs, source locators and applicable limits. Merced's legislation detail explicitly shows final action and a Passed status. Its meeting page still displays draft minutes. Pittsfield's November 18 packet includes the October 28 minutes and the carried motion, so the event date is October 28. The October 28 staff packet names the Fire Department as the intended operator. The Broken Arrow October 6 minutes attached to November 3 file 26-19 record the carried five-vote motion on both consent items. The corresponding agenda entries supply package prices. Ann Arbor city and township, Contra Costa's district and nearby independent departments, and Merced city and county have separate provider identities.

The seven purchase decisions carry the approved quantity and equipment product at the approval stage. The two service and supplies decisions carry package procurement evidence. The Contra Costa count describes maintenance scope. Installed inventory, ownership, device receipt and amounts paid remain unverified. No facility, provider, geographic association or production database record was created by this batch.

| Public coverage measure | Before | After |
| --- | ---: | ---: |
| Directory profiles | 45,388 | 45,388 |
| Profiles with a county directory association | 45,119 | 45,119 |
| Profiles with equipment evidence | 47 | 53 |
| Profiles with an equipment supplier | 26 | 32 |
| Profiles with structured procurement evidence | 5 | 13 |
| Profiles with a reported in-service quantity | 6 | 6 |

The source module `municipalProcurementDecisions.ts` feeds the shared `providerProfileEvidence.ts` loader. The existing equipment and procurement field destinations in DATA_DISPLAY_MAPPING.json apply to these observations without additional fields.

Production build and type checks, all 714 unit tests, workspace persistence, nationwide coverage reconciliation, continuity and the historical procurement check passed. Local Chromium verified public Equipment for all eight exact provider routes and saved Purchasing for Cookeville, Broken Arrow and Contra Costa at 1366 and 390 pixels. The rendered checks exercised supplier and package evidence, the approval lifecycle, and horizontal fit. The updated evidence is source-controlled and Replit publication remains pending.
