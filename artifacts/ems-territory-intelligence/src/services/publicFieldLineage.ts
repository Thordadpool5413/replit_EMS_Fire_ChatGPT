import mapping from '../../../../DATA_DISPLAY_MAPPING.json';
import {providerPhysicianRows,physicianKinds} from './providerPhysicianRelationships';
import type {loadDepartmentBrief} from './departmentBrief';

export type PublicBrief=Awaited<ReturnType<typeof loadDepartmentBrief>>;
type Group={id:string;category:string;root:string;subject:string;fields:string[];storage:string;transform:string;access:string;consumer:string;service:string;route:string;validation:string;filterKind?:string};
export const publicFieldGroups:Group[]=mapping.fullStackLineage.groups;
export type FieldValue={field:string;path:string;value:string|number|boolean};
export type FieldGroup={id:string;category:string;subject:string;storage:string;rows:FieldValue[][]};
export type FieldCounts={mapped:Record<string,number>;unmapped:Record<string,number>};
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function leaves(value:unknown,path:string,actual:string,emit:(field:FieldValue)=>void){
  if(value==null||value==='')return;
  if(Array.isArray(value)){value.forEach((v,i)=>leaves(v,path+'[]',actual+'['+(i+1)+']',emit));return;}
  if(object(value)){for(const [key,v] of Object.entries(value))leaves(v,path?path+'.'+key:key,actual?actual+'.'+key:key,emit);return;}
  if(typeof value==='string'||typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value))emit({field:path,path:actual,value});
}
function read(root:unknown,path:string){
  return path.split('.').reduce<unknown>((value,key)=>object(value)?value[key]:undefined,root);
}
export function projectPublicFields(brief:PublicBrief){
  // Project only data already exposed by the public brief. Never accept an Agency,
  // arbitrary database payload, workspace snapshots or client-supplied evidence.
  const medicaidRows=brief.payments.flatMap(p=>Object.entries(p.years??{}).map(([year,[claimLines,paidCents]])=>({npi:p.npi,year,claimLines,paidCents})));
  const relatedRows=providerPhysicianRows(brief.evidence);
  const physicianRows=Object.fromEntries(physicianKinds.map(kind=>[kind,relatedRows.filter(row=>row.kind===kind)]));
  const input={...brief,medicaidRows,physicianRows};
  const mapped:Record<string,number>={},unmapped:Record<string,number>={};
  const groups:FieldGroup[]=[];
  for(const group of publicFieldGroups){
    const allowed=new Set(group.fields);
    const raw=read(input,group.root);
    const rows=(Array.isArray(raw)?raw:raw==null?[]:[raw]).filter(row=>!group.filterKind||object(row)&&row.kind===group.filterKind);
    const output:FieldValue[][]=[];
    for(const row of rows){
      const values:FieldValue[]=[];
      leaves(row,'','',value=>{
        const key=group.id+':'+value.field;
        if(allowed.has(value.field)){mapped[key]=(mapped[key]??0)+1;values.push(value);}
        else unmapped[key]=(unmapped[key]??0)+1;
      });
      if(values.length)output.push(values);
    }
    if(output.length)groups.push({id:group.id,category:group.category,subject:group.subject,storage:group.storage,rows:output});
  }
  return {groups,counts:{mapped,unmapped}};
}
export function fieldCountTotal(counts:Record<string,number>){return Object.values(counts).reduce((a,b)=>a+b,0);}
export function safeLineageLink(value:string):string|undefined{
  try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:undefined;}catch{return undefined;}
}
