import test from 'node:test';
import assert from 'node:assert/strict';
import {stationHistorySource} from './stationHistory';
import type {ResearchCandidate} from './providerResearchCandidates';
import {stationOperatorReview} from './stationOperatorReview';

const account={ref:{state:'NY',source:'registry' as const,id:'usfa:NY:00177'},name:'Lake Fire Department',city:'Lake'};
const route={state:'NY',route:'registry/usfa:NY:00177'};
const record=(id:number,name:string,when:number|null=null):ResearchCandidate=>({
  dataset:'historical-stations',section:'stations',label:'Archive',
  row:{sourceState:'NY',id:'NY/'+id,status:'identity_conflict',stationReviewGap:'operator',candidates:[route],reason:'Check operator',
    stationObservation:{name,street:'12 Oak St',city:'Lake',state:'NY',zip:'11700',reportedFdid:'00177',
      sourceUrl:stationHistorySource+'/'+id,archiveCollectionDate:'2026-11-26',contactDateAsReported:when,
      measurements:{NUMTRKS:2,NUMABUL:1,TOTAL_VEHI:3,FRST_MBRS:20,EMS_MBRS:1,TOTALPERS:21}},
  },
});

test('keeps each held station under its original ID with a specific question and two distinct dates',()=>{
  const one=record(5,'Lake Ambulance',Date.UTC(2008,10,5));
  const two=record(7,'Station 7');
  const details=one.row.stationObservation!;
  details.serviceLevel='ALS';
  details.emsLicense='024';
  const before=structuredClone(one);
  const [a,b,...extra]=stationOperatorReview(account,[one,two,one]);
  assert.equal(extra.length,0);
  assert.deepEqual(one,before);
  assert.deepEqual([a.scope,a.id,a.fdid,a.name,a.contactDate,a.date,a.source.date],
    ['unresolved','NY/5','00177',details.name,'2008-11-05','2026-11-26','2026-11-26']);
  assert.equal(a.source.url,details.sourceUrl);
  assert.equal(a.address,'12 Oak St, Lake, NY, 11700');
  assert.match(a.ask,/transport authority/);
  assert.match(a.ask,/2008-11-05/);
  assert.match(a.archiveService!,/Level ALS/);
  assert.match(a.request,/024/);
  assert.ok(!('measurements' in a));
  assert.match(a.reason,/Lake Fire Department/);
  assert.equal(b.id,'NY/7');
  assert.equal(b.contactDate,undefined);
  assert.match(b.ask,/staffed 12 Oak St/);
  assert.doesNotMatch(b.ask,/2026/);
  assert.match(b.reason,/unreported/);
});

test('only the exact unassigned single candidate and original operator hold qualify',()=>{
  const x=record(23,'Lake');
  const o=x.row.stationObservation!;
  const alternate={...route,route:'registry/usfa:NY:177'};
  const changes:Partial<ResearchCandidate['row']>[]=[
    {sourceState:'CA'},{id:'NY/24'},{id:'CA/23'},{status:'linked'},{status:'ambiguous'},
    {stationReviewGap:'line'},{stationReviewGap:'site'},{stationReviewGap:'locality'},{stationReviewGap:undefined},
    {stationIdentity:{providerKey:'other',scope:'historical-site-identity-only',basis:'test'}},
    {routes:[route]},{candidates:[]},{candidates:[alternate]},{candidates:[route,alternate]},
    {stationObservation:undefined},{stationObservation:{...o,sourceUrl:'https://example.org/23'}},
    {stationObservation:{...o,reportedFdid:'177'}},{stationObservation:{...o,state:'CA'}},
  ];
  assert.equal(stationOperatorReview(account,[x]).length,1);
  assert.deepEqual(stationOperatorReview(account,changes.map(delta=>({...x,row:{...x.row,...delta}}))),[]);
  assert.deepEqual(stationOperatorReview(account,[{...x,dataset:'archive-contacts'}]),[]);
  assert.deepEqual(stationOperatorReview({...account,ref:{...account.ref,id:'usfa:NY:177'}},[x]),[]);
  assert.deepEqual(stationOperatorReview(undefined,[x]),[]);
});

test('operating name, legal parent, funding district and site review remain separate',()=>{
  const items=['Lake','Lake Hose Company','Lake District','Lake Station','Lake EMS']
    .map((name,n)=>record(n+1,name,Number.NaN));
  const results=stationOperatorReview(account,items);
  assert.deepEqual(results.map(r=>r.topic),['Operating name','Company and parent','District and department','Named site','Service name']);
  assert.equal(new Set(results.map(r=>r.request)).size,5);
  assert.ok(results.every(r=>r.scope==='unresolved'&&!r.contactDate));
});
