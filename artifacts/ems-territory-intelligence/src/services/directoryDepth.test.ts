import test from 'node:test';
import assert from 'node:assert/strict';
import type {PublicProviderProfile} from './publicProviderProfile';
import {directoryDepth} from './directoryDepth';
import {nerisObjectUrl} from './nerisStationCatalog';
import {FLORIDA_EMS_ROSTER_URL} from './floridaEmsRoster';
import {MASSACHUSETTS_EMS_SOURCE_URL} from './massachusettsEmsRoster';

const ref={state:'ME',source:'registry' as const,id:'usfa:ME:00401'};
const day='2026-11-17', address='1 Maple St', name='Example Department';
const url='https://apps.usfa.fema.gov/registry/search';
const row:PublicProviderProfile={
 name,kind:'Fire department',state:'Maine',stateCode:'ME',registryKey:'FDID:ME:00401',identifier:'FDID 00401',
 recordedAddress:address,city:'Example',zip:'04001',source:{name:'USFA Fire Department Registry',url,date:day},
 identity:{name,sourceName:'USFA NFDR',identifier:'00401',stateCode:'ME',city:'Example',address,postalCode:'04001-0100',
  sourceUrl:url,sourceDate:day,retrievedAt:day},
};
test('a source-reported HQ role stays separate from operator, named station and response area',()=>{
 const {facts,checks}=directoryDepth(ref,[row]);
 assert.deepEqual(facts.map(f=>f.key),['organization.relationship']);
 assert.match(facts[0].scope,/1 Maple St, Example, ME, 04001-0100/);
 assert.equal(checks.length,1);
 assert.deepEqual(directoryDepth(ref,[row,row]).facts,[]);
 assert.deepEqual(directoryDepth({...ref,state:'NJ'},[row]).facts,[]);
 for(const change of [{registryKey:'FDID:ME:401'},{withholdGeography:true},{city:'Other'},{zip:'01000'},
  {recordedAddress:'2 Maple St'},{identity:{...row.identity!,identifier:'99999'}},{identity:{...row.identity!,sourceDate:'2026-10-01'}}]){
  assert.deepEqual(directoryDepth(ref,[{...row,...change}]).facts,[]);
 }
 for(const address of ['Box 98','98 Post Office Box','1 Maple St, P.O. Box 11','0 Main St','Unknown','']){
  assert.deepEqual(directoryDepth(ref,[{...row,recordedAddress:address,identity:{...row.identity!,address}}]).facts,[]);
 }
});
test('NERIS reports staffing model without a crew size or assignment',()=>{
 const id='FD01000055',url=nerisObjectUrl(0,101),address='1 Main St, Example, ME, 04001';
 const neris={...row,registryKey:'NERIS:'+id,identity:{...row.identity!,sourceName:'NERIS' as const,sourceUrl:url,identifier:id,address},
  source:{...row.source,url},recordedAddress:address,locationLabel:'NERIS reported headquarters',
  registryFields:[{label:'Department type',value:'COMBINATION'}]};
 const r={...ref,id,source:'neris' as const};
 assert.deepEqual(directoryDepth(r,[neris]).facts.map(f=>f.key),['organization.relationship','operations.staffing']);
 assert.deepEqual(directoryDepth(r,[{...neris,withholdGeography:true,registryFields:[{label:'Department type',value:'Unknown'}]}]).facts,[]);
 assert.deepEqual(directoryDepth(r,[{...neris,identity:{...neris.identity,sourceUrl:nerisObjectUrl(1,101)}}]).facts,[]);
});
test('a credential end is never the end of an organization or medical role',()=>{
 for(const [state,id,url] of [['FL','123',FLORIDA_EMS_ROSTER_URL],['MA','AMB-1234',MASSACHUSETTS_EMS_SOURCE_URL]]){
  const license:PublicProviderProfile={...row,stateCode:state,registryKey:'STATE-EMS:'+state+':license:'+id,source:{...row.source,url},
   identity:{...row.identity!,sourceName:'State EMS',stateCode:state,headquartersState:state,identifierKind:'license',identifier:id,
    sourceUrl:url,postalCode:row.zip,licenseExpiresAt:'2027-09-01'}};
  const r={state,id,source:'state-ems' as const};
  const {facts,checks}=directoryDepth(r,[license]);
  assert.deepEqual(facts.map(f=>f.key),state==='FL'?['organization.relationship']:[]);
  assert.match(checks[0].value,/2027-09-01/);
  assert.deepEqual(directoryDepth(r,[{...license,withholdGeography:true}]).facts,[]);
 }
});
test('a case-normalized registry key still requires the exact source route ID',()=>{
 const mixed={...ref,id:'usfa:ME:01d02'};
 const entry={...row,registryKey:'FDID:ME:01D02',identity:{...row.identity!,identifier:'01d02'}};
 assert.equal(directoryDepth(mixed,[entry]).facts.length,1);
 assert.deepEqual(directoryDepth({...mixed,id:'usfa:ME:01D02'},[entry]).facts,[]);
 assert.deepEqual(directoryDepth(mixed,[entry,entry]).facts,[]);
});
