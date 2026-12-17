import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {spawnSync} from 'node:child_process';

test('retained-source coverage audit is valid executable module syntax',()=>{
 const source=readFileSync(new URL('./map-provider-source-coverage.mts',import.meta.url),'utf8');
 const checked=spawnSync(process.execPath,['--input-type=module','--check'],{
  input:stripTypeScriptTypes(source),encoding:'utf8'
 });
 assert.equal(checked.status,0,checked.stderr);
});
