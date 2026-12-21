import test from 'node:test';
import assert from 'node:assert/strict';
import {nerisStationDiscoveryFacts,type NerisCatalogDepartment} from './nerisStationCatalog';
const department:NerisCatalogDepartment={
 id:'ABC123',name:'Example department',state:'IL',oid:1,address:['100 Main',null,'Example','IL','60001'],
 coordinates:null,exportDate:null,reportedStationCount:1,departmentType:null,entityType:null,
 stations:[{id:'ST123',parentId:'ABC123',oid:2,name:'Station',address:['200 Main',null,'Example','IN','46001'],coordinates:[41,-87],exportDate:0,sharedPoint:true,physicalStreetFormat:true,parentNameConflict:true}]
};
test('Discovery preserves review-only NERIS station values and native identity',()=>{
 const facts=nerisStationDiscoveryFacts(department,'ABC123','IL');
 assert.equal(facts.length,1);
 assert.match(facts[0].detail,/Review-only source record/);
 assert.equal(facts[0].fields.find(f=>f.field==='stationId')?.value,'ST123');
 assert.equal(facts[0].fields.find(f=>f.field==='crossState')?.value,true);
 assert.equal(facts[0].fields.find(f=>f.field==='exportDate')?.value,'1970-01-01T00:00:00.000Z');
 assert.equal(facts[0].fields.find(f=>f.field==='sharedPoint')?.value,true);
 assert.deepEqual(nerisStationDiscoveryFacts(department,'OTHER','IL'),[]);
 assert.deepEqual(nerisStationDiscoveryFacts(department,'ABC123','NY'),[]);
});
