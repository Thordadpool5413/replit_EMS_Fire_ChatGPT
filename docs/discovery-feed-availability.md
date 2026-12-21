# Discovery feed availability

The inbox previously depended exclusively on a publicly readable GitHub snapshot.
A 404 at the fixed raw URL produced a 503 even when the API and public source
adapters were healthy. A 404 does not distinguish an absent snapshot from a
repository that is not publicly readable.

The API still prefers and validates that snapshot. If it returns 404, an explicit
inbox check now reads the same fifteen fixed public first-page scopes with the
same normalization, field allowlist, size limits and validation as the scheduled
publisher. No arbitrary URLs, private agency records, contacts or free-form
federal descriptions are included. Nothing is written to GitHub or a database.
The public-redistribution opt-in for the scheduled publisher is unchanged.

On-demand collection runs each scope once in parallel, with the adapters'
15-second and 2 MB limits. A process-wide coalesced cache retains results for
15 minutes, including original observation times; total failures are cached for
one minute to avoid repeated upstream requests. Failed scopes remain explicitly
unavailable with their last successful timestamps. Complete failure returns an
error, never an empty successful feed or a stale snapshot labeled fresh.
Process restarts reset the on-demand baseline; this is not durable monitoring.
The scheduled publisher remains the durable history mechanism.

Snapshot errors other than 404, including invalid content, fail closed. These
must be investigated rather than silently replaced with a new baseline.
