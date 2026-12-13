import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {isNerisGridAddress,validateNerisGridAddressMatch,type NerisGridAddressMatch} from './nerisGridAddressContract';
import type {StreetAddress} from './providerLocationContract';

type RetainedExample={candidate:{address:StreetAddress;match:unknown}};
const examples=JSON.parse(readFileSync(new URL('../../../../scripts/fixtures/neris-retained-grid-examples.json',import.meta.url),'utf8')) as RetainedExample[];

test('retained Wisconsin and Michigan grid matches preserve their complete typed evidence',()=>{
 assert.equal(examples.length,2);
 for(const {candidate} of examples){
  assert.equal(isNerisGridAddress(candidate.address),true);
  const match:NerisGridAddressMatch=validateNerisGridAddressMatch(candidate.match,candidate.address);
  assert.deepEqual(match,candidate.match);
  assert.equal(match.sourceAddressProfile,'wi-mi-directional-grid-house-number');
 }
 const sourceFields:NerisGridAddressMatch['point']['addressComponent']['sourceField'][]=['line1','line2'];
 const rules:NerisGridAddressMatch['point']['addressComponent']['rule'][]=['native-grid-line1','native-grid-line2'];
 assert.deepEqual(sourceFields,['line1','line2']);
 assert.deepEqual(rules,['native-grid-line1','native-grid-line2']);
});

test('grid evidence is rejected when its address or retained source proof changes',()=>{
 const {candidate}=examples[0];
 assert.throws(()=>validateNerisGridAddressMatch(candidate.match,{...candidate.address,street:'E2408 First Ave South'}));
 const changed=structuredClone(candidate.match) as {point:{addressAsReported:unknown[]}};
 changed.point.addressAsReported[0]='E2408 First Ave South';
 assert.throws(()=>validateNerisGridAddressMatch(changed,candidate.address));
});

test('directional grid addresses remain limited to complete Wisconsin and Michigan records',()=>{
 for(const invalid of [
  {...examples[0].candidate.address,state:'MN'},
  {...examples[0].candidate.address,street:'PO Box 12'},
  {...examples[0].candidate.address,street:'E2409'},
  {...examples[0].candidate.address,zip:''},
  {...examples[0].candidate.address,city:' '},
 ])assert.equal(isNerisGridAddress(invalid),false);
});
