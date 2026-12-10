# Restricted development provider import

This operator command supplements, rather than weakens, the existing authenticated browser import. Public browsing remains anonymous. Browser writes and private workspace fields retain their existing access checks.

## Environment and target

- Run only inside the managed development workspace, with an explicit `--environment development`, that workspace's HTTPS preview origin, and an independently verified development database fingerprint.
- Obtain the fingerprint through a read-only development database query:

```sql
SELECT md5(current_database() || ':' ||
  coalesce(inet_server_addr()::text,'local') || ':' ||
  coalesce(inet_server_port()::text,'local')) AS target_fingerprint
```

- The command uses the existing Replit database client. It never accepts a connection string, token, cookie, user identity, or alternate database URL as a command argument.
- `REPLIT_DEPLOYMENT=1`, `NODE_ENV=production`, a missing managed workspace identity, a mismatched preview, or a mismatched database fingerprint stops execution. `REPLIT_ENVIRONMENT` describes the Replit platform, not the application's database environment.
- There is no new public endpoint, deployment hook, automatic startup action, scheduled writer, schema migration, or production apply mode.

## Prepare and apply

Run from the workspace root, substituting the independently obtained fingerprint and a new output directory under `generated-artifacts/`:

```sh
pnpm --filter @workspace/scripts providers:import \
  --mode prepare --environment development \
  --preview-origin "https://${REPLIT_DEV_DOMAIN}" \
  --database-fingerprint "$DEVELOPMENT_FINGERPRINT" \
  --review generated-artifacts/provider-import-REVIEW_NAME
```

Preparation reads canonical source profiles, current collision-detection metadata from all saved rows, and the shipped county identity fixture. It never reads session records or private notes/tasks. It performs no database writes. Source assets and the materialized profile payload are hashed; review files are created exclusively with owner-only file permissions.

Inspect the printed eligible/held/duplicate totals and local review. Apply uses the same arguments plus `--mode apply --confirm REVIEW_SHA256`. Confirmation binds the exact review, payload hash, source hashes and target. Reviews expire after one hour. A new preparation must use a new directory.

`profiles.json` contains public-source-derived profiles, not customer records. The resulting records retain the existing source-native identity, geography evidence and missing-value semantics. The administrative run marker is stripped from anonymous API responses.

## Transactions, retries, failures

- Transactions contain at most 250 new selected profiles. The browser's existing 25-record limit is unchanged.
- Every batch verifies the review and pinned source files. Inside the transaction, the same advisory import lock is acquired and the agency table is briefly write-locked. Ordinary edits therefore cannot race the collision check; public reads remain available.
- Raw native identities, valid confirmed associations, legacy identifiers and possible same-name/city matches are checked against **all** saved rows, including records hidden from public browsing. No fuzzy merge is performed.
- Only `INSERT … ON CONFLICT DO NOTHING` is used. An unexpected insert receipt aborts the current transaction. Existing payloads, revisions, corrections, notes and tasks are never updated.
- Preparation excludes ambiguous records. A collision introduced after preparation becomes a hold in the execution ledger, never an overwrite.
- `execution.jsonl` records starts, committed batches and final totals without storing existing records. If the process fails after a commit but before logging it, a retry consults the database and skips the already-present identity safely. The ledger is not the source of truth for record existence.
- Rerunning the same unexpired review is safe. After expiry, prepare again against current saved identities.
- Failure does not undo earlier committed batches. Resolve the reported problem and rerun; do not delete imported rows or reset the database as a retry mechanism.

## Verification

`pnpm test:ems:unit` includes the import contract tests. `pnpm typecheck` includes the operator command and its adapters.

The explicit PostgreSQL adapter verification uses a session-local temporary table, not real provider records:

```sh
./scripts/node_modules/.bin/tsx scripts/provider-import/postgres.integration.mts \
  "$DEVELOPMENT_FINGERPRINT" "https://${REPLIT_DEV_DOMAIN}"
```

It exercises the actual SQL adapter's insert, retry/history preservation and rollback against disposable fixtures. It drops only its session-local temporary table and makes no real agency changes.

After an import, the explicit anonymous API verification reads the reviewed profile set and checks every imported ID, its state/county/native evidence linkage, state-filtered requests, individual requests and private-field redaction:

```sh
./scripts/node_modules/.bin/tsx scripts/provider-import/verify.mts \
  generated-artifacts/provider-import-REVIEW_NAME "https://${REPLIT_DEV_DOMAIN}"
```

The read-only desktop/phone check uses the existing local preview, visits Brevard County, opens a real saved profile and captures both surfaces. It submits no forms and blocks published-app/legacy cloud requests:

```sh
node scripts/provider-import/check-browsing.mjs generated-artifacts/provider-import-REVIEW_NAME
```

## Data boundary

Saving a registry-backed profile is not acquiring new equipment, supplier, grant or clinical facts. Existing public evidence remains joined through native/canonical source keys. This command does not claim to persist all dynamically joined evidence as structured database observations. Nationwide acquisition and evidence persistence remain separate work, and development insertion does not populate the published production database.
