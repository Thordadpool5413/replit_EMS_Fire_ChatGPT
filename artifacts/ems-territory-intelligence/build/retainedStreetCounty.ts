import type { SnapshotLocation } from '../src/services/nationalLocationSnapshot';
import type { StreetAddress } from '../src/services/providerLocationContract';

// These are address comparisons only. A shared street address is not an
// organizational link. Do not use the peer's coordinates or replace a ZIP.
const reviews = new Map([
  ['NPI:1902077860', { state: 'CA', zip: '93216', peers: ['NPI:1912176876'], fips: '06029' }],
  ['NPI:1851467989', { state: 'NE', zip: '68302', peers: ['NPI:1508162892'], fips: '31025' }],
  ['NPI:1679624480', { state: 'OH', zip: '43340', peers: ['FDID:OH:33235', 'NPI:1790135333'], fips: '39065' }],
  ['NPI:1518473529', { state: 'SD', zip: '57409', peers: ['FDID:SD:62002'], fips: '46127' }],
]);

function streetKey(address: StreetAddress) {
  const clean = (s: string) => s.trim().toUpperCase().replace(/[.]/g, '').replace(/\s+/g, ' ');
  const city = clean(address.city).replace(/^MT /, 'MOUNT ');
  const street = clean(address.street).replace(/^(\d+) SOUTH /, '$1 S ')
    .replace(/ STREET$/, ' ST').replace(/ DRIVE$/, ' DR');
  return [address.state, city, street].join('|');
}

export function retainedStreetCounty(
  key: string, state: string, locations: ReadonlyMap<string, SnapshotLocation>,
  countyStates: ReadonlyMap<string, string>, countyNames: Readonly<Record<string, string>>,
) {
  const review = reviews.get(key);
  if (!review || review.state !== state || countyStates.get(review.fips) !== state || !countyNames[review.fips]) return;
  const source = locations.get(key);
  if (source?.source !== 'NPPES' || source.state !== state || source.status !== 'no-match' ||
      source.countyFips || source.sourceCounty || source.match || source.address?.state !== state ||
      source.address.zip !== review.zip) return;

  const address = streetKey(source.address);
  const remaining = new Set(review.peers);
  const evidence: string[] = [];
  for (const peer of locations.values()) {
    if (peer.key === key || !peer.address || streetKey(peer.address) !== address) continue;
    // Conflicting evidence at this address vetoes even a reviewed match.
    if (peer.status === 'review' || (peer.sourceCounty && peer.sourceCounty !== review.fips) ||
        (peer.countyFips && peer.countyFips !== review.fips)) return;
    if (!remaining.has(peer.key)) continue;
    if (peer.state !== state || peer.status !== 'mapped' || peer.countyFips !== review.fips ||
        peer.match?.method !== 'census-address-range' || !peer.sourceDate) return;
    remaining.delete(peer.key);
    evidence.push(peer.key + ' (' + peer.sourceDate + '), ' + peer.match.matchedAddress);
  }
  if (remaining.size) return;
  return {
    county: review.fips,
    note: 'Directory placement only. The street and city match a retained Census address range. ' +
      evidence.join(' · ') + '. ' +
      (review.peers.some(id => locations.get(id)?.address?.zip !== review.zip)
        ? 'The reported ZIP ' + review.zip + ' differs. Confirm the address before visiting.' : 'Confirm the operating site before visiting.'),
  };
}
