---
name: Provider source coverage rows
description: How to count cross-registry source listings that resolve to the same public provider profile.
---

Keep each source-native listing as a separate coverage row, even when multiple listings resolve to the same canonical profile route. Enforce row uniqueness with a stable source-listing reference that includes its source identity, not the profile URL.

**Why:** One provider route may be supported by multiple registries with different source dates, licensing or directory semantics. Deduplicating by route suppresses source lineage and understates feed coverage; treating those rows as separate operators overstates the active-provider denominator.

**How to apply:** Count source listings and evidence matches by source-native identity first. Use the profile route only as the destination for facts with an exact or reviewed identity relationship. Report listing totals separately from unique profile routes and from verified operating organizations.
