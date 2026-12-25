import type {FederalOriginalValue} from './federalOriginalValues';

// Caller supplies already geography-scoped records. Never join by recipient
// name, location, parent UEI, or an equipment description.
export function exactRecipientHistory<T>(rows:readonly T[],identity:(row:T)=>{award:string;ueis:readonly unknown[]}){
 const keys=new Map<T,string>();
 const awards=new Map<string,Set<string>>();
 for(const row of rows){
  const {award,ueis}=identity(row);
  const uei=ueis[0];
  if(!award.trim()||typeof uei!=='string'||!/^[A-Z0-9]{12}$/.test(uei)||!ueis.every(id=>id===uei))continue;
  keys.set(row,uei);
  const ids=awards.get(uei)??new Set<string>();
  ids.add(award);
  awards.set(uei,ids);
 }
 return (row:T)=>{
  const uei=keys.get(row);
  if(!uei)return;
  const count=awards.get(uei)!.size;
  return count>1?{uei,count}:undefined;
 };
}

type Dispositions=Readonly<Record<string,{status:string;geographic?:number}>>;
export function federalGeographicFields(dispositions:Dispositions){
 const fields=new Set<string>();
 for(const [key,d] of Object.entries(dispositions)){
  if(d.status!=='independent_federal_evidence_without_provider_value'||!(Number(d.geographic)>0))continue;
  const [group,field]=key.split(':');
  if(field&&(group==='funding'||group==='retained-awards'))fields.add(field);
 }
 return fields;
}

const clean=(v:string)=>v.trim().toLowerCase();
export function selectFederalValues(rows:readonly FederalOriginalValue[],fields:ReadonlySet<string>,query:string,geographicOnly:boolean){
 const match=clean(query);
 const populated=rows.filter(row=>fields.has(row.field)&&row.value!==null&&
  (typeof row.value!=='string'||row.value.trim()!==''));
 const selected=(geographicOnly?populated:rows).filter(row=>!match||
  [row.path,row.field,row.value===null?'null':String(row.value)].some(v=>clean(v).includes(match)));
 return {selected,fieldCount:new Set(populated.map(row=>row.field)).size};
}
