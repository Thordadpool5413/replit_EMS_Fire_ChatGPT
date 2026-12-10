import test from 'node:test';
import assert from 'node:assert/strict';
import {providerSourceKinds} from '@workspace/api-zod/provider-sources';
import mapping from '../../../../DATA_DISPLAY_MAPPING.json';
import {privateProviderSourceColumns,privateProviderSourceKindsForSection} from './privateProviderSourceDisplay';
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
 assert.deepEqual(kinds('operations','saved'),['operations']);
 assert.deepEqual(kinds('purchasing','saved'),['purchases','funding']);
 assert.deepEqual(kinds('equipment','saved'),['inventory']);
 for(const section of ['overview','sources','evidence','discovery','__proto__','unknown']){
   assert.deepEqual(kinds(section,'public-linked'),[]);
   assert.deepEqual(kinds(section,'saved'),[]);
 }
});
