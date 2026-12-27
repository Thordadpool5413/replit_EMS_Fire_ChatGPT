import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
const source=readFileSync(new URL('../artifacts/api-server/src/routes/fieldReview.ts',import.meta.url),'utf8');
const {validEntry,mountFieldReview}=Function('pool','agencyWorkspaceRole',stripTypeScriptTypes(source.replace(/^import .*;$/gm,'').replace(/^export /gm,''))+';return {validEntry,mountFieldReview}')({query:async(sql,params)=>{
 if(sql.includes('INSERT')){assert.equal(params[4],'editor');return {rowCount:params[3]===0?1:0,rows:[{revision:1}]}}
 return {rows:[{}]};
}},user=>['viewer','editor'].includes(user)?user:null);
const sample={topic:'outcome',source:'Annual summary',observed:'2025-12-31',note:'Complete period',status:'confirmed',measure:'Sample',start:'2025-01-01',end:'2025-08-01',numerator:'0',denominator:'4'};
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
