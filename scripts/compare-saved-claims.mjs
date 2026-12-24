/** Compare two authorized arrays of SavedRegistryIdentityClaim without opening either database.
 * Input files stay private. Output is aggregate only and never establishes production parity. */
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

function index(rows){
 if(!Array.isArray(rows)||!rows.length)throw Error('A nonempty saved claim export is required');
 const ids=new Map(),keys=new Map();
 let unresolved=0;
 for(const r of rows){
  if(typeof r?.id!=='string'||!r.id.trim()||r.id.trim()!==r.id||ids.has(r.id)||typeof r.stateCode!=='string'||!/^[A-Z]{2}$/.test(r.stateCode)||
     typeof r.hasUnresolvedIdentity!=='boolean'||!Array.isArray(r.identityKeys)||
     r.identityKeys.some(k=>typeof k!=='string'||!k.trim()||k.trim()!==k))throw Error('Invalid or duplicate saved claim');
  const identity=[...new Set(r.identityKeys)].sort();
  if(identity.length!==r.identityKeys.length)throw Error('Duplicate identity key');
  const incomplete=r.hasUnresolvedIdentity||!identity.length;
  if(incomplete)unresolved++;
  ids.set(r.id,{state:r.stateCode,incomplete,signature:JSON.stringify([r.stateCode,identity])});
  for(const key of identity){
   const scoped=JSON.stringify([r.stateCode,key]);
   const owners=keys.get(scoped)??new Set();
   owners.add(r.id);keys.set(scoped,owners);
  }
 }
 return {ids,keys,unresolved};
}
export function compareClaims(left,right){
 const a=index(left),b=index(right);
 const result={development:a.ids.size,production:b.ids.size,developmentOnly:0,productionOnly:0,
  sameClaims:0,differentClaims:0,unresolvedShared:0,developmentUnresolved:a.unresolved,productionUnresolved:b.unresolved,
  sharedKeysDifferentOwner:0,ambiguousKeys:0};
 for(const [id,x] of a.ids){
  const y=b.ids.get(id);
  if(!y)result.developmentOnly++;
  else if(x.incomplete||y.incomplete)result.unresolvedShared++;
  else if(x.signature!==y.signature)result.differentClaims++;
  else result.sameClaims++;
 }
 for(const id of b.ids.keys())if(!a.ids.has(id))result.productionOnly++;
 for(const key of new Set([...a.keys.keys(),...b.keys.keys()])){
  const x=a.keys.get(key),y=b.keys.get(key);
  if(x?.size>1||y?.size>1)result.ambiguousKeys++;
  else if(x&&y&&![...x].some(id=>y.has(id)))result.sharedKeysDifferentOwner++;
 }
 const states=new Map();
 for(const [id,row] of a.ids){
  const bucket=states.get(row.state)??{development:0,production:0,matched:0};
  bucket.development++;
  const other=b.ids.get(id);
  if(other&&!row.incomplete&&!other.incomplete&&row.signature===other.signature)bucket.matched++;
  states.set(row.state,bucket);
 }
 for(const row of b.ids.values()){
  const bucket=states.get(row.state)??{development:0,production:0,matched:0};
  bucket.production++;
  states.set(row.state,bucket);
 }
 result.byState=Object.fromEntries([...states].sort(([x],[y])=>x.localeCompare(y)));
 result.identityMatch=result.sameClaims===result.development&&result.sameClaims===result.production&&!result.ambiguousKeys;
 result.scope='Exported identity claims only. Live databases, schema and record content remain unverified.';
 return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length!==4)throw Error();
  const [a,b]=process.argv.slice(2).map(p=>JSON.parse(readFileSync(p,'utf8')));
  const r=compareClaims(a,b);
  console.log(JSON.stringify(r));
  if(!r.identityMatch)process.exitCode=1;
 }catch{console.error('Expected two complete JSON arrays of saved registry identity claims.');process.exitCode=2;}
}
