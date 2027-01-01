// Offline replay. Only names, counts and destinations are written.
// Run with Node 24 from the repository root. Use --write to refresh the trace.
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
const src='artifacts/ems-territory-intelligence/src/services/';
const read=p=>readFileSync(p,'utf8');
const mapping=JSON.parse(read('DATA_DISPLAY_MAPPING.json'));
const pairs=JSON.parse(read(src+'accountResearch/ohioRosterPairs.json'));
const definitions=JSON.parse(read(src+'accountResearch/fieldTasks.json'));
const source=read(src+'publicFieldLineage.ts');
const between=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const run=(code,vars,returns)=>Function(...Object.keys(vars),stripTypeScriptTypes(
 code.replace(/^import .*;$/gm,'').replace(/^export /gm,''))+'\nreturn {'+returns+'}')( ...Object.values(vars));
const {projectGroups}=run(between('const object=', 'export function projectPublicFields')+
 between('function projectGroups(', 'export function fieldCountTotal'),{},'projectGroups');
const {functionalGroups}=run(read(src+'functionalSourceDestinations.ts'),{mapping},'functionalGroups');
const {fieldMatches,rosterReview,evidenceRequests}=run(read(src+'retainedTrace.ts'),{pairs},'fieldMatches,rosterReview,evidenceRequests');
const rows=file=>read('docs/phase-20/'+file+'.csv').trim().split(/\r?\n/).slice(1).map(line=>line.split(','));
const trace=['Path,Routes,Values,Root,Storage,Public,Saved'];
const unique=new Set();
let total=0;
for(const [path,routes,values,display,status] of rows('public-fields')){
 if(status!=='Trace needed')continue;
 assert.equal(display,'General viewer');
 assert.ok(+routes>0&&+values>=+routes&&!unique.has(path),path);
 unique.add(path);total+=Number(values);
 const [id,field]=path.split(':');
 const def=mapping.fullStackLineage.groups.find(d=>d.id===id);
 assert.ok(def?.fields.includes(field),path);
 const destination=mapping.sourceContextDelivery.functionalDestinations.find(d=>d.groups.includes(id));
 const nest=(name,value)=>name.split('.').reverse().reduce((v,k)=>{
   while(k.endsWith('[]')){v=[v];k=k.slice(0,-2);}
   return k?{[k]:v}:v;
 },value);
 const item=nest(field,field==='kind'&&def.filterKind?def.filterKind:0);
 if(def.filterKind)item.kind=def.filterKind;
 const projected=projectGroups(nest(def.root,[item]),[def]);
 assert.equal(projected.counts.mapped[path],1,path);
 for(const mode of ['public','saved']){
   const section=destination[mode+'Section'];
   const groups=functionalGroups(projected,mode,section);
   const hit=fieldMatches(groups,path).find(h=>h.field===field&&h.group.id===id);
   assert.deepEqual(hit?.rows,[0],path);
   assert.ok(hit.group.rows[0].some(v=>v.field===field&&v.value=== (field==='kind'&&def.filterKind?def.filterKind:0)));
 }
 trace.push([path,routes,values,def.root,def.storage,destination.publicSection,destination.savedSection]
  .map(x=>/[",\n]/.test(x)?'"'+x.replaceAll('"','""')+'"':x).join(','));
}
assert.equal(unique.size,884);assert.equal(total,10635345);
const empty=rows('provider-coverage').filter(r=>+r[1]===0).map(r=>r[0]);
assert.equal(empty.length,13);
assert.deepEqual(evidenceRequests.map(r=>r[1]).sort(),empty.sort());
const priority=definitions.tasks.filter(t=>Number(t[2])===1).map(t=>t[0]);
assert.deepEqual(priority.sort(),pairs.map(p=>p.ems).sort());
assert.equal(new Set(pairs.flatMap(p=>[p.ems,p.other])).size,34);
assert.equal(pairs.reduce((n,p)=>n+p.primary+p.deputy,0),21);
for(const p of pairs){
 assert.equal(rosterReview(p.ems).pair,p);
 assert.equal(rosterReview(p.other).pair,p);
 assert.ok(rosterReview(p.ems).question.includes(p.identifier));
 assert.equal(rosterReview(p.ems+'0'),undefined);
}
const output='docs/phase-20/retained-trace.csv';
const body=trace.join('\n')+'\n';
if(process.argv.includes('--write'))writeFileSync(output,body);
else assert.equal(read(output),body);
console.log('884 paths / 10,635,345 catalog values / 13 evidence requests / 17 pairs verified');
