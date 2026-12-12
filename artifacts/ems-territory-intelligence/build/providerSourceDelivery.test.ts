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
 assert.deepEqual(state.functionalDestinations.summary,{purchasing:[1,2]});assert.deepEqual(state.functionalDestinations.counties['12009'],{purchasing:[1,2]});assert.deepEqual(national.functionalDestinations.national,{purchasing:[1,2]});assert.deepEqual(state.providers['registry/usfa:FL:19182'].functionalDestinations,{purchasing:[1,2]});
 assert.equal(state.summary.profiles,1);assert.equal(state.counties['12009'].profiles,1);assert.equal(national.national.registeredFields,2);assert.equal(state.providers['registry/usfa:FL:19182'].rows[0].fields[1].value,0);
});

test('public receipts retain only exact physician ledger IDs for independent route checks',()=>{
 const group='physician-annual';
 const fields=[{field:'sourceId',path:'sourceId',value:'1234567890/annual/1'},{field:'npi',path:'npi',value:'1234567890'},{field:'dataset',path:'dataset',value:'Example published dataset'},{field:'reportingYear',path:'reportingYear',value:2024},{field:'values.test',path:'values.test',value:17}];
 const projection:Projection={groups:[{id:group,category:'claims',subject:'Physician',storage:'Fixture',rows:[fields]}],counts:{mapped:Object.fromEntries(fields.map(f=>[group+':'+f.field,1])),unmapped:{}}};
 const result=receipt(makeContext(ref,route,[projection]),projection);
 assert.deepEqual(result.physicianSourceIds,{[group]:['1234567890/annual/1']});
 assert.equal(result.groupRows[group],1);
 assert.equal(result.counts.registeredFields,5);
 assert.equal(result.rows,undefined);
 const missing:Projection={groups:[{...projection.groups[0],rows:[fields.slice(1)]}],counts:{mapped:Object.fromEntries(fields.slice(1).map(f=>[group+':'+f.field,1])),unmapped:{}}};
 assert.throws(()=>receipt(makeContext(ref,route,[missing]),missing),/Missing physician source row identity/);
});

test('public award receipts preserve exact typed amounts and separate both delivery groups',()=>{
 const award=[['evidenceType','fema-afg'],['evidenceId','fema-afg:row-1'],['documentId','row-1'],['awardCode','award-1'],['recipient','Example Fire Company'],['amount',0],['fiscalYear',2025],['source.url','https://example.gov/row-1']] as const;
 const fields=award.map(([field,value])=>({field,path:field,value}));
 const ids=['funding','retained-awards'];
 const projection:Projection={groups:ids.map(id=>({id,category:'funding',subject:'Grant',storage:'Fixture',rows:[fields]})),counts:{mapped:Object.fromEntries(ids.flatMap(id=>fields.map(f=>[id+':'+f.field,1]))),unmapped:{}}};
 const actual=receipt(makeContext(ref,route,[projection]),projection);
 for(const group of ids)assert.deepEqual(actual.afgObservations?.[group],[Object.fromEntries(award)]);
 assert.equal(actual.counts.registeredFields,16);
});
