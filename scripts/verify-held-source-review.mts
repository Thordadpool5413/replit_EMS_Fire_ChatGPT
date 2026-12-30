// Run after the territory build from the repository root.
// node --import ./scripts/node_modules/tsx/dist/loader.mjs scripts/verify-held-source-review.mts
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {heldSourceReview,reviewCsv,reviewSearch} from '../artifacts/ems-territory-intelligence/src/services/heldSourceReview';
import type {LedgerRecord} from '../artifacts/ems-territory-intelligence/src/services/reconciliationRecord';
import type {DirectoryProvider} from '../artifacts/ems-territory-intelligence/src/services/providerCatalog';

const base=new URL('../artifacts/ems-territory-intelligence/dist/public/data/providers/',import.meta.url);
const read=(file:string)=>JSON.parse(readFileSync(new URL(file,base),'utf8'));
const profiles=new Set<string>();
for(const file of readdirSync(base).filter(f=>/^[A-Z]{2}\.json$/.test(f))){
 for(const {ref} of read(file) as DirectoryProvider[])profiles.add([ref.state,ref.source,ref.id].join('/'));
}
assert.equal(profiles.size,45581);
const routes=new Set<string>(),ids=new Set<string>(),recipients=new Set<string>();
const categories:Record<string,number>={};
let linked=0,excluded=0,confirmedRecipient=0,singleCandidate=0;
for(const [family,total] of [['funding-afg',40262],['historical-stations',34795]] as const){
 const rows:LedgerRecord[]=read('reconciliation-source-'+family+'.json').records;
 const before=JSON.stringify(rows);
 let open=0;
 for(const row of rows){
  const t=heldSourceReview(row);
  if(row.status==='linked'||row.status==='excluded'){
   assert.equal(t,undefined);
   if(row.status==='linked')linked++;else excluded++;
   continue;
  }
  assert.ok(t,row.id);
  assert.ok(!ids.has(row.id)&&!row.routes?.length,row.id);
  ids.add(row.id);
  open++;
  for(const c of row.candidates??[]){
   const path=c.state+'/'+c.route;
   assert.ok(profiles.has(path),path);
   routes.add(path);
  }
  if(family==='historical-stations'&&t.count===1)singleCandidate++;
  if(t.uei){
   assert.equal(t.task,'recipient');
   assert.ok(t.detail?.links?.length,row.id);
   recipients.add(t.uei);
   confirmedRecipient++;
  }
  const d=t.detail;
  if(!d)continue;
  categories[d.category]=(categories[d.category]??0)+1;
  assert.ok(d.check&&d.summary&&t.question===d.check);
  const search=reviewSearch(row);
  assert.ok(search.includes(d.category)&&search.includes(d.summary));
  if(d.lead)assert.ok(t.count===0&&profiles.has(d.lead)&&search.includes(d.lead));
  for(const link of d.links??[])assert.equal(new URL(link).protocol,'https:');
 }
 assert.equal(open,total);
 const lines=reviewCsv(rows).split('\r\n');
 assert.equal(lines.length,open+1);
 assert.equal(new Set(lines.slice(1).map(line=>line.split('",',1)[0])).size,open);
 assert.equal(JSON.stringify(rows)===before,true,'review or CSV changed the source ledger');
}
assert.deepEqual({linked,excluded,open:ids.size,candidates:routes.size,confirmedRecipient,ueis:recipients.size,singleCandidate},
 {linked:33854,excluded:198,open:75057,candidates:9093,confirmedRecipient:1368,ueis:1279,singleCandidate:7939});
assert.deepEqual(categories,{
 'Federal award action':1065,'Negative obligation change':293,'Federal award detail':3,
 'Reported parties':5,'Municipal approval':1,'Nonmedical radio project':1,'Audited expenditures':1,
 'Missing FDID · headquarters lead':97,'Verify the operator at a matching headquarters':493,
});
console.log(JSON.stringify({profiles:profiles.size,linked,excluded,open:ids.size,categories}));
