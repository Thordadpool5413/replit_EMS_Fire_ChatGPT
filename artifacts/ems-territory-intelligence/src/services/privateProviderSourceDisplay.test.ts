import test from 'node:test';
import assert from 'node:assert/strict';
import {providerSourceKinds} from '@workspace/api-zod/provider-sources';
import mapping from '../../../../DATA_DISPLAY_MAPPING.json';
import {privateProviderSourceColumns,privateProviderSourceKindsForSection,publicProfileSnapshotKinds,providerSnapshotReadPath,assertProviderSnapshotRead} from './privateProviderSourceDisplay';
test('all authorized provider snapshot kinds match real display columns and maintain private scope',()=>{
 assert.deepEqual(Object.keys(mapping.privateSources).sort(),[...providerSourceKinds].sort());
 for(const kind of providerSourceKinds){
  const contract=mapping.privateSources[kind];
  const fields=contract.responseFields.filter(s=>s.startsWith('snapshot.rows[].')).map(s=>s.slice('snapshot.rows[].'.length)).sort();
  const columns=privateProviderSourceColumns(kind).map(([key])=>key).filter(key=>key!=='rate').sort();
  assert.deepEqual(columns,fields,kind);
  assert.match(contract.access,/Workspace viewer\/editor/);
 }
});

test('authorized public-linked and saved functional routes include operations and funding without introducing anonymous destinations',()=>{
 const kinds=(section:string,surface:'public-linked'|'saved')=>privateProviderSourceKindsForSection(section,surface);
 assert.deepEqual(kinds('operations','public-linked'),['operations']);
 assert.deepEqual(kinds('equipment','public-linked'),['inventory','purchases','funding']);
 assert.deepEqual(kinds('grants','public-linked'),['purchases','funding']);
 assert.deepEqual(kinds('quality','public-linked'),['clinical']);
 assert.deepEqual(kinds('claims','public-linked'),['billing']);
 assert.deepEqual(kinds('operations','saved'),['operations','clinical']);
 assert.deepEqual(kinds('medicare','saved'),['billing']);
 assert.deepEqual(kinds('purchasing','saved'),['purchases','funding']);
 assert.deepEqual(kinds('equipment','saved'),['inventory']);
 for(const section of ['overview','sources','evidence','discovery','__proto__','unknown']){
   assert.deepEqual(kinds(section,'public-linked'),[]);
   assert.deepEqual(kinds(section,'saved'),[]);
 }
});

test('all six private snapshot kinds have one saved functional destination and one Sources overview',()=>{
 const saved=['equipment','purchasing','operations','medicare'].flatMap(section=>privateProviderSourceKindsForSection(section,'saved'));
 assert.deepEqual(saved.sort(),[...providerSourceKinds].sort());
 assert.deepEqual(publicProfileSnapshotKinds('sources').sort(),[...providerSourceKinds].sort());
 for(const section of ['equipment','grants','quality','claims','operations']) assert.deepEqual(publicProfileSnapshotKinds(section),privateProviderSourceKindsForSection(section,'public-linked'));
 for(const section of ['unknown','__proto__','constructor','overview'])assert.deepEqual(publicProfileSnapshotKinds(section),[]);
});

test('latest and historical snapshot requests verify the expected native key before consuming rows',()=>{
 const key='STATE-EMS:OH:agency-code:ABC',base='https://fixture.test';
 const route=new URL(providerSnapshotReadPath('agency / test','clinical',key,2),base);
 assert.equal(route.pathname,'/api/agencies/agency%20%2F%20test/source-snapshots/clinical');
 assert.equal(route.searchParams.get('registryKey'),key);assert.equal(route.searchParams.get('revision'),'2');
 const row={registryKey:key,binding:'a'.repeat(64),canWrite:false,snapshot:{revision:2,source:'Fixture',savedAt:'2026-01-01T00:00:00Z',rows:[{value:0}]}};
 assert.doesNotThrow(()=>assertProviderSnapshotRead(row,key,2));
 assert.doesNotThrow(()=>assertProviderSnapshotRead({...row,snapshot:null},key));
 assert.throws(()=>assertProviderSnapshotRead({...row,registryKey:'FDID:OH:00001'},key),/identity changed/);
 assert.throws(()=>assertProviderSnapshotRead({...row,binding:'invalid'},key),/identity changed/);
 assert.throws(()=>assertProviderSnapshotRead(row,key,1),/revision/);
 assert.throws(()=>assertProviderSnapshotRead({...row,snapshot:null},key,2),/revision/);
 assert.throws(()=>assertProviderSnapshotRead({...row,snapshot:{...row.snapshot,rows:undefined}},key),/revision/);
});
