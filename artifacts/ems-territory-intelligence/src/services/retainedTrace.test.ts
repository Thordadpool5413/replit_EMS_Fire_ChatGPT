import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldMatches,rosterReview,evidenceRequests} from './retainedTrace';
import pairs from './accountResearch/ohioRosterPairs.json';

test('source finder keeps row ordinals and distinct groups without indexing free text',()=>{
  const value={field:'units',path:'units',value:0};
  const group={id:'equipment',category:'fleet',subject:'Assets',storage:'fixture',
    rows:[[{field:'other',path:'other',value:'units'}],[value,value],[value]]};
  const groups=[group,{...group,id:'other'}];
  assert.deepEqual(fieldMatches(groups,'  '),[]);
  assert.deepEqual(fieldMatches(groups,'units').map(h=>h.rows),[[1,2],[1,2]]);
  assert.equal(fieldMatches(groups,'ASSETS equipment:units')[0].group,group);
  assert.equal(fieldMatches(groups,'unknown').length,0);
});
test('paired medical questions stay route-specific and distinguish roles',()=>{
  assert.equal(pairs.length,17);
  for(const p of pairs){
    assert.equal(rosterReview(p.ems)?.question,rosterReview(p.other)?.question);
    assert.equal(rosterReview(p.ems+'0'),undefined);
  }
  assert.match(rosterReview('OH/state-ems/51-113')!.question,/Two primary/);
  assert.match(rosterReview('OH/state-ems/25-117')!.question,/deputy/);
  assert.match(rosterReview('OH/state-ems/49-E004')!.question,/billing NPI/);
  assert.equal(new Set(evidenceRequests.map(x=>x[1])).size,13);
});
