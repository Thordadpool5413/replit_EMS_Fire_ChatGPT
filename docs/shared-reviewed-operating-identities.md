# Shared reviewed operating identity contract

The existing individually reviewed Virginia and Idaho NPPIs now use a data contract instead of executable organization-name exceptions. The existing national standalone operating cohort is read directly from nationalAmbulanceReconciliation.json. No duplicate copies of that edition are created.

The shared contract is used by the directory admission path, saved-account eligibility and agency API through providerServiceName.mjs. Exact source state, NPI, legal name and independently reviewed scope are required; the display name may be the exact reviewed legal or DBA name. Billing-only reviews are not standalone operating identities. Deactivated native identities remain excluded from the reviewed account branch.

Original national cohort: 154 existing operating identities in 38 states, 152 recorded county equivalents; two individually reviewed operating identities. These are not new provider profiles, new licenses, new equipment records or new source links. The regression checks the current source directory, ambulance taxonomy, active status, canonical collision and actual account eligibility for every reviewed identity. Future additional reviews require evidence records rather than code branches.

No production database writes or bulk account creation are performed. The existing NPPES bulk-import hold remains in force pending its separate duplicate and migration certification. Geographic role reconciliation, identity crosswalk promotion and remaining held source relationships are separate workstreams.
