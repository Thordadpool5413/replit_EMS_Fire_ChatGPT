# Municipal monitor source-to-profile increment

Brownsville is the one new evidence integration. Shaker Heights and Dearborn were already integrated in departmentPublishedReports.ts; the initial integration duplicated those records and failed the exact evidence ID test. Preserve their existing approval records without inserting a second copy. The retained original acquisition file remains unchanged as historical research. The Dearborn January 27 minutes, resolution 1-47-26, establish authorization in the existing displayed observation. Contract execution, delivery and payment are not established. Brownsville remains proposed; do not count it as approved or as current inventory. Shaker Heights ordinance 26-39 records authorization for five monitors and maintenance.

| Native ID | Expected county | Evidence |
|---|---|---|
| FDID:OH:18084 | 39035 | Approved five monitors; $349793.40 authorization |
| FDID:MI:08205 | 26163 | Approved ten monitors; $643660 authorization |
| FDID:TX:BV701 | 48061 | Proposed twenty monitors; $900000 requested package |

Sources and dates are stored in municipalMonitorEvidence.ts (Brownsville) and departmentPublishedReports.ts (Dearborn and Shaker Heights). The branch workflow must confirm the unique canonical identity, expected county, exact evidence presence, regression tests and nondecreasing state/county coverage. No private database write or Replit production deployment is authorized by this public-source increment. No new coverage count is certified before the actual build completes. The national 95% target remains outstanding.
