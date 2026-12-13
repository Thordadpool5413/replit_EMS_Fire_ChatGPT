---
name: Discovery publication boundary
description: On-demand public discovery must not enable the separately approved scheduled GitHub publisher.
---

An on-demand inbox check may read the existing fixed public-source scopes without
publishing a snapshot to GitHub. Keep scheduled public redistribution explicitly
opt-in; do not enable it as a repair for an unavailable raw snapshot.

**Why:** The publisher was deliberately gated on administrator approval of public
redistribution and scope. A missing or inaccessible snapshot is not that approval.

**How to apply:** Diagnose snapshot availability separately from API health. Reuse
the public-only field allowlist for read-through collection; never use private
agency records or customer notes to populate public discovery. Process-local
baselines are not durable scheduled monitoring and should not be described as such.
