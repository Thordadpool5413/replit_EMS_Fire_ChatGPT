import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {HistoricalStationSourceFields} from './HistoricalStationSourceRecords';
import {filterProviderStationSourceRecords,historicalStationDiscoveryFacts,filterStationSourceRecords,stationHistorySource,type StationSourceRecord} from '../services/stationHistory';
const row:StationSourceRecord={id:'FL/123',status:'identity_unresolved',sourceState:'FL',sourceCounty:'12009',sourceCountyBasis:'Census 2020 ZIP area',stationObservation:{name:'Historical site',street:'100 Main St',city:'Example',state:'FL',zip:'32937',reportedFdid:'old-id',contactDateAsReported:0,measurements:{NUMTRKS:0,NUMABUL:2,TOTAL_VEHI:2,FRST_MBRS:null,EMS_MBRS:-1,TOTALPERS:null},sourceUrl:stationHistorySource+'/123',archiveCollectionDate:'2026-11-26'}};
test('source geography selects unresolved original site rows independently of provider identity',()=>{
 assert.deepEqual(filterStationSourceRecords([row],'FL','12009'),[row]);
 assert.deepEqual(filterStationSourceRecords([row],'FL','12011'),[]);
 assert.deepEqual(filterStationSourceRecords([row],'GA'),[]);
 assert.deepEqual(filterStationSourceRecords([row,{id:'missing',status:'linked',sourceState:'FL'}],'all'),[row]);
});
test('actual historical observation renderer distinguishes zero, missing and negative source values',()=>{
 const html=renderToStaticMarkup(<HistoricalStationSourceFields row={row}/>);
 assert.match(html,/data-source-field="NUMTRKS">0</);
 assert.match(html,/data-source-field="NUMABUL">2</);
 assert.match(html,/data-source-field="FRST_MBRS">Not reported</);
 assert.match(html,/negative source value; not a count/);
 assert.match(html,/0 \(raw source value\)/);
 assert.match(html,/identity unresolved/);
 assert.match(html,/Historical site/);
 assert.match(html,/not current fleet or staff totals/);
});

test('identity-only historical evidence renders the verified relationship but not a current operating claim',()=>{
 const linked:StationSourceRecord={...row,status:'linked',stationIdentity:{providerKey:'FDID:FL:1',basis:'native_fdid_and_name',scope:'historical-site-identity-only'}};
 const html=renderToStaticMarkup(<HistoricalStationSourceFields row={linked}/>);
 assert.match(html,/Verified historical site association: FDID:FL:1/);
 assert.match(html,/Identity only; no publishable positive measures or station phone/);
 assert.match(html,/original reported FDID is not reassigned/);
 assert.match(html,/data-testid="historical-site-identity-basis">native_fdid_and_name</);
 assert.match(html,/not current fleet or staff totals/);
});

test('provider station consumer selects only exact verified canonical routes, including identity-only source rows',()=>{
 const route='registry/usfa:FL:1';
 const identity={providerKey:'FDID:FL:1',basis:'native_fdid_and_name',scope:'historical-site-identity-only' as const};
 const linked:StationSourceRecord={...row,status:'linked',stationIdentity:identity,routes:[{state:'FL',route}]};
 const measures:StationSourceRecord={...linked,id:'FL/124',stationIdentity:{...identity,scope:'historical-site-measures'}};
 const held={...linked,id:'FL/125',status:'identity_unresolved'};
 const other={...linked,id:'FL/126',routes:[{state:'FL',route:'registry/usfa:FL:2'}]};
 const ambiguous={...linked,id:'FL/127',routes:[{state:'FL',route},{state:'FL',route:'registry/usfa:FL:2'}]};
 const candidate={...row,id:'FL/128',stationIdentity:identity,candidates:[{state:'FL',route}]};
 const wrongState={...linked,id:'GA/129',routes:[{state:'GA',route}]};
 const sourceOnly={...linked,id:'FL/130',routes:undefined};
 const records=[linked,measures,held,other,ambiguous,candidate,wrongState,sourceOnly];
 assert.deepEqual(filterProviderStationSourceRecords(records,'FL',route),[linked,measures]);
 const facts=historicalStationDiscoveryFacts(records,'FL',route);
 assert.equal(facts.length,2);
 assert.equal(facts[0].source.url,row.stationObservation!.sourceUrl);
 for(const value of ['FL/123','native_fdid_and_name','Identity only','Trucks as reported: 0','Fire personnel as reported: Not reported','EMS personnel as reported: -1 (negative source value; not a count)','not reassigned','Not current fleet'])assert.ok(facts[0].detail.includes(value),value);
 assert.equal(historicalStationDiscoveryFacts(records,'GA',route).length,1);
 assert.equal(historicalStationDiscoveryFacts([{...linked,stationObservation:{...linked.stationObservation!,sourceUrl:'https://example.com/unrelated'}}],'FL',route).length,0);
});

test('archived EMS values keep source wording and stay out of unrelated provider discovery',()=>{
 const source={...row,stationObservation:{...row.stationObservation!,emsFlag:'N',serviceLevel:'BLS, ALS',emsLicense:'0012',specialty:'AID VEHICLE'}};
 const html=renderToStaticMarkup(<HistoricalStationSourceFields row={source}/>);
 assert.match(html,/Historical station listing only. EMS flag · N · Level · BLS, ALS · EMS license · 0012 · Specialty · AID VEHICLE/);
 assert.match(html,/Confirm current service level/);
 assert.deepEqual(historicalStationDiscoveryFacts([source],'FL','registry/usfa:FL:123'),[]);
 assert.doesNotMatch(renderToStaticMarkup(<HistoricalStationSourceFields row={row}/>),/archived-service/);
});
