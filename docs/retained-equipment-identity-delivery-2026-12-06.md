# Retained equipment identity and document reference delivery (2026-12-06)

Baseline: exact PR #270 head validation passed. The national build reported 4,866 funding source rows scanned, 228 records with equipment references, seven provider-linked records, 221 unlinked records, 76 named model mentions and 35 literal quantity mentions. These are not unique installed assets.

This increment adds seven explicit award-item identity reviews using retained official state licensing and USFA/NPPES registry records and existing provider crosswalks. No generic name-only approval, supplier-to-end-user inference or production record change. Bradford, Lynn Haven, Pembroke Pines, Greenbackville and Bedford County are the reviewed recipient candidates. Remaining ambiguous identities (including the Sarasota city/county wording and the Sumter EMS numbered program) remain held.

The existing award shard preserves the exact source ID, native text, source field and recipient role. Source-context delivery, geographic evidence coverage and the profile research view share the recovered references. Installed inventory coverage, quantities and business calculations are not inflated by grant/contract text. Suffix counts such as AED (4) are literal source counts; contract periods are distinct from device lifecycle dates.

Validation: independent source-row and route receipts in scripts/data/validate_national_reconciliation.py, plus regression tests for geographic coverage, precise source fields, source context, Discovery and precall planning. Exact revision workflows must pass before claiming this increment is verified or merged. No production migration, sync or deploy performed.
