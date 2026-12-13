# Architecture and authoritative paths

## Shared public source context · December 5, 2026

`departmentBrief` and `supplementalPublicEvidence` feed the existing `publicFieldLineage` registry through `providerSourceContext`. Public Sources, linked saved preparation, selected account coaching and Discovery share canonical source context with original source, revision and association identity. The extended integration verifier emits typed supplemental receipts; the independent Python validator reconstructs their original values. `DATA_DISPLAY_MAPPING.json` records actual services, consumers, scopes and verification paths. Private records retain their authorized workspace pathway.

## Existing application
- Runtime: Replit managed web and API services; source control: Thordadpool5413/replit_EMS_Fire_ChatGPT. No new backend or database is introduced.
- Frontend: `artifacts/ems-territory-intelligence`, React/Vite/TypeScript. Public profile route: `?profile={state}/{source}/{id}#{section}`.
- Public identity: `src/services/departmentIdentity.ts`, reviewed state-qualified aliases, and `build/assembleProviders.ts`. Source listings are not universally resolved active providers.
- Public facts: curated `src/data/providerProfileEvidence.ts` and imported source modules, plus public `public/data/providers` and registry shards. `src/services/departmentBrief.ts` selects canonical facts; `src/services/reconcileProviderEvidence.ts` reconciles exact identity observations.
- Build publication: Vite invokes `build/assembleProviders.ts`, resolves public briefs for every profile and emits public directory/evidence-presence shards in `dist/public`. Source-controlled public facts reach the browser through the built bundle and these public artifacts; no database import is needed for this batch.
- Public profile: `src/components/profile/ProviderRecord.tsx`; saved profile: `src/components/FocusedProviderProfile.tsx`. Both use the shared public brief and `ProviderEquipmentFunding`. Saved purchasing additionally uses `ProviderProcurementEvidence`; public equipment includes it.
- Display contract: `DATA_DISPLAY_MAPPING.json`. Its factSections are consumed by brief routing; the procurement field contract is consumed by metadata rendering and validated by tests. Other categories remain category-level and require incremental field expansion.
- Station directories retain distinct source editions. Department context is not station-owned inventory.

## Existing private backend (unchanged)
- Express API: `artifacts/api-server/src/routes`.
- PostgreSQL/Drizzle schema: `lib/db/src/schema/index.ts`.
- `agency_records`: saved agency records. Provider-source and follow-up paths enforce existing workspace permissions; public bundles never import private workspace evidence.
- `provider-sources.ts` uses `requireAgencyWorkspace`; private sources are separate from bundled public evidence.
- No customer records were queried to produce this architecture map. Actual production database contents, schema application and release parity have not been verified in this cycle.

## First cycle data path
Government procurement page → bounded retained public excerpt → exact FDID identity already supported in the registry → `procurementEvidenceCycle.ts` → canonical reconciliation → `loadDepartmentBrief` and built evidence-presence → public equipment / saved purchasing and equipment → rendered verification.

## Idaho award source path
Official EMSAVE PDF and exact recipient/identity review → pinned importer and source-row JSON under `src/data` → `stateEmsAwards.ts` with report county preserved separately → `loadDepartmentBrief`/`ProviderEquipmentFunding` → anonymous public and saved profile award detail. The PDF source is part of the Replit application build; it is not inserted into PostgreSQL. No private data, production records or database migrations are part of this path.

## Unresolved work
See REQUIREMENTS_MATRIX.md and RESEARCH_BACKLOG.md. A functioning public artifact path does not imply complete live acquisition, station parity or fully adjudicated headquarters.
