# EMS & Fire clinical intelligence: execution package

Prepared 2026-11-30 for the existing repository `Thordadpool5413/replit_EMS_Fire_ChatGPT` (default branch `main`). Brand-neutral, additive proposal. This package is not application code and does not contain newly acquired physician or outcome records.

## Install and run
1. Unzip into a temporary directory, not over the repository. Copy `docs/clinical-intelligence/` into the repository after checking for existing equivalents. Never overwrite existing control files.
2. In Codex or an authorized ChatGPT coding environment, open the existing repository and paste `START_EXECUTION.md`. The agent must reconcile the proposed contracts with live code, record the current commit and baseline, and append `AGENTS_APPENDIX.md` to the existing root instructions only after checking for conflicts.
3. The agent must merge applicable entries from the proposed mapping and source registry into the existing canonical root registries, not create a second runtime registry. Update the requirements matrix and roadmap, then implement the first bounded vertical slice. Continue with `RESUME_EXECUTION.md` in subsequent sessions.
4. Replit remains the runtime. Preserve unsynchronized Replit changes; verify source-control, deployment and live data separately. The package author did not commit, deploy or query production.

## Files
- START_EXECUTION.md and RESUME_EXECUTION.md: executable session prompts.
- AGENTS_APPENDIX.md: short durable project instructions; append, do not replace.
- docs/clinical-intelligence/IMPLEMENTATION_CONTRACT.md: technical design and gates.
- FIELD_MAPPING.json: logical fields, source IDs, normalization, identity, destinations and tests. Physical column/API bindings remain to be confirmed and materialized by the agent.
- SOURCE_SEEDS.json: initial source discovery routes; terms, schemas and operational status still require verification.
- JURISDICTION_QUEUE.json: all 50 states and DC; initial source routes and provider/county discovery workflow. Queue presence is not research completion.
- IDENTITY_RULES.json: deterministic relationship rules and prohibited joins.
- CLINICAL_MEASURE_REGISTRY.json: measure families, grain, restrictions; not a substitute for licensed/versioned technical definitions.
- EXECUTION_QUEUE.json: bounded deliverables, dependencies and acceptance gates.
- ACCEPTANCE_CASES.json: expected behavior for future implementation; not executed against the app.
- CHECKPOINT_TEMPLATE.json: durable per-session evidence structure (all result counts null).
- validate_contract.py: package consistency checks, not application integration tests.

## Inspected repository references
- [Architecture map](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/blob/main/ARCHITECTURE_MAP.md)
- [Agent instructions](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/blob/main/AGENTS.md)
- [Display mapping](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/blob/main/DATA_DISPLAY_MAPPING.json)
- [Roadmap](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/blob/main/EXECUTION_ROADMAP.md)
- [Public evidence](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/blob/main/artifacts/ems-territory-intelligence/src/data/providerProfileEvidence.ts)
- [Canonical identity](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/blob/main/artifacts/ems-territory-intelligence/src/services/departmentIdentity.ts)
- [Shared brief](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/blob/main/artifacts/ems-territory-intelligence/src/services/departmentBrief.ts)
- [Private schema](https://github.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/blob/main/lib/db/src/schema/index.ts)

The repository roadmap documents 45,388 public directory profiles and 3,144 county equivalents in its November 29 audit. These are repository-reported historical counts, not a fresh production baseline or a verified count of active unique EMS agencies. Do not substitute them for an actual inventory query.
