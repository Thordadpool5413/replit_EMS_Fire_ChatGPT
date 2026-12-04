// Only normalized public discovery responses are eligible. Do not record values,
// URLs, request parameters, credentials, private rows or arbitrary endpoint names.
export const publicApiSources=['fema','federal','municipal','sam','feed','chicago','provider-address','address-location','cms-ambulance-services','nppes-practice-locations'] as const;
export type PublicApiSource=typeof publicApiSources[number];
type Counts=Record<string,number>;
export type ApiLineageObservation={source:PublicApiSource;status:'validated'|'rejected';retained:Counts;withheldOrTransformed:Counts;derived:Counts;truncated:boolean};
const observations=new Map<PublicApiSource,ApiLineageObservation>();
const listeners=new Set<()=>void>();
let snapshot:ApiLineageObservation[]=[];
export const publicApiLineageSnapshot=()=>snapshot;
export function subscribePublicApiLineage(listener:()=>void){listeners.add(listener);return ()=>{listeners.delete(listener);};}
function shape(value:unknown){
 const fields:Counts=Object.create(null);let count=0,truncated=false;
 function visit(v:unknown,path:string,depth:number){
  if(depth>16||count>=50000){truncated=true;return;}
  if(v===undefined)return;
  if(Array.isArray(v)){for(const item of v){if(count>=50000){truncated=true;break;}visit(item,path+'[]',depth+1);}return;}
  if(v!==null&&typeof v==='object'){
   for(const [k,child] of Object.entries(v)){if(count>=50000){truncated=true;break;}
    const key=/^[A-Za-z_][A-Za-z_0-9]{0,63}$/.test(k)?k:'[*]';
    visit(child,path?path+'.'+key:key,depth+1);
   }return;
  }
  if(Object.keys(fields).length>=512&&!Object.hasOwn(fields,path)){truncated=true;return;}
  fields[path||'$']=(fields[path||'$']??0)+1;count++;
 }
 visit(value,'',0);return {fields,truncated};
}
function record(source:PublicApiSource,status:ApiLineageObservation['status'],before:unknown,after:unknown){
 const a=shape(before),b=shape(after),retained:Counts=Object.create(null),withheldOrTransformed:Counts=Object.create(null),derived:Counts=Object.create(null);
 for(const path of new Set([...Object.keys(a.fields),...Object.keys(b.fields)])){
  const x=a.fields[path]??0,y=b.fields[path]??0,common=Math.min(x,y);
  if(common)retained[path]=common;
  if(x>y)withheldOrTransformed[path]=x-y;
  if(y>x)derived[path]=y-x;
 }
 observations.set(source,{source,status,retained,withheldOrTransformed,derived,truncated:a.truncated||b.truncated});
 snapshot=[...observations.values()].sort((x,y)=>x.source.localeCompare(y.source));for(const listener of listeners)listener();
}
export function validateWithPublicApiLineage<T>(source:PublicApiSource,raw:unknown,validate:(input:unknown)=>T):T{
 // A trace records path occurrence differences, not equality of field values or
 // proof that an external upstream response was complete or displayed.
 let result:T;
 try{result=validate(raw);}catch(error){try{record(source,'rejected',raw,undefined);}catch{}throw error;}
 try{record(source,'validated',raw,result);}catch{/* Diagnostics cannot break existing validated data delivery. */}
 return result;
}
