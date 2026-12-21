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

// Directory geography only. A co-located department cannot supply a pin,
// operating identity, coverage area or equipment evidence to its neighbor.
export function sharedAddressCounty(
 key:string,state:string,locations:ReadonlyMap<string, SnapshotLocation>,
 countyStates:ReadonlyMap<string,string>,countyNames:Readonly<Record<string,string>>,
){
 const source=locations.get(key);
 if(!source?.address||source.source!=='NPPES'||source.state!==state||source.address.state!==state||
    source.sourceCounty||source.countyFips||source.match||!['no-match','not-eligible'].includes(source.status))return;
 const street=source.address.street.replace(/, POST OFFICE BOX \d+$/i,'');
 if(!/^\d+\s+\S/.test(street)||!source.address.city.trim()||/\b(?:P\.?\s*O\.?|POST OFFICE) BOX\b/i.test(street))return;
 const address={...source.address,street};
 const token=(a:StreetAddress)=>streetKey(a).replace(/ ROAD$/,' RD');
 const wanted=token(address), counties=new Set<string>();
 const matches:SnapshotLocation[]=[];
 for(const peer of locations.values()){
  if(!peer.address||peer.key===key||peer.address.state!==state||token(peer.address)!==wanted)continue;
  if(peer.status==='review'||peer.state!==state)return;
  for(const county of [peer.sourceCounty,peer.countyFips])if(county)counties.add(county);
  if(!peer.sourceDate||!/^\d{5}$/.test(peer.address.zip))continue;
  if(address.zip&&peer.address.zip!==address.zip)continue;
  // A missing ZIP requires a mapped Census address range. A registry-only
  // comparison requires the entire ZIP and the original physical street.
  if(peer.status==='mapped'&&peer.match?.method==='census-address-range'&&peer.countyFips)matches.push(peer);
  else if(peer.source==='USFA'&&peer.sourceCounty&&peer.status==='no-match'&&address.zip&&street===source.address.street)matches.push(peer);
 }
 if(!matches.length||counties.size!==1)return;
 const [county]=counties;
 if(countyStates.get(county)!==state||!countyNames[county])return;
 const evidence=matches.map(m=>(m.match?'Census address range':'USFA reported county')+' · '+m.key+' ('+m.sourceDate+')').join(' · ');
 return {county,note:'Directory placement only. Same street and city'+(address.zip?' and ZIP':' (ZIP missing)')+' in '+evidence+
  '. No shared identity, service area or coordinates assumed. Confirm the operating site before visiting.'};
}

// Two retained spelling differences reviewed at address grain. Do not turn
// "nearby spelling" into a general join, correct a source value or copy a pin.
const localityReviews = new Map([
  ['NPI:1093821431', {
    state:'CT', zip:'06088', street:'25 SCHOOL ST', city:'EAST WINDOSR',
    peer:'NPI:1114919305', locality:'EAST WINDSOR', county:'09110',
  }],
  ['NPI:1245409358', {
    state:'WV', zip:'25125', street:'13175 CLAY HWY', city:'LIZEMORE',
    peer:'FDID:WV:08104', locality:'LIZEMORES', county:'54015',
  }],
]);

export function reviewedLocalityCounty(
 key:string, state:string, locations:ReadonlyMap<string,SnapshotLocation>,
 countyStates:ReadonlyMap<string,string>, countyNames:Readonly<Record<string,string>>,
){
 const review=localityReviews.get(key);
 if(!review||review.state!==state||countyStates.get(review.county)!==state||!countyNames[review.county])return;
 const source=locations.get(key),peer=locations.get(review.peer);
 if(!source?.address||!peer?.address||source.key!==key||peer.key!==review.peer||
    source.source!=='NPPES'||!source.sourceDate||!peer.sourceDate||source.status!=='no-match'||
    source.match||source.sourceCounty||source.countyFips||
    source.address.city.toUpperCase()!==review.city||peer.address.city.toUpperCase()!==review.locality)return;
 const street=(s:string)=>s.trim().toUpperCase().replace(/ HIGHWAY$/,' HWY').replace(/ STREET$/,' ST');
 const sameSite=(r:SnapshotLocation)=>r.address?.state===state&&r.address.zip===review.zip&&street(r.address.street)===review.street;
 if(!sameSite(source)||!sameSite(peer))return;
 for(const record of locations.values()){
  if(!sameSite(record))continue;
  if(record.state!==state||record.status==='review'||
    [record.sourceCounty,record.countyFips].some(fips=>fips&&fips!==review.county))return;
 }
 let basis:string;
 if(state==='CT'){
  if(peer.source!=='NPPES'||peer.status!=='mapped'||peer.match?.method!=='nad-address-point'||
     peer.countyFips!==review.county||peer.match.point.countyFips!==review.county||
     peer.match.point.authority!=='State of Connecticut')return;
  basis='National Address Database point '+peer.match.point.objectId;
 }else{
  if(peer.source!=='USFA'||peer.status!=='no-match'||peer.match||peer.sourceCounty!==review.county)return;
  basis='USFA reported county';
 }
 return {county:review.county,note:'Directory placement only. Same street and ZIP in '+basis+' · '+peer.key+
  ' ('+peer.sourceDate+'). Recorded localities differ ('+review.city+' / '+review.locality+
  '). Confirm the physical site. No shared identity, service area or coordinates assumed.'};
}
