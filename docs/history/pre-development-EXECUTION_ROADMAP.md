# Execution roadmap

The active application is Nick’s EMS & Fire Territory Intelligence. ATLAS_MASTER_DIRECTIVE.md contains the project governance. The cycle baseline is GitHub main at cd286dd. The live deployment and GitHub results are tracked separately in VALIDATION_REPORT.md.

| Phase | Status and evidence | Dependency and next deliverable |
|---|---|---|
| 1 · Architecture and integrity | In progress. The built directory joins registry identities in assembleProviders.ts and uses loadDepartmentBrief for canonical public facts. Public and linked workspace routing now consume one factSections registry. | Inventory fields outside the public brief, starting with private provider-source imports, and verify each permission boundary and destination. |
| 2 · Identity and relationships | In progress. North Hays EMS now has a sourced Hays County service association visible on its existing profile. Disputed records retain both candidates. | Reconcile the remaining county exceptions using official provider addresses and explicit station or service records. Distinguish mailing, headquarters and territory. |
| 3 · Nationwide coverage audit | In progress. Reproducible 51-jurisdiction, county, profile and station measures now ship from the production build. | Add physical-HQ adjudication, station ownership and direct leadership measures. Verify reported counts against their source universes. |
| 4 · Federal and state acquisition | In progress. Federal catalogs and state rosters feed the build. | Work state roster gaps in research priority order. Record distinct candidates and verified additions after reconciliation. |
| 5 · Equipment and procurement | In progress. Winchester’s dated monitor purchase is visible in Equipment & funding. | Acquire itemized inventories and paid procurement records with operator, supplier, year and quantity. |
| 6 · Finance, leadership and operations | In progress. North Hays fleet status and annual calls render in Operations. | Expand source-backed station/apparatus assignments and distinguish buyer, owner and service provider. |
| 7 · Clinical and reimbursement | In progress. West Palm Beach, Streator and Fairfax have additional cohort-specific outcomes or payment evidence. | Acquire agency reports with explicit denominators and payer attribution. Work comparable records beyond the current jurisdictions. |
| 8 · Unified frontend | In progress. Public topic fact routing and linked workspace routing share the machine-readable registry. | Reconcile exact fields in station and private import routes, then test both authenticated roles. |
| 9 · Nationwide verification | In progress. Production assembly validates every public profile. Browser testing is representative. | Expand rendered fixtures for air medical, tribal, shared purchasing and cross-state operations. Compare the deployed release. |
| 10 · Continuous operations | In progress. Existing refresh workflows and new post-build checks provide repeatable inputs. | Measure source freshness and changes independently from user validation. |

## Next execution order

1. Reconcile source-specific station and headquarters location evidence for providers with no county candidate. Prioritize states using the noCountyCandidate totals in DATA_COVERAGE_REPORT.json, including ties. Keep disputed geography separate.
2. In parallel where evidence is available, ingest dated device inventories and actual supplier transactions. Map owner, operator, purchase, service dates and any documented quantity.
3. Extend the mapping registry to independent station fields and private source records. Add field-level source-to-render fixtures and measure newly displayed facts.
4. After the GitHub release is synchronized to Replit, repeat the live checks in VALIDATION_REPORT.md. Record any differing shards before confirming parity.

Every cycle closes with before-and-after evidence, outstanding blockers, and the next ranked action. Phase dependencies permit independent acquisition while identity or authorization questions remain open.
