// Only these audited releases may reuse the older review evidence.
// Per-record identity, date, address, county and unresolved-status checks still apply.
// Preserve the evidence revision for server acknowledgments and history.
export function compatibleReviewSnapshot(original:string, current:string|undefined) {
  return current===original || (original==='2026-11-25T19:32:48.173523+00:00' &&
    (current==='2026-11-26T04:37:37.681763+00:00'||current==='2026-12-20T02:35:46.622881+00:00'));
}
