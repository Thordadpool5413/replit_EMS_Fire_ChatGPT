# Privacy-safe public identity links and a nationwide import proposal

## Scope and non-actions

The user approved preparing safe mapping fixes and an import dry run, not inserting records. No provider records were inserted, updated or deleted. No production data, credentials, publication or Git push was involved.

The prior read-only inspection confirmed zero rows in the development `agency_records` table. The public directory is a separate, source-backed profile corpus; it is not proof that database agency records exist.

## Public mapping correction

Both anonymous and private API responses now derive their public identifier projection from actual native identity and valid confirmed associations. Stored or client-supplied projections are discarded. The projection contains only version, state, native identifier keys and an identity-conflict flag. Private association rows, reviewer identities, review dates/text, field notes and local source facts remain excluded from public responses.

Shared validators retain state/native namespace and trusted source-URL checks. The browser consumes projected identifiers alongside its private/local facts, including after browser-local source-data hydration. Conflicting identities still block canonical profile resolution. State EMS license confirmation remains source- and state-specific.

The current API schema already permits arbitrary agency payload properties; no new endpoint, required request field, database schema or authentication mechanism was introduced. Mutation permissions are unchanged.

## Actual dry-run result

The planner read the anonymous development preview API before and after acquisition and required its collision-detection snapshot to remain unchanged. It then exercised the existing public profile loaders against shipped workspace files only; external source-network requests were blocked. It pinned all 51 generated state catalogs and 267 loaded source assets by SHA-256.

| Disposition | Canonical source profiles |
| --- | ---: |
| Examined | 45,441 |
| Proposed for end-user review | 34,572 |
| Existing duplicates in visible snapshot | 0 |
| Held for review | 10,869 |
| Database writes | 0 |

Florida has 651 proposed identities and 125 holds. The report is primary-county based: it never assigns a parent organization to every county containing one of its sites. Brevard has 20 proposals and two holds among the profiles whose reported primary county is Brevard; county browsing additionally includes a provider whose primary location is elsewhere.

Held records include 8,440 billing-only NPPES candidates; 1,014 missing/unsupported native identities; 1,082 missing, different-state or inconsistent primary county assignments; 138 county/address conflicts; 159 source-eligibility failures; 35 non-operating-organization classification failures; and one source/profile identifier case discrepancy. Reasons are evaluated in order, so these are exclusive first-failure dispositions, not exhaustive independent defect counts.

The single identifier discrepancy was withheld rather than silently normalizing or merging the source identity. Stations are not organization-catalog inputs, and the planner also explicitly rejects station-shaped NERIS identifiers.

## Reproduce without writes

```sh
./scripts/node_modules/.bin/tsx scripts/prepare-provider-import.mts \
  --preview-origin https://YOUR-DEVELOPMENT-HOST.replit.dev
python scripts/render-provider-import-report.py
```

The importer requires an explicit HTTPS Replit development origin, omits credentials, rejects redirects, bounds page sizes/bytes/counts, rejects cursor loops, rechecks the existing directory, checks source/catalog stability, and accepts no `--apply` flag. All source loaders are restricted to public or generated workspace assets.

Generated outputs are ignored by Git and deployment:

- `generated-artifacts/provider-import/review.html`: self-contained count-based review.
- `summary.json`: scope, dispositions, limits and asset hashes.
- `proposals.jsonl`: public source references, proposed identifiers and held reasons; **not** an executable batch-create payload.
- `county-review.csv`: counts by reported primary county, including explicit unresolved scope.
- `provider-review.csv`: individual public listing names, identity references, proposed/held dispositions and reasons for review; generated from hash-matched catalogs with spreadsheet-formula protection.

## Before any future apply

End-user approval must establish organization/station role, source identity and acceptable geography evidence. A source directory assertion is not independent confirmation of current activity. Do not treat an approximate point as a rooftop or residence as service area.

The anonymous snapshot cannot see hidden/quarantined records. An authorized apply must transactionally recheck native identities and existing account IDs, reject collisions and stale plans, preserve existing histories, and use the existing editor permissions and bounded batch limits. It must not invent missing equipment, clinical, funding, supplier, task or outreach data.

The proposals are identities only. Existing shared evidence loaders—not copied county metrics or synthetic defaults—remain responsible for displaying separately sourced profile facts.
