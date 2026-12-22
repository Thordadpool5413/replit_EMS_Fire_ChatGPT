import test from 'node:test';
import assert from 'node:assert/strict';
import {singleProfileCandidates} from './relationshipResolution';
test('held candidates require an exact state and route, one candidate and no verified assignments',()=>{
 const candidate={state:'FL',route:'registry/usfa:FL:00123'};
 const held={status:'identity_conflict' as const,candidates:[candidate]};
 const rows=[held,{...held,candidates:[]},{...held,candidates:[candidate,candidate]},
  {...held,routes:[candidate]},{...held,status:'linked' as const},{...held,status:'excluded' as const},
  {...held,candidates:[{...candidate,state:'GA'}]},{...held,candidates:[{...candidate,route:'registry/usfa:FL:123'}]}];
 assert.deepEqual(singleProfileCandidates(rows,'FL',candidate.route),[held]);
 assert.deepEqual(singleProfileCandidates(rows,'FL','registry/usfa:FL:99999'),[]);
});
