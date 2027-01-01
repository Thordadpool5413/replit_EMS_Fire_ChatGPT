import './test-workspace-contracts.mjs';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
const source=readFileSync(new URL('../artifacts/api-server/src/routes/fieldReview.ts',import.meta.url),'utf8');
const {validEntry,mountFieldReview}=Function('pool','agencyWorkspaceRole',stripTypeScriptTypes(source.replace(/^import .*;$/gm,'').replace(/^export /gm,''))+';return {validEntry,mountFieldReview}')({query:async(sql,params)=>{
 if(sql.includes('INSERT')){assert.equal(params[4],'editor');return {rowCount:params[3]===0?1:0,rows:[{revision:1}]}}
 return {rows:[{}]};
}},user=>['viewer','editor'].includes(user)?user:null);
const sample={topic:'outcome',source:'Annual summary',observed:'2025-12-31',note:'Complete period',status:'confirmed',measure:'Sample',unit:'Eligible cases',cohort:'All eligible cases',start:'2025-01-01',end:'2025-08-01',numerator:'0',denominator:'4'};
const valid=e=>validEntry(e,'2026-01-01');
test('Aggregate counts and period boundaries',()=>{
 assert.ok(valid(sample));
 for(const x of [{numerator:'5'},{numerator:'0.1'},{denominator:'0'},{measure:''},{start:'2025-02-29'},{end:'2024-01-01'},{observed:'2026-01-02'},{observed:'2025-07-01'},{subject:'extra'},{topic:'constructor'},{topic:['outcome']},{source:' '}])assert.ok(!valid({...sample,...x}));
});
test('Fleet, staffing, oversight, leadership, awards and open checks',()=>{
 const base={source:'Roster',observed:'2025-03-01',note:'Call back',status:'confirmed'};
 for(const [topic,data] of Object.entries({operator:{operator:'Agency',site:'Base'},medical:{director:'Test',base:'Unit'},grant:{recipient:'Town',award:'A'},leadership:{leader:'Test',role:'Chief'},fleet:{equipment:'Monitor',custodian:'Agency',units:'3',replacement:'unknown'}})){
 assert.ok(valid({...base,topic,...data}));assert.ok(!valid({...base,topic}));assert.ok(valid({...base,topic,status:'follow-up'}));
 }
});
const routes={};mountFieldReview({get(){},post(path,fn){routes.save=fn}},new Set(['FL']),/^registry\//);
async function save(user,header,revision,task='outcome'){
 let status=200;
 const res={sendStatus(s){status=s},status(s){status=s;return this},json(){}};
 await routes.save({isAuthenticated:()=>Boolean(user),headers:{'x-atlas-workspace':header},user:{id:user},params:{state:'FL',slug:'registry/example'},is:()=>true,method:'POST',body:{entry:sample,task,revision}},res);
 return status;
}
test('Deny guests, viewers, unknown users and stale sessions',async()=>{
 for(const user of ['','viewer','former'])assert.equal(await save(user,user,0),403);
 assert.equal(await save('editor','other',0),403);
});
test('Only validated, versioned editor writes pass',async()=>{
 assert.equal(await save('editor','editor',0),201);
 assert.equal(await save('editor','editor',1),409);
 assert.equal(await save('editor','editor',-1),400);
 assert.equal(await save('editor','editor',0,'../bad'),400);
});

const evidence={source:'Fixture',observed:'2025-12-31',note:'Verified entry'};
test('Keep replacement, warranty and deployment distinct',()=>{
 const fleet={...evidence,topic:'fleet',status:'confirmed',equipment:'Sample',units:'1',custodian:'Unit',replacement:'2028',replaceDate:'2028-01-01',warranty:'2027-07-01'};
 assert.ok(valid(fleet));
 const {replaceDate,...yearOnly}=fleet;
 assert.ok(!valid({...yearOnly,purchased:'2025-04-01',deployed:'2025-05-01',replacement:'2020'}));
 assert.ok(valid({...yearOnly,purchased:'2025-04-01',deployed:'2025-05-01',replacement:'2025'}));
 for(const x of [{replacement:'unknown'},{replacement:'2029'},{purchased:'2026-01-01'},{deployed:'2025-02-29'}])assert.ok(!valid({...fleet,...x}));
});
test('Open decisions never retain a confirmed value',()=>{
 for(const status of ['follow-up','disputed','withdrawn']){
  assert.ok(valid({...evidence,topic:'outcome',status}));
  assert.ok(!valid({...sample,status}));
 }
 assert.ok(!valid({...evidence,topic:'operator',status:'follow-up',due:'2025-01-01'}));
});
test('Financial periods, operations, fleet and authority stay separate',()=>{
 const base={...evidence,status:'confirmed'};
 const finance={...base,topic:'finance',entity:'Unit',category:'Budget',currency:'USD',amount:'0.00',start:'2025-01-01',end:'2025-12-31'};
 assert.ok(valid(finance));
 for(const patch of [{currency:'$'},{currency:'ZZZ'},{amount:'2.345'},{end:'2026-01-01'}])assert.ok(!valid({...finance,...patch}));
 for(const [topic,props] of Object.entries({
  operations:{service:'EMS',level:'BLS',staffing:'Two',area:'District',transport:'Yes'},
  organization:{parent:'City',site:'Station',relationship:'Operator',effective:'2025-01-01'},
  vehicles:{apparatus:'Engine',units:'2',assignment:'Reserve'},
  purchasing:{leader:'Director',role:'Approval',scope:'Budget',effective:'2025-01-01'}
 }))assert.ok(valid({...base,topic,...props}));
});
test('Directory requires a matching session and valid window',async()=>{
 let read;
 mountFieldReview({get(path,fn){if(path.includes('directory'))read=fn},post(){}},new Set(['FL']),/^registry\//);
 async function search(header,patch={}){
  let status=200;
  await read({isAuthenticated:()=>true,user:{id:'viewer'},headers:{'x-atlas-workspace':header},method:'GET',params:{state:'FL'},query:{topic:'fleet',page:'0',q:'example',from:'2027',to:'2029',...patch}},{sendStatus(n){status=n},json(){}});
  return status;
 }
 assert.equal(await search('other'),403);
 assert.equal(await search('other',{identity:'exceptions',family:'NPI'}),403);
 for(const family of ['invalid',['NPI']])assert.equal(await search('viewer',{identity:'exceptions',family}),400);
 assert.equal(await search('viewer'),200);
 assert.equal(await search('viewer',{scope:'missing',county:'12009',from:'',to:'',q:''}),200);
 for(const patch of [{scope:'missing'},{scope:'invented'},{county:'1209'},{county:['12009']},{from:'2030'},{to:''},{q:['x']},{page:'-1'}])assert.equal(await search('viewer',patch),400);
});
test('optional retained fields preserve topic and currency boundaries',()=>{
 const fleet={...sample,topic:'fleet',equipment:'Monitor',custodian:'Agency',units:'2',replacement:'unknown',price:'0',currency:'USD',model:'M'};
 for(const key of ['measure','start','end','numerator','denominator','cohort','unit'])delete fleet[key];
 assert.ok(valid(fleet));
 for(const data of [{currency:''},{price:'-1'},{serviceEnd:'2025-02-29'},{crew:'1'}])assert.ok(!valid({...fleet,...data}));
 assert.ok(valid({...sample,population:'Pediatric',definition:'Aggregate only'}));
});
test('single source-backed registry and address checks validate separately',()=>{
 for(const topic of ['departmentregistry','provideraddress']){
  const entry={topic,value:'Sample',source:'Roster',status:'confirmed',note:'Checked',observed:'2025-01-01'};
  assert.ok(valid(entry));
  assert.ok(!valid({...entry,value:'unknown'}));
  assert.ok(!valid({...entry,topic:'outcome'}));
  assert.ok(!valid({...entry,status:'withdrawn'}));
 }
});

test('Clinical context, dated ownership and appointment checks',()=>{
 for(const k of ['unit','cohort']){
  const old={...sample};delete old[k];assert.ok(!valid(old));assert.ok(!valid({...sample,[k]:'unknown'}));
 }
 const base={source:'Site roster',observed:'2025-12-20',note:'Examined',status:'confirmed'};
 const asset={...base,topic:'fleet',equipment:'AED',custodian:'Station 4',replacement:'unknown',units:'1',purchased:'2025-01-01'};
 assert.ok(valid(asset));
 for(const change of [{custodian:'Unknown'},{equipment:'TBD'},{warranty:'2024-12-01'},{deployed:'2024-01-05'},{serviceEnd:'2024-10-01'}])assert.ok(!valid({...asset,...change}));
 assert.ok(!valid({...base,topic:'leadership',role:'Chief',leader:'Example',effective:'2024-01-01',through:'2025-11-01'}));
});
