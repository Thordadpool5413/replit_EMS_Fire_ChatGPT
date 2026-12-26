import test from 'node:test';
import assert from 'node:assert/strict';
import {retainedZipReview,validatePrimaryParentBindings,applyOfficialAddressEvidence,snapshotSourceUrl,parseSnapshotEntry,enrichRegistryRow,snapshotMapRows,listingLocation,type LocationState} from './nationalLocationSnapshot';
import type {SourceDirectoryRecord} from './nationalSourceDirectory';
const e={key:'NPI:1234567893',name:'Example EMS',state:'FL',source:'NPPES',sourceDate:'2026-11-09 monthly release',address:{street:'123 Main Street',city:'Example',state:'FL',zip:'32901'},status:'mapped',match:{latitude:28.1,longitude:-80.6,matchedAddress:'123 MAIN ST, EXAMPLE, FL, 32901',method:'census-address-range'},sourceCounty:'',countyFips:'12009'};
const row:SourceDirectoryRecord=['nppes:1234567893','NPPES','Example EMS','FL','Example','32901','','','unassigned','','','https://npiregistry.cms.hhs.gov/provider-view/1234567893'];
test('snapshot binds coordinates to a matching street, and rejects malformed or unmapped coordinates',()=>{
 const p=parseSnapshotEntry(e,'FL',{'12009':'Brevard County'});assert.equal(p.countyName,'Brevard County');
 assert.throws(()=>parseSnapshotEntry({...e,match:{...e.match,matchedAddress:'456 MAIN ST, EXAMPLE, FL, 32901'}},'FL',{'12009':'Brevard County'}));
 assert.throws(()=>parseSnapshotEntry({...e,status:'no-match'},'FL',{'12009':'Brevard County'}));
 assert.throws(()=>parseSnapshotEntry(e,'GA',{'12009':'Brevard County'}));
});
test('registry display gets the exact NPI address and county, without rewriting source rows',()=>{
 const p=parseSnapshotEntry(e,'FL',{'12009':'Brevard County'});
 const state:LocationState={generatedAt:'2026-11-24T00:00:00Z',entries:new Map([[p.key,p]]),nppesProcessed:true};
 const enriched=enrichRegistryRow(row,state);assert.equal(enriched[10],'123 Main Street');assert.equal(enriched[6],'12009');assert.equal(enriched[8],'census-address-range');assert.equal(row[10],'');
 const wrong=[...row] as SourceDirectoryRecord;wrong[2]='Different name';assert.equal(enrichRegistryRow(wrong,state)[10],'');
 assert.equal(snapshotMapRows(state,{county:'Brevard',city:'all',category:'ems'}).length,1);
 assert.equal(snapshotMapRows(state,{county:'all',city:'all',category:'fire'}).length,0);
 const different=[...row] as SourceDirectoryRecord;different[10]='456 Main Street';assert.equal(enrichRegistryRow(different,state)[10],'456 Main Street');
});

test('every directory listing receives a location outcome; no missing-ID or conflicting record gets a pin',()=>{
 const p=parseSnapshotEntry(e,'FL',{'12009':'Brevard County'});
 const state:LocationState={generatedAt:'2026-11-24T00:00:00Z',entries:new Map([[p.key,p]]),nppesProcessed:true};
 assert.equal(listingLocation(row,state).status,'mapped');
 const noZip=[...row] as SourceDirectoryRecord;noZip[5]='';noZip[10]='123 Main Street';assert.equal(listingLocation(noZip,state).address?.zip,'32901');
 const wrongZip=[...noZip] as SourceDirectoryRecord;wrongZip[5]='32902';assert.equal(listingLocation(wrongZip,state).status,'review');
 const wrongCounty=[...row] as SourceDirectoryRecord;wrongCounty[6]='12011';assert.equal(listingLocation(wrongCounty,state).match,null);
 const historic=[...row] as SourceDirectoryRecord;historic[9]='2025-01-01';assert.equal(listingLocation(historic,state).status,'historical');
 const noId:SourceDirectoryRecord=['usfa:FL:location-0123456789abcdef0123','USFA','Example Fire','FL','Example','32901','','','unassigned','','123 Main Street',''];
 assert.equal(listingLocation(noId,state).status,'missing-identity');assert.equal(listingLocation(noId,state).match,null);assert.ok(listingLocation(noId,state).address);
 assert.equal(listingLocation(row,undefined).status,'source-missing');
});

test('USDOT NAD point retains authority, placement, release and county; conflicting or missing metadata fail closed',()=>{
 const nad={...e,match:{...e.match,method:'nad-address-point',point:{objectId:42,release:'2026-09-30',authority:'Example county GIS',placement:'Structure - Rooftop',countyFips:'12009'}}};
 const p=parseSnapshotEntry(nad,'FL',{'12009':'Brevard County'});assert.equal(p.match?.method,'nad-address-point');
 if(p.match?.method==='nad-address-point')assert.equal(p.match.point.objectId,42);
 assert.throws(()=>parseSnapshotEntry({...nad,match:{...nad.match,point:{...nad.match.point,countyFips:'12011'}}},'FL',{'12009':'Brevard County'}));
 assert.throws(()=>parseSnapshotEntry({...nad,match:{...nad.match,point:{...nad.match.point,placement:'Linear Geocode'}}},'FL',{'12009':'Brevard County'}));
});

test('official source recovery fills only exact missing fire identities, with distinct attribution and no invented pin',()=>{
 const raw=parseSnapshotEntry({key:'FDID:NY:15033',name:'Farnham Volunteer Fire Department',state:'NY',source:'USFA',sourceDate:'2026-11-24',address:null,status:'source-missing',match:null,sourceCounty:'36029',countyFips:''},'NY',{});
 const p=applyOfficialAddressEvidence(raw);
 assert.equal(p.address?.street,'526 Commercial St');assert.equal(p.status,'pending');assert.equal(p.match,null);assert.equal(raw.address,null);
 assert.equal(snapshotSourceUrl(p),'https://www3.erie.gov/fire/fire-departmentsems-agencies');
 assert.equal(applyOfficialAddressEvidence({...raw,name:'Different department'}).address,null);
 assert.equal(applyOfficialAddressEvidence({...raw,sourceCounty:'36031'}).address,null);
 assert.equal(applyOfficialAddressEvidence({...raw,status:'historical'}).address,null);
 assert.equal(applyOfficialAddressEvidence({...raw,address:{street:'100 Other Street',city:'Farnham',state:'NY',zip:'14061'}}).address?.street,'100 Other Street');
 const row:SourceDirectoryRecord=['usfa:NY:15033','USFA','Farnham Volunteer Fire Department','NY','Farnham','14061','36029','Erie','source-county','','',''];
 const state:LocationState={generatedAt:'2026-11-24T00:00:00Z',entries:new Map([[p.key,p]]),nppesProcessed:true};
 assert.equal(enrichRegistryRow(row,state)[10],'');
 assert.equal(listingLocation(row,state).officialAddressEvidence?.authority,'Erie County Fire Safety');
 assert.equal(listingLocation(row,state).address?.street,'526 Commercial St');assert.equal(listingLocation(row,state).match,null);
 assert.equal(snapshotMapRows(state,{county:'all',city:'all',category:'fire'}).length,0);
 const wrong=[...row] as SourceDirectoryRecord;wrong[6]='36031';assert.equal(listingLocation(wrong,state).status,'review');
});

test('Ohio LBRS points preserve official source attribution and refuse out-of-state or mismatched county coordinates',()=>{
 const oh={...e,state:'OH',address:{street:'29 W Third ST',city:'Manchester',state:'OH',zip:'45144'},countyFips:'39001',match:{latitude:38.7,longitude:-83.6,matchedAddress:'29 W THIRD STREET, MANCHESTER, OH, 45144',method:'ohio-lbrs-address-point',point:{objectId:7,sourceDate:'2025-06-24',countyFips:'39001'}}};
 assert.equal(parseSnapshotEntry(oh,'OH',{'39001':'Adams County'}).match?.method,'ohio-lbrs-address-point');
 assert.throws(()=>parseSnapshotEntry({...oh,match:{...oh.match,longitude:-90}},'OH',{'39001':'Adams County'}));
 assert.throws(()=>parseSnapshotEntry({...oh,match:{...oh.match,point:{...oh.match.point,countyFips:'39015'}}},'OH',{'39001':'Adams County'}));
});

test('NY SAM primary address point validates provenance and county; bulk NAD retains dataset release',()=>{
 const ny={...e,state:'NY',address:{street:'30 School RD',city:'Guilderland Center',state:'NY',zip:'12085'},countyFips:'36001',match:{latitude:42.7,longitude:-73.95,matchedAddress:'30 School Road, Guilderland Center, NY, 12085',method:'ny-sam-address-point',point:{objectId:7,nativeId:'1234',sourceDate:'2026-11-20',authority:'County AP',placement:'Rooftop',countyFips:'36001'}}};
 assert.equal(parseSnapshotEntry(ny,'NY',{'36001':'Albany'}).match?.method,'ny-sam-address-point');
 assert.throws(()=>parseSnapshotEntry({...ny,match:{...ny.match,point:{...ny.match.point,placement:'Miscellaneous'}}},'NY',{'36001':'Albany'}));
 assert.throws(()=>parseSnapshotEntry({...ny,match:{...ny.match,latitude:28}},'NY',{'36001':'Albany'}));
 const nad={...e,match:{...e.match,method:'nad-address-point',point:{objectId:42,release:'2026-09-30',authority:'Example county GIS',placement:'Structure - Rooftop',countyFips:'12009',dataset:'bulk-r24'}}};
 const match=parseSnapshotEntry(nad,'FL',{'12009':'Brevard County'}).match;
 assert.equal(match?.method,'nad-address-point');
 if(match?.method==='nad-address-point')assert.equal(match.point.dataset,'bulk-r24');
});

test('regional points require allowlisted source, source geography, placement and observation date',()=>{
 const regional={...e,match:{...e.match,method:'regional-address-point',latitude:27.97,longitude:-82.46,point:{source:'fl-hillsborough',objectId:43,checkedAt:'2026-11-24',recordUpdatedAt:null,placement:'Location',countyFips:'12057'}},countyFips:'12057'};
 assert.equal(parseSnapshotEntry(regional,'FL',{'12057':'Hillsborough'}).match?.method,'regional-address-point');
 for(const point of [{...regional.match.point,source:'unknown'},{...regional.match.point,countyFips:'12103'},{...regional.match.point,recordUpdatedAt:'2026-11-25'},{...regional.match.point,placement:'Unknown'}])assert.throws(()=>parseSnapshotEntry({...regional,match:{...regional.match,point}},'FL',{'12057':'Hillsborough'}));
 assert.throws(()=>parseSnapshotEntry({...regional,match:{...regional.match,latitude:42}},'FL',{'12057':'Hillsborough'}));
});


test('phone-derived primary sites require the exact final usable USFA parent',()=>{
 const parent={...e,key:'FDID:FL:12345',source:'USFA',sourceCounty:'12009'};
 const child={...e,primaryAddressEvidence:{method:'nppes-usfa-primary-site-correlation',donor:{entry:structuredClone(parent)}}};
 assert.doesNotThrow(()=>validatePrimaryParentBindings([child,parent]));
 assert.throws(()=>validatePrimaryParentBindings([child]),/final usable USFA parent/);
 assert.throws(()=>validatePrimaryParentBindings([child,{...parent,status:'review',match:null,countyFips:''}]),/final usable USFA parent/);
 assert.throws(()=>validatePrimaryParentBindings([child,{...parent,sourceCounty:'12011'}]),/final usable USFA parent/);
 assert.throws(()=>validatePrimaryParentBindings([child,{...parent,match:{...parent.match,latitude:parent.match.latitude+0.01}}]),/final usable USFA parent/);
});
test('exact primary parent binding is independent of JSON object-key order',()=>{
 const parent={...e,key:'FDID:FL:12345',source:'USFA',sourceCounty:'12009'};
 const donor=Object.fromEntries(Object.entries(parent).reverse());
 const child={...e,primaryAddressEvidence:{method:'nppes-usfa-primary-site-correlation',donor:{entry:donor}}};
 assert.doesNotThrow(()=>validatePrimaryParentBindings([parent,child]));
});

test('primary map search combines retained identity and address terms without overriding scope or county conflicts',()=>{
 const pin=parseSnapshotEntry(e,'FL',{'12009':'Brevard County'});
 const state:LocationState={entries:new Map([[pin.key,pin]]),generatedAt:'2026-11-26',nppesProcessed:true};
 const all={county:'all',city:'all',category:'all'};
 for(const query of [' EXAMPLE  ems 32901 ','1234567893','Brevard Main','  '])
  assert.equal(snapshotMapRows(state,{...all,query}).length,1,query);
 assert.equal(snapshotMapRows(state,{...all,query:'unrelated'}).length,0);
 assert.equal(snapshotMapRows(state,{...all,query:'Example',category:'fire'}).length,0);
 assert.equal(snapshotMapRows(state,{...all,query:'Example',county:'Orange'}).length,0);
 assert.equal(snapshotMapRows({...state,entries:new Map([[pin.key,{...pin,sourceCounty:'12095'}]])},{...all,query:'Example'}).length,0);
});

test('ZIP discrepancies require one mapped street in the same county and never supply a pin',()=>{
 const mapped=parseSnapshotEntry(e,'FL',{'12009':'Brevard County'});
 const address={...e.address,zip:'32902'};
 const original={...mapped,status:'no-match' as const,match:null,sourceCounty:'12009',address};
 const other={...mapped,key:'FDID:FL:12345',source:'USFA' as const};
 const listing:SourceDirectoryRecord=['nppes:1234567893','NPPES','Example EMS','FL','Example','32902','12009','Brevard','source-county','','123 Main Street','https://npiregistry.cms.hhs.gov/provider-view/1234567893'];
 const lookup=(extra:typeof other[])=>retainedZipReview(listing,{generatedAt:'2026-11-26',nppesProcessed:true,entries:new Map([original,...extra].map(r=>[r.key,r] as const))},{address,status:'no-match',match:null});
 assert.match(lookup([other]),/32902.*32901/);
 assert.equal(lookup([{...other,countyFips:'12001'}]),'');
 assert.equal(lookup([other,{...other,key:'another'}]),'');
 assert.equal(original.match,null);
});

test('street variants produce review text only and incompatible coordinates suppress the comparison',()=>{
 const mapped=parseSnapshotEntry(e,'FL',{'12009':'Brevard County'});
 const original={...mapped,status:'no-match' as const,match:null};
 const other={...mapped,key:'NPI:1234567802',address:{...e.address,street:'123 MAIN ST.'}};
 const lookup=(entries:typeof other[])=>retainedZipReview(row,{generatedAt:'2026-11-26',nppesProcessed:true,entries:new Map([original,...entries].map(r=>[r.key,r] as const))},{address:e.address,status:'no-match',match:null});
 assert.match(lookup([other]),/Address review only/);
 assert.equal(lookup([{...other,address:{...other.address,street:'123 MAIN ST STE A'}}]),'');
 assert.equal(lookup([other,{...other,key:'second',countyFips:'12001'}]),'');
 assert.equal(original.match,null);
});

test('retained department sites require a unique missing identity and cannot create pins',()=>{
 const raw=parseSnapshotEntry({key:'FDID:NY:EXAMPLE',name:'Example Fire',state:'NY',source:'USFA',sourceDate:null,address:null,status:'source-missing',match:null,sourceCounty:'36029',countyFips:''},'NY',{});
 const evidence={key:raw.key,name:raw.name,state:raw.state,countyFips:raw.sourceCounty,
  address:{street:'123 Main St',city:'Example',state:raw.state,zip:'14061'},
  sourceUrl:'https://example.org/source',authority:'Example authority',checkedAt:'2026-11-26',note:'Test'};
 const result=applyOfficialAddressEvidence(raw,[evidence]);
 assert.equal(result.status,'pending');
 assert.equal(result.match,null);
 assert.equal(result.address?.street,evidence.address.street);
 assert.equal(applyOfficialAddressEvidence(raw,[evidence,evidence]),raw);
 assert.equal(applyOfficialAddressEvidence(raw,[{...evidence,countyFips:'36031'}]),raw);
 assert.equal(applyOfficialAddressEvidence(raw,[{...evidence,address:{...evidence.address,street:'PO Box 3'}}]),raw);
 const state:LocationState={generatedAt:'2026-11-26',entries:new Map([[result.key,result]]),nppesProcessed:true};
 const directory:SourceDirectoryRecord=['usfa:NY:EXAMPLE','USFA',raw.name,'NY','Example','14061','36029','Erie','source-county','','',''];
 assert.equal(listingLocation(directory,state).status,'pending');
 for(const [i,value] of [[4,'Different city'],[5,'14062'],[6,'36031']] as const){
  const conflict=[...directory] as SourceDirectoryRecord;
  conflict[i]=value;
  assert.equal(listingLocation(conflict,state).status,'review');
 }
 assert.equal(snapshotMapRows(state,{county:'all',city:'all',category:'all'}).length,0);
});
