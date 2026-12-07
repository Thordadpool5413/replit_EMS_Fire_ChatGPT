# Nick’s EMS & Fire Territory Intelligence

Evidence-linked EMS and fire provider discovery and territory research. Read MASTER_DEVELOPMENT_DIRECTIVE.md and AGENTS.md before implementation; EXECUTION_ROADMAP.md tracks bounded cycles.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

See ARCHITECTURE_MAP.md for authoritative public evidence, profile, API and PostgreSQL paths. DATA_DISPLAY_MAPPING.json controls shared fact section routing.

## Architecture decisions

Replit is the backend. Keep public source evidence separate from authorized private workspace data. Do not infer equipment ownership, supplier, clinical scope or service territory from geographic proximity.

## Product

National/state/county discovery, distinct agency and station views, public provider profiles, saved workspace profiles, equipment/procurement research and user-confirmed field planning.

## User preferences

Preserve the existing branding, compact readable county cards, desktop/mobile/PWA parity and legitimate user records.

## Gotchas

Run the frontend production build before `python3 scripts/report-project-coverage.py` and `--check`. Run `python3 scripts/check-project-continuity.py`. GitHub sync does not migrate database records; publication is separately authorized. See DEPLOYMENT_RUNBOOK.md.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
