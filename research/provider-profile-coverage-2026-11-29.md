# Nationwide provider-profile evidence coverage

**Audit date:** 2026-11-29  
**Scope:** checked-in public source snapshots and evidence already attached to provider identities. No production database or private agency records were read or changed.

The machine-readable county/state coverage and row-level source/match totals are in `artifacts/ems-territory-intelligence/public/data/public-provider-evidence-coverage.json`. Counts are records in the bundled sources, not a census of active operators. Repeated registry listings are retained; no directory row is treated as proof of an operating organization, station, owner, or service area.

This is a dated coverage and profile-gap audit, not a claim that every directory listing now has provider-specific facts. The bundled evidence contains 107 provider identity keys and 414 fact observations; 80,302 source rows remain unmatched to an attached evidence identity. The existing source inventory describes 38 source candidates and limitations but does not provide complete provider-attributable records for those rows. No facts were synthesized to fill the gaps.

## Geography and identity denominator

| Measure | Previous snapshot | Current audit |
| --- | ---: | ---: |
| States and D.C. | 51 | 51 |
| Census county-equivalents represented | 3,144 | 3,144 |
| County-equivalents with at least one located directory listing | 3,144 | 3,144 |
| Directory source rows | 80,667 | 80,667 |
| Directory rows assigned to a county | Not measured | 72,107 |
| Directory rows outside county-level counts | Not measured | 8,560 |
| Distinct native source IDs | Not measured | 80,457 |
| Public provider-profile routes in the current built directory | Not measured | 45,445 |
| Eligible NERIS department identities | Not measured | 30,672 |
| NERIS station identities | Not measured | 65,970 |
| NERIS station identities independently verified as operating | Not measured | 0 |
| Complete active EMS/fire organization denominator | Not measured | Not available |
| Explicit service-area relationships in attached profile evidence | Not measured | 3 |

All 3,144 county-equivalents have at least one *located listing*. Another 8,560 source rows lack a county assignment and are kept out of county counts rather than geocoded by assumption. This is not evidence that the directory contains every provider operating there. The eligible-provider universe, NERIS station operation, and a complete service-area universe remain unmeasured.

## Before/after field coverage

The v1 snapshot measured only the first five rows. Other current field categories were not measured in v1. These values count source-listing rows with qualifying evidence attached to a matching provider identity; they are not unique-provider totals.

The differences compare the two snapshots; they are not a causal measure of facts added by this task. The checked-in provider evidence and matching rules can change between snapshots.

| Evidence category | Previous snapshot | Current audit | Change |
| --- | ---: | ---: | ---: |
| Dated owned inventory count | 8 | 10 | +2 |
| Dated purchase/acquisition event | 9 | 12 | +3 |
| Published payer breakdown | 15 | 18 | +3 |
| Denial figure naming a payer | 1 | 2 | +1 |
| Equipment evidence | Not measured | 69 | Newly measured |
| Funding evidence | Not measured | 71 | Newly measured |
| Operations evidence | Not measured | 20 | Newly measured |
| Quality/outcomes evidence | Not measured | 25 | Newly measured |
| Billing evidence | Not measured | 27 | Newly measured |
| Contact evidence | Not measured | 23 | Newly measured |
| Station-directory evidence | Not measured | 18 | Newly measured |
| Explicit service-area evidence | Not measured | 2 | Newly measured |
| Procurement evidence | Not measured | 4 | Newly measured |

The current snapshot also contains those field counts by state and county. They count the located source listings in each geography, not separate operators. The prior snapshot did not record the newer dimensions, so no historical source-family or identity-match comparison is available.

## Current source and match coverage

| Source family | Listing rows |
| --- | ---: |
| USFA | 27,102 |
| NPPES | 19,567 |
| NERIS | 30,672 |
| State EMS | 1,852 |
| Regional EMS | 1,474 |
| **Total** | **80,667** |

Current source-identity match status:

| Match status | Source rows |
| --- | ---: |
| Native-ID linked | 105 |
| Reviewed identity relationship | 50 |
| Unmatched source identity | 80,302 |
| Unresolved native ID | 210 |

The current JSON provides source-family and match-status counts by state and county as well as national totals. An unmatched source identity is left unlinked; a missing native identifier is unresolved rather than guessed. Cross-registry aliases are counted as separate source listings even where they resolve to one profile route.

The bundled profile evidence currently contains 107 evidence identity keys and 414 attached fact observations. The source inventory contains 38 references; those references are research leads and limitations, not imported facts.

## Feed availability and remaining gaps

- **NPPES:** national identity candidates only. An NPI does not establish an operating EMS/fire agency, station, or service area.
- **USFA:** legacy fire-department directory snapshot. Listings and FDIDs do not confirm current operation, equipment, or service area.
- **NERIS:** department/station catalog with native IDs and parent links. It is not independent verification of current station operation.
- **State EMS:** Florida, Massachusetts, and Ohio official rosters are staged; Pennsylvania, Texas, and Virginia have lookup references; New York includes a regional catalog. Other jurisdictions still require source discovery or connection.
- **Named clinical outcomes:** no complete national provider-attributable feed. Public NEMSIS research data is aggregate/de-identified; selected agency reports remain attached only where the identity and reporting scope are supported.
- **Equipment/AED inventory:** no complete national owner-attributed feed. Public AED locations do not establish provider ownership.
- **Local purchases and grants:** no complete national provider transaction feed. Authorization, award, contract ceiling, payment, delivery, and current inventory remain distinct lifecycle states.
- **Service areas:** no complete national service-area dataset. A headquarters or mapped point is not a service-area boundary.
- **Authorized agency records:** excluded from this public audit. Existing Replit role-gated persistence remains separate; authorized input is required for private records.

Missing evidence means no qualifying fact was found in the dated bundled sources. It does not mean the provider has none. State/county aggregates remain at their actual geography, and no aggregate outcome or spending measure is copied to an individual provider.

## Method and integrity

- State/county assignment uses source-native geography or the existing documented location-mapping rules. Ambiguous county candidates remain disputed/unassigned.
- Registry aliases are retained as separate source listings. Only exact identifiers or explicitly reviewed identity relationships connect an evidence item to a provider profile.
- Attached facts retain their source and source date. Reporting periods, units, and lifecycle details are shown when the underlying record supplies them; missing metadata is not inferred. A complete audit of per-fact metadata completeness remains outstanding.
- The audit consumes checked-in snapshots and source evidence only. It does not call production APIs or read/write production PostgreSQL.
- National directory denominator, currently operating organization count, station operation, and complete service-area coverage remain expressly unmeasured rather than estimated.
