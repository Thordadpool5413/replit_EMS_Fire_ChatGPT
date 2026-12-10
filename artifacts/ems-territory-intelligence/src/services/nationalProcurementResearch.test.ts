import test from 'node:test';
import assert from 'node:assert/strict';
import {linkedNationalGrantRows} from './nationalProcurementResearch';
import {emptyNationalScope,nationalScopes,nationalRecordUrl,type NationalSample} from './nationalProcurementContract';
import type {SourceContext,SourceObservation} from './providerSourceContextCore';
const date='2026-12-06T12:00:00.000Z',row={id:'abc',number:'A1',recipient:'Example Fire',amount:100,fiscalYear:2026,start:null,end:null,url:nationalRecordUrl('fema','abc')};
const fields=Object.entries({evidenceType:'fema-afg',evidenceId:'fema-afg:abc',documentId:'abc',awardCode:'A1',recipient:'Example Fire'}).map(([field,value])=>({field,path:field,value}));
const observation:SourceObservation={groupId:'funding',category:'funding',subject:'Grant',scope:'provider',kind:'observation',sourceRecordId:'source',associationId:'association',observationId:'obs',revisionId:'revision',identityBasis:'native',source:{label:'FEMA',date:'2026',url:row.url},fields,detail:'Retained record',limitation:'No available balance',question:'Verify balance'};
const context:SourceContext={provider:{ref:{state:'FL',source:'registry',id:'usfa:FL:12345'},key:'FL/registry/usfa:FL:12345',route:'?profile=FL%2Fregistry%2Fusfa%3AFL%3A12345'},groups:[],observations:[observation],preparation:[],unavailable:[],counts:{mapped:{},unmapped:{}}};
const sample:NationalSample={schemaVersion:1,state:'FL',runAt:date,scopes:nationalScopes.map(id=>id==='fema'?{...emptyNationalScope(id),status:'ok',attemptedAt:date,lastSuccess:date,sourceRows:1,records:[row]}:emptyNationalScope(id))};
test('national sample only links already retained exact native provider grant identities',()=>{
 assert.equal(linkedNationalGrantRows(sample,context).length,1);
 assert.deepEqual(linkedNationalGrantRows({...sample,state:'TX'},context),[]);
 assert.deepEqual(linkedNationalGrantRows(sample,{...context,observations:[{...observation,scope:'geography'}]}),[]);
 assert.deepEqual(linkedNationalGrantRows(sample,{...context,observations:[{...observation,fields:fields.filter(f=>f.field!=='documentId')}]}),[]);
 assert.deepEqual(linkedNationalGrantRows(sample,{...context,observations:[observation,observation]}),[]);
});
