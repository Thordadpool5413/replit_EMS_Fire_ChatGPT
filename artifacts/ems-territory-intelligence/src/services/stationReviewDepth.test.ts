import {researchCandidateSummary} from './providerResearchCandidates';
import assert from 'node:assert/strict';
import test from 'node:test';
import {historicSites,historicStationObservation} from '../../build/stationHistory';
import review from '../data/stationReviewDepth.json';
import {heldSourceReview,reviewCsv,reviewSearch} from './heldSourceReview';
import type {LedgerRecord} from './reconciliationRecord';
import {stationChecks,stationReviewCategories,stationReviewDepth} from './stationReviewDepth';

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

test('the offline profile prompts reproduce the held rows without adding route assignments or measures',async () => {
  const routes = new Set<string>();
  const forms = new Set<string>();
  let catalogs = 0;
  for (const [id,stamp] of Object.entries(review)) {
    const r = await row(id);
    const o = r.stationObservation!;
    const date = new Date(o.contactDateAsReported!).toISOString().slice(0,10);
    const fdid = o.reportedFdid.trim() || stamp.split('|')[1];
    const route = 'usfa:' + o.state + ':' + fdid;
    const before = structuredClone(r);
    const detail = stationReviewDepth(r)!;
    assert.ok(detail);
    const checks = stationChecks({source:'registry',state:o.state,id:route});
    assert.equal(checks.length,1);
    const [check] = checks;
    assert.equal(check.topic,'Station review');
    assert.ok(check.value.startsWith('Unresolved research · ' + id + ' · ' + o.name + ' · '));
    assert.ok(check.value.includes(detail.summary));
    assert.equal(check.question,detail.check);
    assert.ok(check.question.includes(date) && check.value.includes(date));
    assert.equal(check.source.date,o.archiveCollectionDate);
    assert.equal(check.source.url,o.sourceUrl);
    assert.equal(!!detail.lead,!o.reportedFdid.trim());
    assert.ok(!('measurements' in check || 'routes' in check || 'score' in check));
    assert.deepEqual(r,before);
    if (detail.links) catalogs++;
    if (detail.check.includes('both spellings')) forms.add(id);
    routes.add(route);
  }
  assert.equal(routes.size,590);
  assert.equal(catalogs,300);
  assert.deepEqual(forms,new Set(['KY/29440','MN/24051','NY/34803','NY/35569','PA/36675','TN/19543','TN/29339']));
});

test('station comparisons stay scoped to the exact native USFA route and distinct catalog rows',async () => {
  const ref = {source:'registry' as const,state:'AL',id:'usfa:AL:06112'};
  const [check] = stationChecks(ref);
  assert.match(check.value,/lists no FDID/);
  assert.match(check.value,/NERIS FD01121444S000/);
  assert.match(check.value,/physical address is unverified/);
  assert.match(check.value,/station label also matches/);
  assert.equal(heldSourceReview(await row('AL/20377'))?.count,0);
  assert.deepEqual(stationChecks({...ref,state:'GA'}),[]);
  assert.deepEqual(stationChecks({...ref,id:'usfa:AL:6112'}),[]);
  assert.deepEqual(stationChecks({...ref,source:'neris',id:'FD01121444'}),[]);
  assert.deepEqual(stationChecks({...ref,id:'nppes:1234567890'}),[]);
  // Two NERIS rows at the address and an extra unit field, respectively.
  for (const id of ['AL/19366','NC/44195']) assert.equal(stationReviewDepth(await row(id))?.links,undefined);
  const both = await row('NC/45272');
  const detail = stationReviewDepth(both)!;
  assert.equal(detail.links?.length,2);
  assert.match(reviewSearch(both),/USFA station row 790/);
  assert.match(reviewSearch(both),/NERIS FD37047003S000/);
  for (const link of detail.links!) assert.ok(reviewCsv([both]).includes(link));
  assert.match(stationReviewDepth(await row('NY/35569'))!.summary,/punctuation/);
  assert.match(stationReviewDepth(await row('NY/34803'))!.summary,/reverse the words/);
  assert.match(stationReviewDepth(await row('TN/19543'))!.summary,/word spacing/);
});
