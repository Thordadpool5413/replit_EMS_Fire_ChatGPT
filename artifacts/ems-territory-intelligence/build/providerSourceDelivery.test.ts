import test from 'node:test';
import assert from 'node:assert/strict';
import {receipt} from './providerSourceDelivery';
import {makeContext,type Projection} from '../src/services/providerSourceContextCore';
const ref={state:'FL',source:'registry' as const,id:'usfa:FL:19182'};
const p:Projection={groups:[{id:'procurement',category:'procurement',subject:'Authorization',storage:'Fixture',rows:[[{field:'amount',path:'amount',value:397667.78},{field:'quantity',path:'quantity',value:0}]]}],counts:{mapped:{'procurement:amount':1,'procurement:quantity':1},unmapped:{}}};
const route='?profile='+encodeURIComponent(ref.state+'/'+ref.source+'/'+ref.id);
test('receipt covers every registered scalar and rejects changed or duplicate row',()=>{const c=makeContext(ref,route,[p]);assert.equal(receipt(c,p,true).counts.registeredFields,2);const bad=structuredClone(c);bad.observations[0].fields[0].value=99;assert.throws(()=>receipt(bad,p),/Changed/);const duplicate=structuredClone(c);duplicate.observations.push(duplicate.observations[0]);assert.throws(()=>receipt(duplicate,p),/duplicated/);});

test('state and national receipts preserve route counts and avoid double counting geography',async()=>{
 const {SourceDeliveryCatalog}=await import('./providerSourceDelivery');
 const c=new SourceDeliveryCatalog('supplemental'),out=new Map<string,string>();const write=async(n:string,v:string)=>{out.set(n,v);};
 c.start('FL');c.add(ref,['12009','12009'],p);assert.throws(()=>c.add(ref,[],p));await c.finish(write);await c.publish(write);
 const state=JSON.parse(out.get('source-delivery-supplemental-FL.json')!),national=JSON.parse(out.get('source-delivery-supplemental-national.json')!);
 assert.equal(state.summary.profiles,1);assert.equal(state.counties['12009'].profiles,1);assert.equal(national.national.registeredFields,2);assert.equal(state.providers['registry/usfa:FL:19182'].rows[0].fields[1].value,0);
});
