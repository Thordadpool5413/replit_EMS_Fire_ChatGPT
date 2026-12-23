import test from 'node:test';
import assert from 'node:assert/strict';
import {compareClaims} from './compare-saved-claims.mjs';
const entry=(id,identityKeys)=>({id,stateCode:'FL',identityKeys,hasUnresolvedIdentity:false});
test('same counts can hide different owners, unresolved identities and duplicate keys',()=>{
 const a=[entry('a',['one']),entry('b',['two']),entry('c',[])];
 const b=[entry('b',['one']),entry('c',[]),entry('d',['two'])];
 const r=compareClaims(a,b);
 assert.equal(r.sharedKeysDifferentOwner,2);
 assert.equal(r.differentClaims,1);
 assert.equal(r.unresolvedShared,1);
 assert.equal(r.developmentOnly,1);
 assert.equal(r.productionOnly,1);
 assert.equal(compareClaims(a,[...b,entry('e',['one'])]).ambiguousKeys,1);
 assert.throws(()=>compareClaims(a,[...a,a[0]]));
 assert.throws(()=>compareClaims([],b));
 assert.equal(compareClaims([entry('x',['a','b'])],[entry('x',['b','a'])]).sameClaims,1);
});