import test from 'node:test';
import assert from 'node:assert/strict';
import { retainedNppesOrganizationFields } from './retainedNppesOrganizationFields';

test('native organization name, type, taxonomy slot order and date reach the contact projection without alias or service inference',()=>{
 const original={'Provider Other Organization Name':'Example medical organization','Provider Other Organization Name Type Code':'6','Healthcare Provider Taxonomy Code_1':'3416L0300X','Healthcare Provider Taxonomy Code_3':'341600000X','Last Update Date':'11/01/2025','Provider First Line Business Practice Location Address':'private test input'};
 assert.deepEqual(retainedNppesOrganizationFields(original),{reportedOtherName:'Example medical organization',reportedOtherNameTypeCode:'6',reportedTaxonomyCodes:['3416L0300X','341600000X'],registryLastUpdated:'11/01/2025'});
 assert.deepEqual(retainedNppesOrganizationFields({'Healthcare Provider Taxonomy Code_1':'','Last Update Date':''}),{});
});
