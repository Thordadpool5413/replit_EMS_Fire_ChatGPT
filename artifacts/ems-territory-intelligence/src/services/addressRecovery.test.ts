import {test} from 'node:test';
import assert from 'node:assert/strict';
import {addressRecovery,siteLeads,streetTarget} from './addressRecovery';
import type {SnapshotLocation} from './nationalLocationSnapshot';
import {missingPaths} from './fieldPathCoverage';
const address={street:'10 North Main St Suite 3',city:'Example',state:'IL',zip:'60001'};
const row:SnapshotLocation={name:'Agency',key:'FDID:IL:12345',address,state:'IL',status:'no-match',sourceCounty:'17001',source:'USFA',sourceDate:null,match:null,countyFips:''};
test('retain separate occupants and restrict to source geography and usable physical addresses',()=>{
 const groups=addressRecovery('IL','17001',[row,{...row,key:'FDID:IL:12346',address:{...address,street:'10 N Main Street Ste 1'}},
  {...row,sourceCounty:'17003'},{...row,status:'historical'},{...row,address:{...address,street:'PO Box 11'}}],[]);
 assert.equal(groups.length,1);
 assert.equal(groups[0].length,2);
 assert.equal(groups[0][0].provider,undefined);
 assert.throws(()=>addressRecovery('IL','12009',[row],[]));
});
test('NERIS evidence cannot supply a map point or assign a provider',()=>{
 const result=siteLeads('IL',[{state:'IL',name:'Station',id:'ABC',oid:1,address:['10 N Main Street',null,'Example','IL','60001 0000'],
 coordinates:[41,-87],stations:[],exportDate:null,departmentType:null,entityType:null,reportedStationCount:null}]);
 const sites=result.get(streetTarget(address))!;
 assert.equal(sites.length,1);
 assert.ok(!('coordinates' in sites[0])&&!('provider' in sites[0]));
 assert.ok(!result.has(streetTarget({...address,zip:'60002'})));
});
test('missing values exclude paths populated by either source family',()=>{
 const rows=missingPaths([{id:'a',fields:['z','x','y']}],{'a:x':1},{'a:y':2});
 assert.deepEqual(rows.map(r=>r.key),['a:z']);
});
