import test from 'node:test';
import assert from 'node:assert/strict';
import {providerSourceKinds} from '@workspace/api-zod/provider-sources';
import mapping from '../../../../DATA_DISPLAY_MAPPING.json';
import {privateProviderSourceColumns} from './privateProviderSourceDisplay';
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
