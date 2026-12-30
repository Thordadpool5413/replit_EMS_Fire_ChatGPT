import {researchCandidateSummary} from './providerResearchCandidates';
import assert from 'node:assert/strict';
import test from 'node:test';
import {historicSites,historicStationObservation} from '../../build/stationHistory';
import review from '../data/stationReviewDepth.json';
import {heldSourceReview,reviewCsv,reviewSearch} from './heldSourceReview';
import type {LedgerRecord} from './reconciliationRecord';
import {stationReviewCategories,stationReviewDepth} from './stationReviewDepth';

// Use the retained source edition rather than duplicating street or phone data.
const original = historicSites();
async function row(id:string):Promise<LedgerRecord> {
  const [state,oid] = id.split('/');
  const s = (await original).get(state)?.find(v => String(v.OBJECTID) === oid);
  assert.ok(s && s.FIPS);
  const fdid = s.FDID.trim();
  const route = 'registry/usfa:' + state + ':' + fdid;
  return {
    sourceState:state, sourceCounty:s.FIPS, sourceCountyReported:s.FIPS, id,
    stationObservation:historicStationObservation(s),
    ...(fdid ? {
      status:'identity_conflict', stationReviewGap:'operator',
      reason:'identity_conflict · Source claims FDID:' + state + ':' + fdid,
      candidates:[{state,route}],
    } : {status:'identity_unresolved', reason:'unmatched'}),
  };
}

test('the retained cross-check only supplies prompts or a separate unconfirmed lead',async () => {
  const r = await row('AL/41758');
  const before = structuredClone(r);
  const task = heldSourceReview(r);
  assert.equal(task?.count,0);
  assert.equal(task?.detail?.category,stationReviewCategories.lead);
  assert.equal(task?.detail?.lead,'AL/registry/usfa:AL:03104');
  assert.match(task!.question,/dated station roster/);
  assert.match(reviewSearch(r),/AL\/registry\/usfa:AL:03104/);
  const csv = reviewCsv([r]).split('\r\n');
  const columns = csv[0].split('","');
  const cells = csv[1].split('","');
  assert.equal(cells[columns.indexOf('Candidates only')],'');
  assert.equal(cells[columns.indexOf('Unconfirmed lead only')],task?.detail?.lead);
  assert.deepEqual(r,before);
});

test('a reported FDID and headquarters match never resolve the operator',async () => {
  const r = await row('AL/19366');
  const before = structuredClone(r);
  const result = stationReviewDepth(r);
  assert.equal(result?.category,stationReviewCategories.conflict);
  assert.match(result!.summary,/name remains unresolved/);
  assert.equal(result?.lead,undefined);
  assert.equal(heldSourceReview(r)?.count,1);
  assert.deepEqual(r,before);
});

test('fail closed on changed sources, scopes, dates, candidates and resolutions',async () => {
  for (const id of ['AL/41758','AL/19366']) {
    const r = await row(id), o = r.stationObservation!;
    const alternate = {state:'AL',route:'registry/usfa:AL:00000'};
    const changes:Partial<LedgerRecord>[] = [
      {status:'linked'}, {status:'excluded'}, {sourceState:'GA'}, {sourceCounty:'01001'},
      {sourceCountyReported:'01001'}, {id:'AL/0'}, {stationReviewGap:'line'},
      {stationIdentity:{scope:'historical-site-identity-only',providerKey:'wrong',basis:'test'}},
      {routes:[alternate]}, {candidates:[alternate]}, {candidates:[alternate,alternate]},
      {stationObservation:undefined}, {stationObservation:{...o,sourceUrl:o.sourceUrl + '1'}},
      {stationObservation:{...o,name:o.name + ' Station 1'}}, {stationObservation:{...o,state:'GA'}},
      {stationObservation:{...o,reportedFdid:'00000'}}, {stationObservation:{...o,street:'Changed'}},
      {stationObservation:{...o,contactDateAsReported:0}}, {stationObservation:{...o,archiveCollectionDate:'2027-01-01'}},
    ];
    for (const change of changes) assert.equal(stationReviewDepth({...r,...change}),undefined);
  }
  for (const id of ['KY/32459','TX/15380']) assert.equal(stationReviewDepth(await row(id)),undefined);
});

test('the compact index stores no source names, addresses, phone numbers or candidate lists',() => {
  const entries = Object.entries(review);
  assert.equal(entries.filter(([,value])=>value.includes('|')).length,97);
  assert.equal(entries.filter(([,value])=>!value.includes('|')).length,493);
  for (const [id,value] of entries) {
    assert.match(id,/^[A-Z]{2}\/\d+$/);
    assert.match(value,/^[a-z0-9]{1,7}(?:\|[-A-Z0-9.]+)?$/);
  }
});

test('headquarters context preserves the account operator question in Discovery and coaching',async()=>{
  const r=await row('AL/19366');
  const review=stationReviewDepth(r)!;
  const candidate={dataset:'historical-stations',row:r,label:'Station history',section:'stations'};
  const reviewQuestion='Which operator staffed this station on the archive date? Request · Dated operator roster';
  const result=researchCandidateSummary({...candidate,reviewQuestion});
  assert.equal(result.question,reviewQuestion);
  assert.ok(result.detail.includes(review.summary));
  assert.ok(result.detail.includes(review.check));
  assert.equal(researchCandidateSummary(candidate).question,review.check);
});
