---
name: EMS public-source limits
description: Scope and correct interpretation of public NPI, Medicare enrollment, NEMSIS, and Florida EMS license sources.
---

Treat a CMS NPPES Type 2 organization result as an identity candidate only. CMS explicitly warns that an NPI does not establish licensure or credentialing. Preserve the original NPPES name, NPI, address purpose, taxonomy entries, and registry update date as source-record fields; do not auto-merge these into operational agency facts.

An exact, unique organization-name, state, city, and ZIP match can cross-reference an NPI for billing data only. Keep the provider identity and NPPES identity distinct, and keep Medicare/Medicaid figures explicitly scoped to that NPI.

NEMSIS public dashboards are aggregated. They can support national or regional operational context, but they are not an agency-by-agency public license registry.

Florida's Department of Health publishes a licensed EMS provider roster PDF from its EMS service-provider page. The roster includes provider identity, address, county, license number, type, and issue/expiration dates; use the current document and its own processed date. A source link is not an agency-level match until the record is independently matched.

Do not gate a Florida license profile on a heuristic derived operating-name match. Every in-state license identity should remain discoverable under its source-reported name; a derived service label can improve display but cannot decide whether the source record exists.

Massachusetts DPH publishes a downloadable Ambulance Service License export. Its page defines license status `Current` as operational even when the displayed expiration date is earlier; use the source status rather than deriving activity from that date. A license address is not a station location or service boundary, so county placement needs an explicit ZIP-area or exact locality basis and must not create a pin.

CMS Medicare Fee-for-Service Public Provider Enrollment data is a quarterly snapshot of active Medicare enrollment. It is not a full EMS provider inventory or state license roster; an NPI crosswalk should be described as Medicare enrollment only.

**Why:** Florida license holders can have legal names that do not contain EMS-related terms; filtering on those terms hid valid source-native provider identities.

**How to apply:** include all in-state rows from official EMS rosters under their native identifier, keep cross-registry links explicit, and do not derive operations or equipment from an identity listing.

**Why:** Medicare and Medicaid billing data can be useful at an exact organization identity, but the NPI does not establish licensure, service territory, or equipment.

**How to apply:** require a unique same-state match on exact organization name, city, and five-digit ZIP; withhold ambiguous or incomplete joins and label any resulting billing figure with its NPI source.

**Why:** a public record can be authoritative for one field while being insufficient evidence for an agency's current operations, licensure, or equipment.

**How to apply:** keep candidate rows separate from app agency facts, show the exact source field and date, link users to the record, and label each dataset by its actual coverage and purpose.

For NERIS public incident reporting, capability flags alone do not establish that a requested distinct-count aggregate works. Do not describe a successful feature-row count as unique incidents or complete agency call volume.

**Why:** During integration, a distinct-count statistics request was rejected even though the layer advertised distinct-count capability; the validated acquisition counted source report rows instead.

**How to apply:** Validate the actual query and count semantics against returned data before changing labels or formulas. Keep rolling-release coverage and agency participation limits explicit; never infer clinical outcomes from incident-report counts.

Do not classify a provider field as unavailable from the public source just because it is absent from the imported directory projection.

**Why:** A reduced NERIS catalog omitted workforce, registered-unit and service fields that the original public layer already provided. Looking only at the local catalog incorrectly made an import omission look like a source-availability gap.

**How to apply:** Inspect the upstream schema and trace the specific assertion through acquisition, identity resolution, reconciliation and its actual profile topic before declaring that new research or private access is required.
