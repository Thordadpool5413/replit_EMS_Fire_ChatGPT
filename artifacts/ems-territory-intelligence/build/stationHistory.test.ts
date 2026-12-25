import test from 'node:test';
import assert from 'node:assert/strict';
import {OperatorIndex,publicLine,historicSites,matchHistoricStations,corroboratedHistoricalStationCounty,reportedStationCounty,type HistoricStationDisposition,type HistoricStationSite} from './stationHistory';
import {readFileSync} from 'node:fs';
import type {NerisCatalogDepartment} from '../src/services/nerisStationCatalog';

const row=(overrides:Partial<HistoricStationSite>={}):HistoricStationSite=>({
 OBJECTID:1,NAME:'Former Township Fire Department Station 2',TELEPHONE:'3215551212',
 PHONELOC:'YES',ADDRESS:'10 Main Street',CITY:'Town',STATE:'FL',ZIP:'32901',FDID:'12345',
 CONTDATE:null,NUMTRKS:1,NUMABUL:0,TOTAL_VEHI:1,FRST_MBRS:0,EMS_MBRS:0,TOTALPERS:0,...overrides
});
const canonical='FDID:FL:12345';
const names=new Map([[canonical,'Current Township Fire Department'],['FDID:FL:54321','Other Fire Department']]);
const aliases=new Map([[canonical,['Former Township Fire Department']]]);
test('restore historical station from exact FDID and confirmed operating alias',()=>{
 const dispositions:HistoricStationDisposition[]=[];
 const result=matchHistoricStations('FL',[row()],[],names,dispositions,aliases);
 assert.equal(result[canonical].length,1);
 assert.equal(result[canonical][0].identityBasis,'native_fdid_and_confirmed_alias');
 assert.equal(dispositions[0].status,'linked');
 assert.equal(dispositions[0].providerKey,canonical);
 assert.deepEqual(dispositions[0].candidateKeys,[canonical]);
});
test('keep unknown FDIDs, near names and generic suffixes unresolved',()=>{
 const dispositions:HistoricStationDisposition[]=[];
 const result=matchHistoricStations('FL',[row({FDID:'99999'}),row({OBJECTID:2,NAME:'Former Township Fire Department Association'}),row({OBJECTID:3,FDID:'54321'})],[],names,dispositions,aliases);
 assert.deepEqual(result,{});
 assert.deepEqual(dispositions.map(r=>r.status),['unmatched','identity_conflict','identity_conflict']);
 assert.equal(dispositions[0].claimedKey,'FDID:FL:99999');
});
test('conflicting native station addresses are not rescued by name aliases',()=>{
 const parent:NerisCatalogDepartment={id:'FD99999999',name:'Another Fire Department',state:'FL',oid:1,address:['10 Main Street',null,'Town','FL','32901'],coordinates:null,exportDate:null,reportedStationCount:1,departmentType:null,entityType:null,stations:[{id:'ST99999999',parentId:'FD99999999',oid:2,name:'Station 2',address:['10 Main Street',null,'Town','FL','32901'],coordinates:null,exportDate:null,sharedPoint:false,physicalStreetFormat:true,parentNameConflict:false}]};
 const dispositions:HistoricStationDisposition[]=[];
 const result=matchHistoricStations('FL',[row()],[parent],new Map([...names,['NERIS:FD99999999','Another Fire Department']]),dispositions,aliases);
 assert.deepEqual(result,{});
 assert.equal(dispositions[0].status,'identity_conflict');
 assert.deepEqual(dispositions[0].candidateKeys,[canonical,'NERIS:FD99999999']);
});
test('preserve original reporting scope and distinguish rows without historical measures',()=>{
 const dispositions:HistoricStationDisposition[]=[];
 const result=matchHistoricStations('FL',[row({TELEPHONE:'',PHONELOC:'NO',NUMTRKS:0,TOTAL_VEHI:0})],[],names,dispositions,aliases);
 assert.deepEqual(result,{});
 assert.equal(dispositions[0].status,'no_historical_measure');
 assert.equal(dispositions[0].providerKey,canonical);
 assert.equal(dispositions[0].sourceAddress,'10 Main Street, Town, FL, 32901');
});

test('recover exact named site with unresolved historic ID, never rewrite an established conflicting FDID',()=>{
 const name='Former Township Fire Department Station 2';
 const parent:NerisCatalogDepartment={id:'FD99999999',name:'Former Township Fire Department',state:'FL',oid:1,address:['10 Main Street',null,'Town','FL','32901'],coordinates:null,exportDate:null,reportedStationCount:1,departmentType:null,entityType:null,stations:[{id:'ST99999999',parentId:'FD99999999',oid:2,name,address:['10 Main Street',null,'Town','FL','32901'],coordinates:null,exportDate:null,sharedPoint:false,physicalStreetFormat:true,parentNameConflict:false}]};
 const agencyNames=new Map([...names,['NERIS:FD99999999',parent.name]]);
 const dispositions:HistoricStationDisposition[]=[];
 const result=matchHistoricStations('FL',[row({FDID:'99999'}),row({OBJECTID:2,FDID:'54321'}),row({OBJECTID:3,FDID:'99999',NAME:'Station 2'})],[parent],agencyNames,dispositions,aliases);
 assert.equal(result['NERIS:FD99999999'].length,1);
 assert.equal(result['NERIS:FD99999999'][0].stationId,'ST99999999');
 assert.equal(dispositions[0].basis,'native_station_name_address_parent_retired_key');
 assert.equal(dispositions[0].claimedKey,'FDID:FL:99999');
 assert.deepEqual(dispositions.map(r=>r.status),['linked','identity_conflict','identity_conflict']);
});

test('recover exact named station at a shared single-parent address but never competing parents or duplicate names',()=>{
 const name='Former Township Fire Department Station 2';
 const parent:NerisCatalogDepartment={id:'FD99999999',name:'Former Township Fire Department',state:'FL',oid:1,address:['10 Main Street',null,'Town','FL','32901'],coordinates:null,exportDate:null,reportedStationCount:2,departmentType:null,entityType:null,stations:[
 {id:'ST99999999',parentId:'FD99999999',oid:2,name,address:['10 Main Street',null,'Town','FL','32901'],coordinates:null,exportDate:null,sharedPoint:true,physicalStreetFormat:true,parentNameConflict:false},
 {id:'ST99999998',parentId:'FD99999999',oid:3,name:'Former Township Fire Department Station 1',address:['10 Main Street',null,'Town','FL','32901'],coordinates:null,exportDate:null,sharedPoint:true,physicalStreetFormat:true,parentNameConflict:false}]};
 const agencies=new Map([...names,['NERIS:FD99999999',parent.name]]);
 const dispositions:HistoricStationDisposition[]=[];
 const result=matchHistoricStations('FL',[row({FDID:'99999'}),row({OBJECTID:2,FDID:'54321'}),row({OBJECTID:3,FDID:'99999',NAME:'Station 2'}),row({OBJECTID:4,FDID:'99999',STATE:'GA'})],[parent],agencies,dispositions);
 assert.equal(result['NERIS:FD99999999'].length,1);
 assert.equal(result['NERIS:FD99999999'][0].stationId,'ST99999999');
 assert.equal(dispositions[0].basis,'native_shared_address_unique_station_name');
 assert.deepEqual(dispositions.map(d=>d.status),['linked','identity_conflict','identity_conflict','identity_conflict']);
 const conflict={...parent,id:'FD99999998',name:'Other department',stations:[{...parent.stations[0],parentId:'FD99999998',id:'ST99999997'}]};
 assert.deepEqual(matchHistoricStations('FL',[row({FDID:'99999'})],[parent,conflict],new Map([...agencies,['NERIS:FD99999998','Other department']])),{});
 const duplicate={...parent,stations:parent.stations.map(s=>({...s,name}))};
 assert.deepEqual(matchHistoricStations('FL',[row({FDID:'99999'})],[duplicate],agencies),{});
});

test('recover exact named parent and station ordinal at an exact physical address without reassigning historic FDID',()=>{
 const parent:NerisCatalogDepartment={id:'FD99999999',name:'Former Township Fire Department',state:'FL',oid:1,address:['10 Main Street',null,'Town','FL','32901'],coordinates:null,exportDate:null,reportedStationCount:1,departmentType:null,entityType:null,stations:[{id:'ST99999999',parentId:'FD99999999',oid:2,name:'Station No. 2',address:['10 Main Street',null,'Town','FL','32901'],coordinates:null,exportDate:null,sharedPoint:false,physicalStreetFormat:true,parentNameConflict:false}]};
 const agencies=new Map([...names,['NERIS:FD99999999',parent.name]]);
 const dispositions:HistoricStationDisposition[]=[];
 const result=matchHistoricStations('FL',[
  row({FDID:'99999'}),row({OBJECTID:2,FDID:'54321'}),
  row({OBJECTID:3,FDID:'99999',NAME:'Former Township Fire Department Station 3'}),
  row({OBJECTID:4,FDID:'99999',NAME:'Station 2'}),
  row({OBJECTID:5,FDID:'99999',NAME:'Former Township Fire Department Station 02'}),
  row({OBJECTID:6,FDID:'99999',STATE:'GA'}),
  row({OBJECTID:7,FDID:'99999',ADDRESS:'11 Main Street'})
 ],[parent],agencies,dispositions);
 assert.equal(result['NERIS:FD99999999'].length,1);
 assert.equal(dispositions[0].basis,'native_station_label_address_parent_unresolved_fdid');
 assert.equal(dispositions[0].claimedKey,'FDID:FL:99999');
 assert.equal(dispositions[0].stationId,'ST99999999');
 assert.ok(dispositions.slice(1).every(d=>d.status!=='linked'));
 const other={...parent,id:'FD99999998',name:'Other Fire Department',stations:[{...parent.stations[0],id:'ST99999998',parentId:'FD99999998'}]};
 assert.deepEqual(matchHistoricStations('FL',[row({FDID:'99999'})],[parent,other],new Map([...agencies,['NERIS:FD99999998',other.name]])),{});
 const generic={...parent,name:'Township Fire Department'};
 assert.deepEqual(matchHistoricStations('FL',[row({FDID:'99999',NAME:'Township Fire Department Station 2'})],[generic],agencies),{});
});

test('recover exact retained Chugiak historical sites across a documented operating-form variation',async()=>{
 const raw=(await historicSites()).get('AK')!;
 const sourceIds=[264,273,275];
 const sites=sourceIds.map(id=>{const found=raw.find(r=>r.OBJECTID===id);assert.ok(found);return found;});
 const parents=JSON.parse(readFileSync(new URL('../public/registry/neris-stations/AK.json',import.meta.url),'utf8')) as NerisCatalogDepartment[];
 const parent=parents.find(p=>p.id==='FD02020705');assert.ok(parent);
 const key='FDID:AK:23150',agencies=new Map([[key,parent.name]]);
 const dispositions:HistoricStationDisposition[]=[];
 matchHistoricStations('AK',sites,parents,agencies,dispositions);
 assert.equal(dispositions.length,3);
 assert.deepEqual(dispositions.map(d=>d.stationId),['FD02020705S008','FD02020705S005','FD02020705S007']);
 assert.ok(dispositions.every(d=>d.providerKey===key&&d.basis==='native_station_operator_form_ordinal_address'&&['linked','no_historical_measure'].includes(d.status)));
 assert.deepEqual(dispositions.map(d=>d.claimedKey),[key,undefined,undefined]);
 const held:HistoricStationDisposition[]=[];
 matchHistoricStations('AK',[
  {...sites[0],FDID:'99999'},
  {...sites[0],NAME:'Unrelated Fire Department Station 31'},
  {...sites[0],NAME:'Chugiak Volunteer Fire Department Station 39'},
  {...sites[0],ADDRESS:'999 Different Road'},
  {...sites[0],STATE:'WA'},
 ],parents,agencies,held);
 assert.ok(held.every(d=>d.status==='identity_conflict'||d.status==='unmatched'));
 const competing={...parent,id:'FD99999998',stations:parent.stations.filter(s=>s.id==='FD02020705S008').map(s=>({...s,parentId:'FD99999998',id:'ST99999998'}))};
 const ambiguous:HistoricStationDisposition[]=[];
 matchHistoricStations('AK',[sites[0]],[...parents,competing],new Map([...agencies,['NERIS:FD99999998','Competing Fire Company']]),ambiguous);
 assert.equal(ambiguous[0].status,'identity_conflict');
});

test('recover only corroborated original historical county scope, never override locality or identity evidence',()=>{
 const original=row({FIPS:'12009',GEOPREC:'ONENTITY'});
 const point={latitude:28.1,longitude:-80.6},counties=new Map([['12009','FL'],['13001','GA']]),names={'12009':'Brevard County','13001':'Appling County'};
 const exact=()=> '12009';
 const lookup=(r:HistoricStationSite=original,p=point,zip:Record<string,string>={},local:Record<string,string>={},at=exact,state='FL')=>corroboratedHistoricalStationCounty(r,p,state,zip,local,counties,names,at);
 assert.deepEqual(lookup(),{county:'12009',countyBasis:'HIFLD historical reported county FIPS and on-entity point agree with bundled county boundary'});
 assert.match(lookup({...original,GEOPREC:'BLOCKFACE'})!.countyBasis,/blockface/);
 for(const r of [{...original,FIPS:'13001'},{...original,FIPS:'1209'},{...original,GEOPREC:'ZIP'},{...original,STATE:'GA'},{...original,ADDRESS:'PO Box 123'},{...original,ZIP:'3290'},{...original,CITY:''}])assert.equal(lookup(r),undefined);
 assert.equal(lookup(original,point,{'32901':'13001'}),undefined);
 assert.equal(lookup(original,point,{}, {'FL:town:32901':'12009'}),undefined);
 assert.equal(lookup(original,point,{},{},()=> '12011'),undefined);
 assert.equal(lookup(original,point,{},{},()=> ''),undefined);
 assert.equal(lookup(original,{latitude:Infinity,longitude:0}),undefined);
 assert.equal(lookup(original,{latitude:0,longitude:0}),undefined);
 assert.equal(reportedStationCounty({...original,FIPS:'UNKNOWN'}),'UNKNOWN');
 assert.equal(reportedStationCounty({...original,FIPS:null}),undefined);
});
test('native historical archive exposes WGS84 reported points and FIPS without altering source row count',async()=>{
 const points=new Map<string,{latitude:number;longitude:number}>();
 const archive=await historicSites(points);
 assert.equal([...archive.values()].reduce((n,rows)=>n+rows.length,0),53087);
 assert.ok(points.size>0&&points.size<=53087);
 const ak=archive.get('AK')!.find(r=>r.OBJECTID===5366)!;
 assert.equal(reportedStationCounty(ak),'02110');
 assert.equal(ak.GEOPREC,'ONENTITY');
 assert.deepEqual(points.get('AK/5366'),{latitude:58.301127937766125,longitude:-134.42170887093334});
});

test('exact native FDID, distinctive normalized operator and unique USFA HQ address recover historical association only',()=>{
 const native=new Map([[canonical,{name:'Alpine Volunteer Fire Department, Inc.',state:'FL',street:'10 Main St',city:'Town',zip:'32901'}]]);
 const canonicalNames=new Map([[canonical,'Alpine Volunteer Fire Department, Inc.']]);
 const dispositions:HistoricStationDisposition[]=[];
 const r=row({NAME:'ALPINE VFD STATION 1'});
 const result=matchHistoricStations('FL',[r],[],canonicalNames,dispositions,new Map(),native);
 assert.equal(result[canonical].length,1);
 assert.equal(result[canonical][0].identityBasis,'native_fdid_name_verified_usfa_hq_address');
 assert.equal(result[canonical][0].stationId,undefined);
 assert.equal(dispositions[0].claimedKey,canonical);
 assert.deepEqual(dispositions[0].candidateKeys,[canonical]);
 for(const r of [row({NAME:'ALPINE VALLEY VFD'}),row({NAME:'ALPINE VFD',ADDRESS:'12 Main St'}),row({NAME:'ALPINE VFD',ADDRESS2:'Suite 2'}),row({NAME:'ALPINE VFD',FDID:'76543'}),row({NAME:'ALPINE VFD',STATE:'GA'}),row({NAME:'ALPINE VFD',ZIP:'32902'})]){
   assert.deepEqual(matchHistoricStations('FL',[r],[],canonicalNames,[],new Map(),native),{});
 }
 const other:NerisCatalogDepartment={id:'FD99999999',name:'Other Fire Department',state:'FL',oid:1,address:['10 Main Street',null,'Town','FL','32901'],coordinates:null,exportDate:null,reportedStationCount:1,departmentType:null,entityType:null,stations:[{id:'ST99999999',parentId:'FD99999999',oid:2,name:'Station 2',address:['10 Main Street',null,'Town','FL','32901'],coordinates:null,exportDate:null,sharedPoint:false,physicalStreetFormat:true,parentNameConflict:false}]};
 assert.deepEqual(matchHistoricStations('FL',[r],[other],new Map([...canonicalNames,['NERIS:FD99999999','Other Fire Department']]),[],new Map(),native),{});
});

test('archive wording can vary with exact FDID and unique physical headquarters but not locality alone',()=>{
 const native=new Map([[canonical,{name:'Alpine Volunteer Fire Department',state:'FL',street:'10 Main St',city:'Town',zip:'32901'}]]);
 const providers=new Map([[canonical,'Alpine Volunteer Fire Department']]);
 for(const NAME of ['Alpine Fire Department Station 2','Alpine Fire Rescue','Alpine Fire Department Station 2 - Headquarters','Alpine Fire Department Station No. 2 - Main Station','Alpine Fire Department - Central Station','Alpine Fire Department - Main Station','Alpine Fire Department Station 3 - Central Station']){
  const d:HistoricStationDisposition[]=[];
  const archive=row({NAME});
  const history=matchHistoricStations('FL',[archive],[],providers,d,new Map(),native);
  assert.equal(history[canonical][0].identityBasis,'fdid_operator_usfa_site');
  assert.equal(d[0].claimedKey,canonical);
  assert.equal(d[0].stationId,undefined);
  for(const change of [{CITY:'Other'},{ADDRESS:'12 Main St'},{ADDRESS2:'B'},{ZIP:'12345'},
   {NAME:'Alpine Fire District'},{NAME:'Alpine Valley Fire Department'},{NAME:'Alpine Fire Department - Valley Central Station'},{NAME:'Alpine Fire Department Station 2 - Valley Headquarters'},{NAME:'Alpine Fire Department Station 2 - Other Fire Department'},{FDID:'01234'},{FDID:' '}])
   assert.deepEqual(matchHistoricStations('FL',[{...archive,...change}],[],providers,[],new Map(),native),{});
  const collision=new Map([...providers,['FDID:FL:00100','Alpine Fire Department'] as [string,string]]);
  assert.deepEqual(matchHistoricStations('FL',[archive],[],collision,[],new Map(),native),{});
 }
});

test('USFA child requires the exact parent, clean address, unique physical row and matching operator',()=>{
 const providers=new Map([[canonical,'Alpine Volunteer Fire Department']]);
 const archive=row({NAME:'Alpine Fire Department Station 2'});
 const legacy:import('../src/services/usfaStationCatalog').LegacyParent={
  state:'FL',city:'Town',name:'Alpine Volunteer Fire Department',fdid:'12345',key:canonical,nerisParentCandidates:[],
  stations:[{name:'Station 2',address:['10 Main St',null,'Town','FL','32901'],sourceKey:'USFA-STATION-ROW:1:test',
    sourceRow:1,duplicateSourceFields:false,nerisAddressCandidates:[],
    physicalAddressCandidate:{street:'10 Main St',city:'Town',state:'FL',zip:'32901'}}]};
 const result=(entries:typeof legacy[])=>matchHistoricStations('FL',[archive],[],providers,[],new Map(),new Map(),entries);
 assert.equal(result([legacy])[canonical][0].identityBasis,'fdid_operator_usfa_station');
 assert.deepEqual(result([legacy,legacy]),{});
 assert.deepEqual(result([{...legacy,stations:[{...legacy.stations[0],duplicateSourceFields:true}]}]),{});
 assert.deepEqual(result([legacy,{...legacy,key:'FDID:FL:00100',fdid:'00100'}]),{});
});

test('a unique NERIS parent and site corroborate a historical operator without reassigning a station ID',()=>{
 const id='FD99999999',key='NERIS:'+id, name='Alpine Volunteer Fire Department';
 const providers=new Map([[key,name]]);
 const parent:NerisCatalogDepartment={id,name,state:'FL',oid:1,address:['10 Main St',null,'Town','FL','32901'],coordinates:null,exportDate:null,reportedStationCount:1,departmentType:null,entityType:null,
  stations:[{id:'ST99999999',parentId:id,oid:2,name:'Station 4',address:['10 Main St',null,'Town','FL','32901'],coordinates:null,exportDate:null,sharedPoint:false,physicalStreetFormat:true,parentNameConflict:false}]};
 const site=row({FDID:'',NAME:'Alpine Fire Department Station 2'});
 const matched=matchHistoricStations('FL',[site],[parent],providers);
 assert.equal(matched[key][0].identityBasis,'operator_neris_site');
 assert.equal(matched[key][0].stationId,undefined);
 assert.deepEqual(matchHistoricStations('FL',[site],[parent,parent],providers),{});
 assert.deepEqual(matchHistoricStations('FL',[{...site,FDID:'09876'}],[parent],providers),{});
 assert.deepEqual(matchHistoricStations('FL',[site],[{...parent,name:'Other Fire Department'}],providers),{});
});

test('a unique public line supports only a historical operator with matching jurisdiction, identity and name',()=>{
 const providers=new Map([[canonical,'Alpine Volunteer Fire Department']]);
 const hq={'HQ phone':'321-555-1212','HQ city':'Town','HQ zip':'32901-1234','HQ state':'FL',
  FDID:'12345','HQ addr1':'1 Central Rd',County:'Test','Fire dept name':'Alpine Volunteer Fire Department'};
 const source=row({NAME:'Alpine Fire Rescue Station 7',COUNTY:'TEST',TELEPHONE:'+1 (321) 555-1212'});
 const run=(changes:Partial<HistoricStationSite>={},extra?:typeof hq,second?:HistoricStationSite,accept=true)=>{
  const proof=new OperatorIndex();
  proof.observe(hq);
  if(extra)proof.observe(extra);
  if(accept)proof.accept(canonical,hq);
  const dispositions:HistoricStationDisposition[]=[];
  const history=matchHistoricStations('FL',[{...source,...changes},...second?[second]:[]],[],providers,dispositions,new Map(),new Map(),[],proof);
  return {record:dispositions[0],site:history[canonical]?.[0]};
 };
 const {record,site}=run();
 assert.equal(record.basis,'archive_operator_line');
 assert.equal(site.identityBasis,record.basis);
 assert.equal(site.name,source.NAME);
 assert.equal(site.address,'10 Main Street, Town, FL, 32901');
 assert.equal(site.stationId,undefined);
 assert.equal(site.phone,source.TELEPHONE);
 assert.equal(record.stationReviewGap,undefined);
 assert.equal(run({},undefined,undefined,false).record.stationReviewGap,'registry');
 for(const patch of [{NAME:'Alpine Fire District'},{NAME:'South Alpine Fire Rescue'},{NAME:'Alpine Fire Company'}])
  assert.equal(run(patch).record.stationReviewGap,'operator');
 for(const patch of [{CITY:'Elsewhere'},{COUNTY:'Elsewhere'},{COUNTY:' '},{ZIP:'32902'}])
  assert.equal(run(patch).record.stationReviewGap,'locality');
 for(const patch of [{ADDRESS2:'suite 5'},{ADDRESS:'PO BOX 1'}])
  assert.equal(run(patch).record.stationReviewGap,'site');
 for(const patch of [{PHONELOC:'NO'},{TELEPHONE:'3215551212 x7'},{TELEPHONE:'3215551213'}])
  assert.equal(run(patch).record.stationReviewGap,'line');
 assert.equal(run({},{...hq,FDID:'99882'}).record.stationReviewGap,'line');
 assert.equal(run({},undefined,{...source,FDID:'00887',OBJECTID:2}).record.stationReviewGap,'line');
 assert.equal(run({},{...hq,FDID:'99882','HQ addr1':'10 Main St','HQ phone':''}).record.stationReviewGap,'site');
 assert.equal(run({FDID:'012345'}).site,undefined);
 providers.set('FDID:FL:99999','Alpine Fire Rescue');
 assert.equal(run().record.stationReviewGap,'operator');
 for(const invalid of ['800-000-0000','9999999999','911','000','321-555-1212/3','3215551212 ext 19'])
  assert.equal(publicLine(invalid),undefined);
});

test('a different fire service suffix requires a unique jurisdiction, exact HQ site and exclusive phone',()=>{
 const name='Alpine Fire Protection District';
 const contact={'HQ phone':'3215551212','HQ city':'Town','HQ zip':'32901','HQ state':'FL',
  FDID:'12345','HQ addr1':'10 Main St',County:'Test','Fire dept name':name};
 const run=(patch:Partial<HistoricStationSite>={},competing=false,shared=false,accepted=true)=>{
  const proof=new OperatorIndex();
  proof.observe(contact);
  proof.accept(canonical,contact);
  if(shared)proof.observe({...contact,FDID:'34567','HQ addr1':'22 Other Rd'});
  const providers=new Map([[canonical,name]]);
  if(competing)providers.set('FDID:FL:99999','Alpine Fire Rescue');
  const hq=new Map([[canonical,{name,state:'FL',city:'Town',zip:'32901',street:'10 Main St'}]]);
  const source=row({NAME:'Alpine Volunteer Fire Department Station 7',COUNTY:'TEST',...patch});
  return matchHistoricStations('FL',[source],[],providers,[],new Map(),accepted?hq:new Map(),[],proof)[canonical]?.[0];
 };
 assert.equal(run()?.identityBasis,'archive_hq_line');
 assert.equal(run()?.stationId,undefined);
 assert.equal(run()?.figures.Trucks,1);
 for(const patch of [{NAME:'South Alpine Fire Department'},{NAME:'Alpine Fire Company'},{FDID:'99999'},
  {ZIP:'32902'},{COUNTY:'Elsewhere'},{ADDRESS:'12 Main St'},{ADDRESS2:'Unit A'},{PHONELOC:'NO'},{TELEPHONE:'3215559999'}])
  assert.equal(run(patch),undefined);
 assert.equal(run({},true),undefined);
 assert.equal(run({},false,true),undefined);
 assert.equal(run({},false,false,false),undefined);
});
test('a historical company and department pair requires a unique jurisdiction, exact HQ site and exclusive phone',()=>{
 const name='Alpine Fire Company';
 const contact={'HQ phone':'3215551212','HQ city':'Town','HQ zip':'32901','HQ state':'FL',
  FDID:'12345','HQ addr1':'10 Main St',County:'Test','Fire dept name':name};
 const run=(patch:Partial<HistoricStationSite>={},competing=false,shared=false,accepted=true)=>{
  const proof=new OperatorIndex();
  proof.observe(contact);
  proof.accept(canonical,contact);
  if(shared)proof.observe({...contact,FDID:'34567','HQ addr1':'22 Other Rd'});
  const providers=new Map([[canonical,name]]);
  if(competing)providers.set('FDID:FL:99999','Alpine Fire Rescue');
  const hq=new Map([[canonical,{name,state:'FL',city:'Town',zip:'32901',street:'10 Main St'}]]);
  const source=row({NAME:'Alpine Volunteer Fire Department Station 7',COUNTY:'TEST',...patch});
  return matchHistoricStations('FL',[source],[],providers,[],new Map(),accepted?hq:new Map(),[],proof)[canonical]?.[0];
 };
 assert.equal(run()?.identityBasis,'archive_hq_line');
 assert.equal(run()?.stationId,undefined);
 assert.equal(run()?.figures.Trucks,1);
 for(const patch of [{NAME:'South Alpine Fire Department'},{NAME:'Alpine Fire Protection District'},{NAME:'Alpine Fire Department 4'},{FDID:'99999'},
  {ZIP:'32902'},{COUNTY:'Elsewhere'},{ADDRESS:'12 Main St'},{ADDRESS2:'Unit A'},{PHONELOC:'NO'},{TELEPHONE:'3215559999'}])
  assert.equal(run(patch),undefined);
 assert.equal(run({},true),undefined);
 assert.equal(run({},false,true),undefined);
 assert.equal(run({},false,false,false),undefined);
});

test('a leading place abbreviation requires a unique jurisdiction, exact HQ site and exclusive phone',()=>{
 const name='St. Alpine Fire Department';
 const contact={'HQ phone':'3215551212','HQ city':'Town','HQ zip':'32901','HQ state':'FL',
  FDID:'12345','HQ addr1':'10 Main St',County:'Test','Fire dept name':name};
 const run=(patch:Partial<HistoricStationSite>={},competing=false,shared=false,accepted=true)=>{
  const proof=new OperatorIndex();
  proof.observe(contact);
  proof.accept(canonical,contact);
  if(shared)proof.observe({...contact,FDID:'34567','HQ addr1':'22 Other Rd'});
  const providers=new Map([[canonical,name]]);
  if(competing)providers.set('FDID:FL:99999','Saint Alpine Fire Rescue');
  const hq=new Map([[canonical,{name,state:'FL',city:'Town',zip:'32901',street:'10 Main St'}]]);
  const source=row({NAME:'Saint Alpine Volunteer Fire Department Station 7',COUNTY:'TEST',...patch});
  return matchHistoricStations('FL',[source],[],providers,[],new Map(),accepted?hq:new Map(),[],proof)[canonical]?.[0];
 };
 assert.equal(run()?.identityBasis,'archive_hq_line');
 assert.equal(run()?.stationId,undefined);
 assert.equal(run()?.figures.Trucks,1);
 for(const patch of [{NAME:'Saint Alpine North Fire Department'},{NAME:'Saint Alpine Fire Protection District'},{NAME:'Alpine Fire Department 4'},{FDID:'99999'},
  {ZIP:'32902'},{COUNTY:'Elsewhere'},{ADDRESS:'12 Main St'},{ADDRESS2:'Unit A'},{PHONELOC:'NO'},{TELEPHONE:'3215559999'}])
  assert.equal(run(patch),undefined);
 assert.equal(run({},true),undefined);
 assert.equal(run({},false,true),undefined);
 assert.equal(run({},false,false,false),undefined);
});

test('an abbreviated township requires a unique jurisdiction, exact HQ site and exclusive phone',()=>{
 const name='Alpine Township Fire Department';
 const contact={'HQ phone':'3215551212','HQ city':'Town','HQ zip':'32901','HQ state':'FL',
  FDID:'12345','HQ addr1':'10 Main St',County:'Test','Fire dept name':name};
 const run=(patch:Partial<HistoricStationSite>={},competing=false,shared=false,accepted=true)=>{
  const proof=new OperatorIndex();
  proof.observe(contact);
  proof.accept(canonical,contact);
  if(shared)proof.observe({...contact,FDID:'34567','HQ addr1':'22 Other Rd'});
  const providers=new Map([[canonical,name]]);
  if(competing)providers.set('FDID:FL:99999','Alpine Township Fire Rescue');
  const hq=new Map([[canonical,{name,state:'FL',city:'Town',zip:'32901',street:'10 Main St'}]]);
  const source=row({NAME:'Alpine Twp Volunteer Fire Department Station 7',COUNTY:'TEST',...patch});
  return matchHistoricStations('FL',[source],[],providers,[],new Map(),accepted?hq:new Map(),[],proof)[canonical]?.[0];
 };
 assert.equal(run()?.identityBasis,'archive_hq_line');
 assert.equal(run()?.stationId,undefined);
 assert.equal(run()?.figures.Trucks,1);
 for(const patch of [{NAME:'Saint Alpine North Fire Department'},{NAME:'Saint Alpine Fire Protection District'},{NAME:'Alpine Fire Department 4'},{FDID:'99999'},
  {ZIP:'32902'},{COUNTY:'Elsewhere'},{ADDRESS:'12 Main St'},{ADDRESS2:'Unit A'},{PHONELOC:'NO'},{TELEPHONE:'3215559999'}])
  assert.equal(run(patch),undefined);
 assert.equal(run({},true),undefined);
 assert.equal(run({},false,true),undefined);
 assert.equal(run({},false,false,false),undefined);
});

test('a city qualifier requires a unique jurisdiction, exact HQ site and exclusive phone',()=>{
 const name='Alpine Fire Department';
 const contact={'HQ phone':'3215551212','HQ city':'Alpine','HQ zip':'32901','HQ state':'FL',
  FDID:'12345','HQ addr1':'10 Main St',County:'Test','Fire dept name':name};
 const run=(patch:Partial<HistoricStationSite>={},competing=false,shared=false,accepted=true)=>{
  const proof=new OperatorIndex();
  proof.observe(contact);
  proof.accept(canonical,contact);
  if(shared)proof.observe({...contact,FDID:'34567','HQ addr1':'22 Other Rd'});
  const providers=new Map([[canonical,name]]);
  if(competing)providers.set('FDID:FL:99999','Alpine Fire Rescue');
  const hq=new Map([[canonical,{name,state:'FL',city:'Alpine',zip:'32901',street:'10 Main St'}]]);
  const source=row({NAME:'Alpine City Volunteer Fire Department Station 7',CITY:'Alpine',COUNTY:'TEST',...patch});
  return matchHistoricStations('FL',[source],[],providers,[],new Map(),accepted?hq:new Map(),[],proof)[canonical]?.[0];
 };
 assert.equal(run()?.identityBasis,'archive_hq_line');
 assert.equal(run()?.stationId,undefined);
 assert.equal(run()?.figures.Trucks,1);
 for(const patch of [{NAME:'Other City Fire Department'},{NAME:'Alpine City Fire District'},{CITY:'Other'},{NAME:'Saint Alpine North Fire Department'},{NAME:'Saint Alpine Fire Protection District'},{NAME:'Alpine City Fire Department 4'},{FDID:'99999'},
  {ZIP:'32902'},{COUNTY:'Elsewhere'},{ADDRESS:'12 Main St'},{ADDRESS2:'Unit A'},{PHONELOC:'NO'},{TELEPHONE:'3215559999'}])
  assert.equal(run(patch),undefined);
 assert.equal(run({},true),undefined);
 assert.equal(run({},false,true),undefined);
 assert.equal(run({},false,false,false),undefined);
});

test('a locality qualifier requires a unique jurisdiction, exact HQ site and exclusive phone',()=>{
 const name='Alpine Fire Department';
 const contact={'HQ phone':'3215551212','HQ city':'Alpine','HQ zip':'32901','HQ state':'FL',
  FDID:'12345','HQ addr1':'10 Main St',County:'Test','Fire dept name':name};
 const run=(patch:Partial<HistoricStationSite>={},competing=false,shared=false,accepted=true)=>{
  const proof=new OperatorIndex();
  proof.observe(contact);
  proof.accept(canonical,contact);
  if(shared)proof.observe({...contact,FDID:'34567','HQ addr1':'22 Other Rd'});
  const providers=new Map([[canonical,name]]);
  if(competing)providers.set('FDID:FL:99999','Alpine Township Fire Department');
  const hq=new Map([[canonical,{name,state:'FL',city:'Alpine',zip:'32901',street:'10 Main St'}]]);
  const source=row({NAME:'Alpine Rural Volunteer Fire Department Station 7',CITY:'Alpine',COUNTY:'TEST',...patch});
  return matchHistoricStations('FL',[source],[],providers,[],new Map(),accepted?hq:new Map(),[],proof)[canonical]?.[0];
 };
 assert.equal(run()?.identityBasis,'archive_hq_line');
 assert.equal(run()?.stationId,undefined);
 assert.equal(run()?.figures.Trucks,1);
 for(const patch of [{NAME:'Other City Fire Department'},{NAME:'Alpine Rural Fire District'},{CITY:'Other'},{NAME:'Saint Alpine North Fire Department'},{NAME:'Saint Alpine Fire Protection District'},{NAME:'Alpine Rural Fire Department 4'},{FDID:'99999'},
  {ZIP:'32902'},{COUNTY:'Elsewhere'},{ADDRESS:'12 Main St'},{ADDRESS2:'Unit A'},{PHONELOC:'NO'},{TELEPHONE:'3215559999'}])
  assert.equal(run(patch),undefined);
 assert.equal(run({},true),undefined);
 assert.equal(run({},false,true),undefined);
 assert.equal(run({},false,false,false),undefined);
});

test('a station or restricted service label requires a unique jurisdiction, exact HQ site and exclusive phone',()=>{
 const name='Alpine Fire Department';
 const contact={'HQ phone':'3215551212','HQ city':'Alpine','HQ zip':'32901','HQ state':'FL',
  FDID:'12345','HQ addr1':'10 Main St',County:'Test','Fire dept name':name};
 const run=(patch:Partial<HistoricStationSite>={},competing=false,shared=false,accepted=true)=>{
  const proof=new OperatorIndex();
  proof.observe(contact);
  proof.accept(canonical,contact);
  if(shared)proof.observe({...contact,FDID:'34567','HQ addr1':'22 Other Rd'});
  const providers=new Map([[canonical,name]]);
  if(competing)providers.set('FDID:FL:99999','Alpine Township Fire Department');
  const hq=new Map([[canonical,{name,state:'FL',city:'Alpine',zip:'32901',street:'10 Main St'}]]);
  const source=row({NAME:'Alpine Volunteer Fire Station 7',CITY:'Alpine',COUNTY:'TEST',...patch});
  return matchHistoricStations('FL',[source],[],providers,[],new Map(),accepted?hq:new Map(),[],proof)[canonical]?.[0];
 };
 assert.equal(run()?.identityBasis,'archive_hq_line');
 assert.equal(run()?.stationId,undefined);
 assert.equal(run({NAME:'Alpine Fire Station No 2'})?.identityBasis,'archive_hq_line');
 assert.equal(run({NAME:'Alpine Fire and EMS Department Station 5'})?.identityBasis,'archive_hq_line');
 assert.equal(run({NAME:'Alpine Fire Station 7',CITY:'Alpine',TELEPHONE:''}),undefined);
 assert.equal(run({NAME:'Alpine Fire Rescue District'}),undefined);
 assert.equal(run({NAME:'Other Fire Station 7'}),undefined);
 assert.equal(run({NAME:'Alpine Fire Station 7 Annex'}),undefined);
 assert.equal(run()?.figures.Trucks,1);
 for(const patch of [{NAME:'Other City Fire Department'},{NAME:'Alpine Rural Fire District'},{CITY:'Other'},{NAME:'Saint Alpine North Fire Department'},{NAME:'Saint Alpine Fire Protection District'},{NAME:'Alpine Rural Fire Department 4'},{FDID:'99999'},
  {ZIP:'32902'},{COUNTY:'Elsewhere'},{ADDRESS:'12 Main St'},{ADDRESS2:'Unit A'},{PHONELOC:'NO'},{TELEPHONE:'3215559999'}])
  assert.equal(run(patch),undefined);
 assert.equal(run({},true),undefined);
 assert.equal(run({},false,true),undefined);
 assert.equal(run({},false,false,false),undefined);
});

test('explicit paired EMS wording and numbered operator labels retain the original operator scope',()=>{
 const run=(name:string,archive:string,patch:Partial<HistoricStationSite>={},other?:string,shared?:'archive'|'phone'|'headquarters')=>{
  const contact={'HQ phone':'3215551212','HQ city':'Alpine','HQ zip':'32901','HQ state':'FL',
   FDID:'12345','HQ addr1':'10 Main St',County:'Test','Fire dept name':name};
  const proof=new OperatorIndex();
  proof.observe(contact);
  proof.accept(canonical,contact);
  if(shared==='phone')proof.observe({...contact,FDID:'34567','HQ addr1':'22 Other Rd'});
  const providers=new Map([[canonical,name]]);
  if(other)providers.set('FDID:FL:99999',other);
  const hq=new Map([[canonical,{name,state:'FL',city:'Alpine',zip:'32901',street:'10 Main St'}]]);
  const source=row({NAME:archive,CITY:'Alpine',COUNTY:'TEST',...patch});
  const sites=[source];
  if(shared==='archive')sites.push({...source,NAME:'Unrelated Fire Company',OBJECTID:2,FDID:'',TELEPHONE:''});
  const result:HistoricStationDisposition[]=[];
  matchHistoricStations('FL',sites,[],providers,result,new Map(),shared==='headquarters'?new Map():hq,[],proof);
  return result[0];
 };
 for(const [name,archive] of [
  ['Alpine Fire/EMS Department','Alpine Fire and Emergency Medical Services Station 2'],
  ['Alpine Fire/EMS Department','Alpine Fire Department and Emergency Medical Services'],
  ['Alpine Fire and EMS','Alpine Fire and Emergency Medical Services Department Station 4'],
  ['Alpine Fire Company Number One','Alpine Volunteer Fire Company 1 Station 40'],
  ['Alpine Fire Rescue Company Number 1','Alpine Fire and Rescue Company 1'],
  ['Alpine Fire Department No. 1','Alpine Fire Department 1 Station 145'],
 ]){
  const match=run(name,archive);
  assert.equal(match.basis,'archive_hq_line');
  assert.equal(match.sourceName,archive);
  assert.equal(match.stationId,undefined);
  assert.equal(match.providerKey,canonical);
  for(const patch of [{COUNTY:'Other'},{ZIP:'32902'},{ADDRESS:'20 Main Street'},{ADDRESS2:'A'},{PHONELOC:'NO'},{TELEPHONE:'3215558888'}])
   assert.equal(run(name,archive,patch).stationReviewGap,'operator');
  for(const reason of ['archive','phone','headquarters'] as const)
   assert.equal(run(name,archive,{},undefined,reason).stationReviewGap,'operator');
  assert.equal(run(name,archive,{},'Alpine Fire Rescue District').stationReviewGap,'operator');
 }
 for(const archive of ['Alpine Fire Company 2','Alpine Fire Department 1','Alpine Fire Company Station 1','East Alpine Fire Company 1','Alpine Fire Company 10'])
  assert.equal(run('Alpine Fire Company Number One',archive).stationReviewGap,'operator');
});
