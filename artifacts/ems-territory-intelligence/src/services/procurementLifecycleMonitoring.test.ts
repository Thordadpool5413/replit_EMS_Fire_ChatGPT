import assert from 'node:assert/strict';
import test from 'node:test';
import {FEED_SCOPE_IDS,feedSourceUrl,type FeedCandidate,type DiscoveryFeed} from './recurringDiscoveryContract';
import {procurementMonitoringReport,monitoredProviderKey} from './procurementLifecycleMonitoring';
const runAt='2026-12-06T12:00:00.000Z',now=Date.parse(runAt);
const candidate:FeedCandidate={source:'nyc-city-record',nativeId:'20251218027',recordNumber:'05726W0030001',organization:'Fire Department',state:'NY',kind:'municipal-award',title:'AED bundles',amount:122991,fiscalYear:null,publishedDay:'2025-12-26',periodStart:null,periodEnd:null,deadlineLocal:null,vendor:'Wingglee LLC',sourceUrl:feedSourceUrl('nyc-city-record','20251218027')};
const feed=(rows:FeedCandidate[],partial=false):DiscoveryFeed=>({schemaVersion:2,runAt,scopes:FEED_SCOPE_IDS.map(id=>({id,status:id==='nyc-cardiac'&&partial?'partial':'ok',sourceRows:id==='nyc-cardiac'?rows.length:0,withheld:0,hasMore:id==='nyc-cardiac'&&partial,lastSuccess:runAt})),items:rows.map(c=>({candidate:c,scopes:['nyc-cardiac'],firstSeen:runAt,lastSeen:runAt,lastChanged:runAt,event:'baseline'})),evicted:0,conflictingIds:0});
test('matches exact reviewed references, not agency name, amount, vendor or geography',()=>{
 const other={...candidate,nativeId:'20261201001',sourceUrl:feedSourceUrl('nyc-city-record','20261201001')};
 const bad={...other,recordNumber:'other'};
 const report=procurementMonitoringReport(feed([candidate,other,bad,{...candidate,organization:'Different department'}]),now);
 assert.equal(report.matches.length,2);
 assert.deepEqual(report.matches.map(m=>m.relation),['same-native-record','same-reference-review']);
 assert.equal(report.unbound.length,2);assert.ok(report.matches.every(m=>m.sourceState==='recent-sample'));
 assert.equal(monitoredProviderKey({state:'NY',source:'neris',id:'FD36047901'}),'FDID:NY:31000');
 assert.equal(monitoredProviderKey({state:'NY',source:'registry',id:'unrelated'}),undefined);
});
test('partial and stale feed records do not become fresh status; absent rows never close project',()=>{
 assert.equal(procurementMonitoringReport(feed([candidate],true),now).matches[0].sourceState,'partial-or-stale');
 assert.equal(procurementMonitoringReport(feed([candidate]),now+3*86400000).matches[0].sourceState,'partial-or-stale');
 const empty=procurementMonitoringReport(feed([]),now);
 assert.equal(empty.matches.length,0);assert.equal(empty.watch.length,5);assert.ok(empty.watch.every(x=>x.observations===0));
});
