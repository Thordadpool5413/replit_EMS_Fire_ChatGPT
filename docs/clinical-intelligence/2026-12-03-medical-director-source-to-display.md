# Medical direction source-to-display correction

Reported defect: the user cannot find provider-associated clinician CMS evidence or agency quality and billing evidence in Replit.

The existing clinical snapshot was nested in People. The public profile also attempted to reconcile a direct fallback with an already reconciled brief even when the keys differed; the conservative reconciler returns undefined in that case. The public profile now prefers the canonical brief, consistent with the saved profile.

The new shared Medical director & physician evidence panel renders source-reported role, source and observation date, exact validated physician NPI, retained annual utilization, procedure and MIPS records in public Quality and Claims and saved Clinical and Medicare. All retained annual and procedure fields are surfaced. No clinician record is represented as the EMS agency's claims or outcome. Provider cards link to the actual evidence tabs. Missing relationships, unresolved NPIs and absent CMS rows remain separate.

The build uses the existing authoritative department aliases and county associations to publish a clinical-linkage shard for every state/DC, exact provider route, relationship ID, clinician NPI, organization billing NPIs, and agency measure IDs. Existing state/county coverage adds distinct provider counts for source-reported direction, resolved clinician NPI, linked annual/procedure/MIPS rows, structured provider outcomes and processes. National sums are derived from state totals, never from overlapping county counts. The national geographic and gateway layouts consume the generated rollup; county cards and directories consume the existing coverage shards with the additional fields.

The workflow validates the actual built route partition and every geographic count, independently checks retained physician snapshot membership, and retains the result. This is a correction to data relationships and presentation, not a claim that all 45,580 profiles have clinical data. No new CMS extraction, authorized patient-level data, private database import, or live Replit deployment occurred in this increment. End-user production validation remains necessary.
