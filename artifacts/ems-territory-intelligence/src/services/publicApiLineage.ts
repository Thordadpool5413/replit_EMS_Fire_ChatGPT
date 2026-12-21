// Only normalized public discovery responses are eligible. Do not record values,
// URLs, request parameters, credentials, private rows or arbitrary endpoint names.
export const publicApiSources=['fema','federal','municipal','sam','feed','chicago','provider-address','address-location','cms-ambulance-services','nppes-practice-locations'] as const;
export type PublicApiSource=typeof publicApiSources[number];
type Counts=Record<string,number>;
export type NativeRowTrace={matched:number;missing:number;added:number;equalRows:number;changedRows:number;changedPaths:Counts;unverified:boolean};
export type ApiLineageObservation={source:PublicApiSource;status:'validated'|'rejected';retained:Counts;unchangedValues:Counts;changedValues:Counts;withheldOrTransformed:Counts;derived:Counts;truncated:boolean;nativeRows?:NativeRowTrace;federalRows?:NativeRowTrace};
const observations=new Map<PublicApiSource,ApiLineageObservation>();
const listeners=new Set<()=>void>();
let snapshot:ApiLineageObservation[]=[];
export const publicApiLineageSnapshot=()=>snapshot;
export function subscribePublicApiLineage(listener:()=>void){listeners.add(listener);return ()=>{listeners.delete(listener);};}
function shape(value:unknown){
 const fields:Counts=Object.create(null);const values=new Map<string,Map<string,number>>();let count=0,truncated=false;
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
  const name=path||'$';fields[name]=(fields[name]??0)+1;count++;
  // Compare typed scalar multisets only inside this invocation. Never retain
  // payload values, identifiers or their hashes in the diagnostic snapshot.
  const key=JSON.stringify([v===null?'null':typeof v,v]);const bucket=values.get(name)??new Map<string,number>();bucket.set(key,(bucket.get(key)??0)+1);values.set(name,bucket);
 }
 visit(value,'',0);return {fields,values,truncated};
}
// Each family uses its validated contract's native record identity. Never guess
// a join from a name, location, array offset or mutable description.
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const identity=(v:unknown)=>typeof v==='string'&&v.length>0?v:undefined;
type Collection={field:string;limit:number;key:(row:Record<string,unknown>)=>string|undefined};
const collections:Partial<Record<PublicApiSource,Collection>>={
 fema:{field:'candidates',limit:50,key:r=>identity(r.id)},
 federal:{field:'candidates',limit:25,key:r=>identity(r.id)},
 municipal:{field:'notices',limit:25,key:r=>identity(r.id)},
 sam:{field:'notices',limit:20,key:r=>identity(r.id)?.toLowerCase()},
 chicago:{field:'records',limit:25,key:r=>identity(r.key)},
 feed:{field:'items',limit:400,key:r=>obj(r.candidate)&&identity(r.candidate.source)&&identity(r.candidate.nativeId)?JSON.stringify([r.candidate.source,r.candidate.nativeId]):undefined},
 'cms-ambulance-services':{field:'rows',limit:100,key:r=>identity(r.rowKey)},
 'nppes-practice-locations':{field:'rows',limit:1000,key:r=>identity(r.key)},
};
// Identities and values are transient; only counts and paths are emitted.
function nativeRowTrace(contract:Collection,before:unknown,after:unknown):NativeRowTrace{
 const result:NativeRowTrace={matched:0,missing:0,added:0,equalRows:0,changedRows:0,changedPaths:Object.create(null),unverified:false};
 function index(v:unknown){
  if(!obj(v))return undefined;
  const rows=v[contract.field];
  if(!Array.isArray(rows)||rows.length>contract.limit)return undefined;
  const map=new Map<string,unknown>();
  for(const row of rows){
   if(!obj(row))return undefined;
   const key=contract.key(row);if(!key||map.has(key))return undefined;
   map.set(key,row);
  }
  return map;
 }
 const a=index(before),b=index(after);
 if(!a||!b){result.unverified=true;return result;}
 for(const [id,raw] of a){
  if(!b.has(id)){result.missing++;continue;}
  result.matched++;
  const x=shape(raw),y=shape(b.get(id));
  if(x.truncated||y.truncated){result.unverified=true;continue;}
  let equal=true;
  for(const path of new Set([...Object.keys(x.fields),...Object.keys(y.fields)])){
   const left=x.values.get(path),right=y.values.get(path);
   if(x.fields[path]!==y.fields[path]||left?.size!==right?.size||[...(left??[])].some(([value,n])=>right?.get(value)!==n)){
    equal=false;result.changedPaths[path]=(result.changedPaths[path]??0)+1;
   }
  }
  if(equal)result.equalRows++;else result.changedRows++;
 }
 for(const id of b.keys())if(!a.has(id))result.added++;
 return result;
}
function record(source:PublicApiSource,status:ApiLineageObservation['status'],before:unknown,after:unknown){
 const a=shape(before),b=shape(after),retained:Counts=Object.create(null),unchangedValues:Counts=Object.create(null),changedValues:Counts=Object.create(null),withheldOrTransformed:Counts=Object.create(null),derived:Counts=Object.create(null);
 for(const path of new Set([...Object.keys(a.fields),...Object.keys(b.fields)])){
  const x=a.fields[path]??0,y=b.fields[path]??0,common=Math.min(x,y);
  if(common){
   retained[path]=common;let equal=0;
   for(const [value,n] of a.values.get(path)??[])equal+=Math.min(n,b.values.get(path)?.get(value)??0);
   if(equal)unchangedValues[path]=equal;if(common>equal)changedValues[path]=common-equal;
  }
  if(x>y)withheldOrTransformed[path]=x-y;
  if(y>x)derived[path]=y-x;
 }
 const contract=collections[source],nativeRows=status==='validated'&&contract?nativeRowTrace(contract,before,after):undefined;
 if(nativeRows&&(a.truncated||b.truncated))nativeRows.unverified=true;
 observations.set(source,{source,status,retained,unchangedValues,changedValues,withheldOrTransformed,derived,truncated:a.truncated||b.truncated,...(nativeRows?{nativeRows,...(source==='federal'?{federalRows:nativeRows}:{})}:{})});
 snapshot=[...observations.values()].sort((x,y)=>x.source.localeCompare(y.source));for(const listener of listeners)listener();
}
export function validateWithPublicApiLineage<T>(source:PublicApiSource,raw:unknown,validate:(input:unknown)=>T):T{
 // Aggregate paths and supported native rows are compared, not upstream
 // completeness, nested-array identity, browser rendering or provider association.
 let result:T;
 try{result=validate(raw);}catch(error){try{record(source,'rejected',raw,undefined);}catch{}throw error;}
 try{record(source,'validated',raw,result);}catch{/* Diagnostics cannot break existing validated data delivery. */}
 return result;
}
