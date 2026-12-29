// Public reading of the imported ATLAS edition. Never copy whole payloads,
// workspace edits, internal references, session data, or review metadata.
type ObjectRow=Record<string,unknown>;
const obj=(x:unknown):ObjectRow=>x&&typeof x==='object'&&!Array.isArray(x)?x as ObjectRow:{};
const clean=(x:unknown)=>typeof x==='string'&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]|(?:authorization:\s*bearer|postgres(?:ql)?:\/\/|(?:password|api[_-]?key|access[_-]?token)\s*[:=])/i.test(x)?x:'';
const list=(x:unknown)=>Array.isArray(x)?x.map(clean).filter(Boolean):[];
export function guestRetained(input:unknown,state:string,slug?:string){
 const p=obj(input);
 if(p.state!==state||!Array.isArray(p.points)||p.slug!==slug||
    (slug&&(!clean(p.name)||!Array.isArray(p.sections))))return;
 const points=p.points.flatMap(value=>{
   const q=obj(value),r=obj(q.registry);
   if(typeof q.lat!=='number'||!Number.isFinite(q.lat)||Math.abs(q.lat)>90||
      typeof q.lon!=='number'||!Number.isFinite(q.lon)||Math.abs(q.lon)>180||
      (q.slug!==null&&(!clean(q.slug)||typeof q.slug!=='string'||(q.slug.startsWith('registry/usfa:')&&!q.slug.startsWith('registry/usfa:'+state+':'))))||
      (slug&&q.slug!==slug)||!clean(q.key)||!clean(q.name))return [];
   const address=clean(q.address);
   const registry=r.entity==='NPPES Type 2 organization'&&/^NPI:\d{10}$/.test(clean(q.key))?
     {entity:r.entity,updated:clean(r.updated),countyFips:clean(r.countyFips),taxonomy:list(r.taxonomy),dba:list(r.dba),
      related:clean(r.related),billing:list(r.billing),phone:clean(r.phone)}:undefined;
   return [{key:clean(q.key),name:clean(q.name),address,slug:q.slug,lat:q.lat,lon:q.lon,source:clean(q.source),
     directions:q.directions===true&&!!address,registry}];
 });
 if(!slug)return {state,points};
 const sections=(p.sections as unknown[]).flatMap(s=>{
   const title=clean(obj(s).title),items=list(obj(s).items);
   if(!title||!items.length||/\b(?:private|staff notes?|field notes?|patient names?|user notes?|session|passwords?)\b/i.test(title))return [];
   return [{title,items}];
 });
 return {state,slug,name:clean(p.name),score:clean(p.score),points,sections};
}
