# Publication and recovery boundaries

This cycle does not authorize publication or production data mutations.

1. Preserve the current commit and dirty working tree before upstream integration. Never force push, reset destructively, clean or discard work.
2. Build and verify the combined source. Run `pnpm run typecheck`, `pnpm run test:ems:unit`, the frontend production build, then `python3 scripts/report-project-coverage.py` and `--check`, continuity and changed-path permission/render checks.
3. Public registry and curated facts are published as build artifacts. GitHub synchronization does not copy PostgreSQL records. Do not overwrite production records with development data.
4. No migration is needed for the public procurement batch. Future migrations must be additive/reversible where practical, with an explicitly verified backup and separately authorized production changes.
5. Keep private imports, notes, reviews and follow-ups out of public JSON, bundles, caches and logs. Read-only render tests use isolated local fixtures and block external database destinations; do not launch a production client capable of flushing queued writes.
6. Use the authorized non-force GitHub workflow; inspect the checks on the exact integrated revision. Separate source integration from a Replit publish action.
7. Before any separately approved publication, verify required runtime configuration by presence, migration status, actual production data path, source versions and recovery procedure without exposing secrets.
8. After approved publication, obtain the actual published URL and release identifier through deployment tooling. Check health, API schemas, JSON content types, source versions and representative rendered equipment, procurement and clinical values on phone and desktop.
9. A JSON request returning the HTML shell is a failure even with status 200. Record blocked access and unknown revisions explicitly.
10. Recover source from the preserved recovery branch/bundle/checkpoint rather than overwriting user records. Do not assume a source checkpoint covers every production database change.

## Read-only published-build commit check

The web build publishes `source-revision.json` at the app's base path. It contains only a schema version and the full source commit SHA (or `null` when the build environment cannot determine one). Check the public file after an approved publication with:

```sh
PUBLISHED_APP_URL=https://your-published-app.example \
EXPECTED_MERGED_SHA=<full-commit-sha> \
pnpm run check:published-commit
```

The check makes one unauthenticated, cache-bypassing `GET` to that version file only. `PASS` means the SHA matches; `MISMATCH` means the published bundle reports another SHA; `UNAVAILABLE` means the file could not be reached; and missing or invalid version data is reported separately as unavailable metadata. It does not access customer data, call an API or database, publish, or redeploy. A successful build is not a substitute for this check against the actual published app URL.

Current production verification: not executed; no new release is asserted.
