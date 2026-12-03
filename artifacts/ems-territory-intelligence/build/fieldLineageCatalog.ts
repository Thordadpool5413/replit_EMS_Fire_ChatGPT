import assert from 'node:assert/strict';
import {publicFieldGroups,projectPublicFields,type PublicBrief,type FieldCounts} from '../src/services/publicFieldLineage';
type Summary={profiles:number;mapped:Record<string,number>;unmapped:Record<string,number>};
const empty=():Summary=>({profiles:0,mapped:{},unmapped:{}});
function accumulate(target:Summary,counts:FieldCounts){
 target.profiles++;
 for(const kind of ['mapped','unmapped'] as const)for(const [key,n] of Object.entries(counts[kind]))target[kind][key]=(target[kind][key]??0)+n;
}
export class FieldLineageCatalog{
 private national=empty();
 private states:Record<string,Summary>={};
 private counties:Record<string,Summary>={};
 private profiles:Record<string,FieldCounts>={};
 private state='';
 start(state:string){assert.ok(!this.states[state]);this.state=state;this.states[state]=empty();this.counties={};this.profiles={};}
 add(route:string,counties:string[],brief:PublicBrief){
  assert.ok(this.state&&!Object.hasOwn(this.profiles,route));
  const counts=projectPublicFields(brief).counts;
  this.profiles[route]=counts;
  accumulate(this.national,counts);accumulate(this.states[this.state],counts);
  for(const county of new Set(counties))accumulate(this.counties[county]??=empty(),counts);
  return counts;
 }
 async finish(write:(name:string,payload:string)=>Promise<void>){
  assert.equal(Object.keys(this.profiles).length,this.states[this.state].profiles);
  await write('field-lineage-'+this.state+'.json',JSON.stringify({schemaVersion:1,state:this.state,summary:this.states[this.state],counties:this.counties,providers:this.profiles}));
  this.profiles={};this.counties={};
 }
 async publish(write:(name:string,payload:string)=>Promise<void>){
  assert.equal(Object.values(this.states).reduce((n,s)=>n+s.profiles,0),this.national.profiles);
  const allowed=new Set(publicFieldGroups.flatMap(g=>g.fields.map(f=>g.id+':'+f)));
  assert.ok(Object.keys(this.national.mapped).every(k=>allowed.has(k)));
  await write('field-lineage-national.json',JSON.stringify({schemaVersion:1,scope:'Public canonical brief projection only; no private records',groups:publicFieldGroups,national:this.national,states:this.states}));
 }
}
