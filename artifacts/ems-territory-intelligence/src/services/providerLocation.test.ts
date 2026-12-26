import test from 'node:test';
import assert from 'node:assert/strict';
import type {Agency} from '../types';
import {recordedProviderLocation,locationDirections,canResearchProviderLocation} from './providerLocation';
import {readFile} from 'node:fs/promises';
import {loadProviderMapState,reportedProviderHeadquarters,mapLocationEvidence,originalMapAgency,displayedProviderLocation,providerAddressText,providerDisplayZip,providerDirections,loadProviderLocationState,
 mappedProviderLocation,locationOverlay,locationStatus,researchProviderLocation} from './providerLocation';
import {parseRegistryStreet} from './providerLocationContract';
import {parseRegistryStreet as parseApiStreet} from '../../../api-server/src/lib/providerLocationContract';
import {agencySearchScore} from '../utils/agencySearch';
import {snapshotMapRows} from './nationalLocationSnapshot';
import {loadFloridaRoster,floridaRegistryIdentity} from './floridaEmsRoster';
import {loadSourceDirectoryManifest} from './nationalSourceDirectory';
import {createSourceNativeAgency} from './sourceNativeAgency';
import {canCreateRegistryAccount} from './registryAccountLink';

const a={id:'registry-FDID-FL-F123',name:'Example Fire Department',stateCode:'FL',city:'Example',zipCode:'32901',address:'',registryIdentity:{sourceName:'USFA NFDR',identifier:'F123',stateCode:'FL',name:'Example Fire Department',city:'Example',postalCode:'32901',address:'123 Main Street',sourceUrl:'https://apps.usfa.fema.gov/registry/search',retrievedAt:'2026-11-17'}} as Agency;
test('registry street address is available even when saved address is blank; directions use full street',()=>{
 const loc=recordedProviderLocation(a,[a]);assert.ok(loc);assert.equal(loc.address.street,'123 Main Street');assert.match(decodeURIComponent(locationDirections(loc)),/123 Main Street, Example, FL 32901/);
});
test('duplicate source identities and flagged addresses are withheld; modeled addresses cannot be promoted',()=>{
 assert.equal(recordedProviderLocation(a,[a,{...a,id:'duplicate'}]),undefined);
 assert.equal(recordedProviderLocation({...a,_factReviews:[{fieldId:'identity.address',action:'flag'}]} as Agency,[a]),undefined);
 const generated={...a,id:'fire-fl-12009',registryIdentity:undefined,address:'123 Main Street'};assert.equal(canResearchProviderLocation(generated,[generated]),false);
});

test('source street can display without a ZIP but no ZIP is invented',()=>{
 const b={...a,registryIdentity:{...a.registryIdentity!,postalCode:undefined}};const loc=recordedProviderLocation(b,[b]);assert.ok(loc);assert.equal(loc.address.zip,'');assert.match(decodeURIComponent(locationDirections(loc)),/123 Main Street, Example, FL/);
});

test('official full-address source link is parsed without repeating its city or state',()=>{
 const b={...a,id:'saved-fire',registryIdentity:undefined,sourceRecordAssociations:[{id:'USFA NFDR:FL:F123',sourceName:'USFA NFDR',sourceRecordId:'FL:F123',sourceUrl:'https://apps.usfa.fema.gov/registry/search',decision:'confirmed',sourceFields:{fdid:'F123',agencyName:a.name,stateCode:'FL',city:'Example',headquartersAddress:'123 Main Street, Suite 2, Example, FL, 32901'}}]} as Agency;
 const loc=recordedProviderLocation(b,[b]);assert.ok(loc);assert.equal(loc.address.street,'123 Main Street, Suite 2');assert.equal(loc.address.zip,'32901');
 const wrong={...b,sourceRecordAssociations:[{...b.sourceRecordAssociations![0],sourceRecordId:'FL:OTHER'}]} as Agency;assert.equal(recordedProviderLocation(wrong,[wrong]),undefined);
});
test('a complete matching source address is preferred over a duplicate link that omitted ZIP',()=>{
 const b={...a,sourceRecordAssociations:[{id:'USFA NFDR:FL:F123',sourceName:'USFA NFDR',sourceRecordId:'FL:F123',sourceUrl:'https://apps.usfa.fema.gov/registry/search',decision:'confirmed',sourceFields:{fdid:'F123',agencyName:a.name,stateCode:'FL',city:'Example',headquartersAddress:'123 Main Street'}}]} as Agency;
 assert.equal(recordedProviderLocation(b,[b])?.address.zip,'32901');
 const conflict={...b,sourceRecordAssociations:[{...b.sourceRecordAssociations![0],sourceFields:{...b.sourceRecordAssociations![0].sourceFields,postalCode:'32902'}}]} as Agency;
 assert.equal(recordedProviderLocation(conflict,[conflict]),undefined);
});

test('NERIS postal recovery keeps leading zeros and ZIP+4 while using only ZIP5 for matching',()=>{
 const address='12 Fictional St, Example Falls, CT, 06000 0123';
 const agency=createSourceNativeAgency({sourceName:'NERIS',identifier:'FD09999999',name:'Example Falls Fire Department',
  stateCode:'CT',city:'Example Falls',address,sourceUrl:'https://www.usfa.fema.gov/neris/public/',retrievedAt:'2026-11-26'},[]);
 const before=structuredClone(agency);
 const loc=displayedProviderLocation(agency,[agency]);assert.ok(loc);
 assert.equal(providerAddressText(loc),'12 Fictional St, Example Falls, CT 06000-0123');
 assert.equal(loc.address.zip,'06000');
 assert.equal(providerDisplayZip(agency),'06000');
 assert.ok(agencySearchScore(agency,'06000')>0);
 assert.equal(mappedProviderLocation(agency,[agency]),undefined);
 assert.deepEqual(agency,before);
 for(const parse of [parseRegistryStreet,parseApiStreet]){
  for(const postal of ['06000 0123','06000-0123','060000123','06000']){
   assert.equal(parse(address,'Example Falls','CT',postal)?.zip,'06000');
  }
  assert.equal(parse(address,'Example Falls','NY',undefined),undefined);
  assert.equal(parse(address,'Different city','CT',undefined),undefined);
  assert.equal(parse(address,'Example Falls','CT','06404'),undefined);
  assert.equal(parse(address,'Example Falls','CT','06000-1150'),undefined);
 }
 const edited={...agency,address:'10 Other Street'};
 assert.equal(displayedProviderLocation(edited,[edited]),undefined);
 assert.equal(providerDisplayZip(edited),'');
 const flagged={...agency,_factReviews:[{fieldId:'identity.address',action:'correct'}]} as Agency;
 assert.equal(providerDisplayZip(flagged),'');
 const manual={...agency,address:'10 Other Street',zipCode:'06405',factEvidence:{providerAddress:{reviewed:true,sourceKind:'manual',sourceName:'Official correction',sourceRecordId:'1',sourceUrl:'https://example.org',geographicLevel:'agency'}}} as Agency;
 assert.equal(displayedProviderLocation(manual,[manual])?.address.street,'10 Other Street');
 assert.equal(providerDisplayZip(manual),'06405');
});

test('retained official evidence fills just matching blanks and conflicting Florida counties withhold all pins and routing',async t=>{
 const originalFetch=globalThis.fetch;const requests:string[]=[];
 t.after(()=>{globalThis.fetch=originalFetch;});
 globalThis.fetch=async input=>{
  const path=String(input);requests.push(path);
  assert.match(path,/^\/registry\/[A-Za-z0-9/-]+\.json$/);
  return new Response(await readFile(new URL('../../public'+path,import.meta.url)));
 };
 // Select cases from the public registry without embedding saved accounts.
 for(const stateCode of ['NC','NY','WY']){
  const local=await loadProviderLocationState(stateCode);assert.ok(local);
  const entry=[...local.entries.values()].find(e=>e.officialAddressEvidence&&e.address&&e.source==='USFA');assert.ok(entry);
  const {name,key,address,officialAddressEvidence}=entry;assert.ok(address&&officialAddressEvidence);
  const {zip:postalCode,street,city}=address,identifier=key.split(':').at(-1)!,countyFips=officialAddressEvidence.countyFips;
  const agency=createSourceNativeAgency({...a.registryIdentity!,name,stateCode,identifier,city,postalCode,countyFips,address:''},[]);
  assert.ok(await loadProviderLocationState(stateCode));
  const loc=displayedProviderLocation(agency,[agency]);
  assert.equal(loc?.kind,'official department location');
  assert.equal(loc.address.street,street);
  assert.equal(mappedProviderLocation(agency,[agency]),undefined);
  assert.equal(agency.address,'');
  const edited={...agency,zipCode:'99999'};
  assert.equal(displayedProviderLocation(edited,[edited]),undefined);
  const duplicate={...agency,id:'duplicate'};
  assert.equal(displayedProviderLocation(agency,[agency,duplicate]),undefined);
 }
 const roster=await loadFloridaRoster(),manifest=await loadSourceDirectoryManifest();
 const counties=new Map(Object.entries(manifest.countyNames));
 const state=await loadProviderLocationState('FL');assert.ok(state);
 const {floridaPinDelivery}=await import('./floridaEmsRoster');
 const candidates=roster.records.flatMap(row=>{
  const identity=floridaRegistryIdentity(roster,row,counties);
  const point=state.entries.get('STATE-EMS:FL:license:'+row.identifier);
  if(!identity||!canCreateRegistryAccount(identity)||!point?.match)return [];
  const kind=floridaPinDelivery(row,identity.countyFips,point)?.kind;
  return [{kind,agency:createSourceNativeAgency(identity,[])}];
 });
 const held=candidates.filter(c=>c.kind==='review').map(c=>c.agency);
 const mapped=candidates.filter(c=>c.kind==='mapped').slice(0,2).map(c=>c.agency);
 assert.ok(held.length&&mapped.length);
 const agencies=[...held,...mapped];
 const rowsOnMap=snapshotMapRows(state,{county:'all',category:'all',city:'all'});
 for(const agency of held){
  assert.ok(displayedProviderLocation(agency,agencies));
  assert.match(locationStatus(agency,agencies),/County disagreement/);
  assert.equal(providerDirections(agency,agencies),undefined);
  assert.equal(mappedProviderLocation(agency,agencies),undefined);
  assert.equal(locationOverlay(agency,agencies),agency);
  assert.ok(!rowsOnMap.some(r=>r.key==='STATE-EMS:FL:license:'+agency.registryIdentity!.identifier));
  await researchProviderLocation(agency,agencies,new AbortController().signal,true);
  assert.equal(mappedProviderLocation(agency,agencies),undefined);
 }
 assert.ok(requests.every(path=>path.startsWith('/registry/')));
 for(const agency of mapped){
  assert.ok(providerDirections(agency,agencies));
  assert.equal(mappedProviderLocation(agency,agencies)?.method,'census-address-range');
  assert.ok(rowsOnMap.some(r=>r.key==='STATE-EMS:FL:license:'+agency.registryIdentity!.identifier));
 }
});

test('a retained department point requires the exact native record and stays out of street matches and saved data',async t=>{
 const originalFetch=globalThis.fetch;
 t.after(()=>{globalThis.fetch=originalFetch;});
 const counties:Record<string,string>={};
 globalThis.fetch=async input=>{
  const path=String(input);
  if(path==='/data/neris-headquarters-counties.json')return Response.json({source:'NERIS',byDepartment:counties});
  assert.match(path,/^\/registry\/[A-Za-z0-9/-]+\.json$/);
  return new Response(await readFile(new URL('../../public'+path,import.meta.url)));
 };
 const {nerisObjectUrl,loadNerisStateCatalog,nerisAddressText}=await import('./nerisStationCatalog');
 const catalog=await loadNerisStateCatalog('CT');
 const row=catalog.departments.find(d=>d.coordinates&&d.address[2]&&d.exportDate);assert.ok(row?.coordinates&&row.address[2]&&row.exportDate);
 const sourceDate=new Date(row.exportDate).toISOString().slice(0,10);
 // The synthetic county lookup only tests binding. Coordinates and source
 // attributes are read from the checked-in department catalog.
 counties[row.id]='09140';
 const agency=createSourceNativeAgency({sourceName:'NERIS',identifier:row.id,name:row.name,
  stateCode:'CT',city:row.address[2],countyFips:counties[row.id],countyName:'Example County',
  address:nerisAddressText(row.address),sourceUrl:nerisObjectUrl(0,row.oid),sourceDate,retrievedAt:catalog.retrievedAt},[]);
 const before=structuredClone(agency);
 await loadProviderMapState('CT');
 const directory=[agency],overlay=locationOverlay(agency,directory);
 assert.equal(originalMapAgency(overlay),agency);
 assert.equal(mapLocationEvidence(overlay)?.headquarters,true);
 assert.equal(mapLocationEvidence(overlay)?.sourceUrl,nerisObjectUrl(0,row.oid));
 assert.match(locationStatus(agency,directory),/NERIS reported headquarters/);
 assert.equal(overlay.latitude,row.coordinates[0]);
 assert.equal(overlay.longitude,row.coordinates[1]);
 assert.equal(overlay.googleMapsUri,undefined);
 assert.equal(mappedProviderLocation(agency,directory),undefined);
 assert.deepEqual(agency,before);
 assert.equal(reportedProviderHeadquarters(agency,[agency,{...agency,id:'duplicate'}]),undefined);
 for(const row of [
  {...agency,countyFips:'09001'},
  {...agency,registryIdentity:{...agency.registryIdentity!,sourceUrl:nerisObjectUrl(1,0)}},
  {...agency,registryIdentity:{...agency.registryIdentity!,sourceDate:'1900-01-01'}},
  {...agency,address:'A different street'},
  {...agency,_factReviews:[{fieldId:'identity.address',action:'flag'}]} as Agency
 ]){
  assert.equal(reportedProviderHeadquarters(row,[row]),undefined);
  assert.equal(locationOverlay(row,[row]),row);
 }
});

test('a postal value repeated in the NERIS street field is not a street or a destination',()=>{
 const agency=createSourceNativeAgency({sourceName:'NERIS',identifier:'FD02999999',name:'Exampleville Volunteer Fire Department',
  stateCode:'AK',city:'Exampleville',address:'99000, Exampleville, AK, 99000',sourceUrl:'https://www.usfa.fema.gov/neris/public/',retrievedAt:'2026-11-26'},[]);
 const location=displayedProviderLocation(agency,[agency]);assert.ok(location);
 assert.equal(providerAddressText(location),'Exampleville, AK 99000');
 assert.equal(location.address.street,'');
 assert.equal(providerDirections(agency,[agency]),undefined);
 assert.equal(agency.address,'99000, Exampleville, AK, 99000');
});
