import type {LedgerRecord} from './reconciliationRecord';

// A compact stale-row check for a retained edition, never identity evidence.
// The offline builder separately verifies the source archives by SHA-256.
export function stationReviewKey(r: LedgerRecord) {
  const o = r.stationObservation;
  if (!o) return;
  const values = JSON.stringify([
    r.id, r.sourceState, r.sourceCounty, r.sourceCountyReported, r.status, r.stationReviewGap,
    r.candidates?.map(c => [c.state, c.route]) ?? [],
    o.sourceUrl, o.archiveCollectionDate, o.contactDateAsReported, o.name, o.street, o.city,
    o.state, o.zip, o.reportedFdid, o.emsFlag, o.serviceLevel, o.emsLicense, o.specialty,
    Object.entries(o.measurements ?? {}).sort(),
  ]);
  let checksum = 2166136261;
  for (let i = 0; i < values.length; i++) {
    checksum = Math.imul(checksum ^ values.charCodeAt(i), 16777619);
  }
  return (checksum >>> 0).toString(36);
}
