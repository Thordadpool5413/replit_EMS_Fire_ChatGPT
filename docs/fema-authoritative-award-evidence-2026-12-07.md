# FEMA authoritative award evidence acquisition

The new acquisition command consumes the existing national reconciliation worklist, not a separate database or provider registry. It queries exact quoted retained award IDs against the USAspending assistance award search, restricted to grant award types and Assistance Listing 97.044. See https://api.usaspending.gov/docs/endpoints and the official spending_by_award contract. All result pages must agree with the exact native award ID, and duplicate or truncated pages are not treated as completed acquisitions.

Run the existing source-to-destination report after the verified catalog build, then:

```sh
python3 scripts/data/acquire_fema_award_identity.py --limit 10
python3 -m unittest discover -s scripts/data -p 'test_acquire_fema_award_identity.py'
```

The command retains checksummed public source responses and timestamps beneath the existing generated-artifacts/provider-intelligence directory, with resumable bounded acquisition, cache expiration and retry handling. The evidence report references the exact originating worklist fingerprint and source IDs. A state filter selects groups involving that source state; the group retains all related source observations so cross-state conflicts are not hidden.

A uniquely returned exact award with corroborating FEMA program and recipient-state context is classified as award/recipient evidence only. Ambiguous or inconsistent native identities, acquisition errors and legitimate empty search results remain distinct. A verified legal award recipient does not prove which operational provider benefited, and no existing relationship disposition, grant total, provider profile, or production database is changed. Separate corroboration of the operating provider is required before any source record can be linked.

No actual federal response or national exception closures are claimed by this code change. Execute a bounded live pilot from an authorized network after building the worklist, review real response schemas and coverage, and then integrate validated award evidence into the existing provider identity process. Do not promote a result merely because a FAIN matches.
