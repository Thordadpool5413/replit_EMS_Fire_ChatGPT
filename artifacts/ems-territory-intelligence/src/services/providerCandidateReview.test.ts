import test from 'node:test';
import assert from 'node:assert/strict';
import {unmatchedResearch,profileReviewRows,singleProfileCandidates} from './relationshipResolution';
test('held candidates require an exact state and route, one candidate and no verified assignments',()=>{
 const candidate={state:'FL',route:'registry/usfa:FL:00123'};
 const held={status:'identity_conflict' as const,candidates:[candidate]};
 const rows=[held,{...held,candidates:[]},{...held,candidates:[candidate,candidate]},
  {...held,routes:[candidate]},{...held,status:'linked' as const},{...held,status:'excluded' as const},
  {...held,candidates:[{...candidate,state:'GA'}]},{...held,candidates:[{...candidate,route:'registry/usfa:FL:123'}]}];
 assert.deepEqual(singleProfileCandidates(rows,'FL',candidate.route),[held]);
 assert.deepEqual(singleProfileCandidates(rows,'FL','registry/usfa:FL:99999'),[]);
});

test('shared candidates remain isolated from assigned and unrelated records',()=>{
 const a={state:'IL',route:'registry/usfa:IL:001'};
 const b={state:'IL',route:'registry/usfa:IL:002'};
 const held={status:'ambiguous' as const,candidates:[a,b]};
 const rows=[held,{...held,routes:[b]},{...held,status:'excluded' as const}];
 assert.deepEqual(profileReviewRows(rows,'IL',b.route),[held]);
 assert.deepEqual(profileReviewRows(rows,'IA',a.route),[]);
});

test('independent research excludes assigned, candidate and out-of-state records',()=>{
 const row={id:'00043',sourceState:'OH',status:'identity_unresolved' as const,label:'City Rescue'};
 const route={state:'OH',route:'registry/usfa:OH:00043'};
 const rows=[row,{...row,sourceState:'IL'},{...row,candidates:[route]},{...row,routes:[route]}];
 assert.deepEqual(unmatchedResearch(rows,'OH','rescue 004'),[row]);
 assert.deepEqual(unmatchedResearch(rows,'OH','monitor',()=>['Monitor model']),[row]);
 assert.deepEqual(unmatchedResearch(rows,'OH','00'),[]);
});
