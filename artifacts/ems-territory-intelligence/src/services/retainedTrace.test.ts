import {readFileSync} from 'node:fs';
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
    assert.equal(rosterReview(p.ems)?.counterpart,p.other);
    assert.equal(rosterReview(p.other)?.counterpart,p.ems);
    assert.match(rosterReview(p.other)!.summary,/appointment unverified/);
    assert.equal(rosterReview(p.ems)?.question,rosterReview(p.other)?.question);
    assert.equal(rosterReview(p.ems+'0'),undefined);
  }
  assert.match(rosterReview('OH/state-ems/51-113')!.question,/Two primary/);
  assert.match(rosterReview('OH/state-ems/25-117')!.question,/deputy/);
  assert.match(rosterReview("OH/state-ems/25-117")!.summary,/associate/);
  assert.match(rosterReview("OH/state-ems/25-129")!.summary,/assistant/);
  assert.match(rosterReview('OH/state-ems/49-E004')!.question,/billing NPI/);
  assert.equal(new Set(evidenceRequests.map(x=>x[1])).size,13);
});

test('Ohio comparison links preserve all 21 source roles across 34 separate profiles',()=>{
  const audit=JSON.parse(readFileSync(new URL('../../../../docs/clinical-intelligence/2026-12-02-second-pass-reconciliation-audit.json',import.meta.url),'utf8'));
  type Row={state:string;secondPassStatus:string;canonicalCandidates:string[];role:string};
  const rows:Row[]=audit.rows.filter((r:Row)=>r.state==='OH'&&r.secondPassStatus==='hold_distinct_canonical_profiles');
  assert.equal(rows.length,21);
  assert.equal(new Set(pairs.flatMap(p=>[p.ems,p.other])).size,34);
  for(const p of pairs){
    const key='STATE-EMS:OH:agency-code:'+p.ems.split('/').pop();
    const group=rows.filter(r=>r.canonicalCandidates[0]===key && r.canonicalCandidates[1]===p.identifier);
    assert.equal(group.filter(r=>r.role==='Medical Director').length,p.primary);
    assert.equal(group.length,p.primary+p.deputy);
    for(const r of group){
      if(r.role==='Assistant Medical Director')assert.match(rosterReview(p.other)!.summary,/assistant/);
      if(r.role==='Associate Medical Director')assert.match(rosterReview(p.other)!.summary,/associate/);
    }
  }
});
