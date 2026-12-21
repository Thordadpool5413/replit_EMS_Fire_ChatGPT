import mapping from '../../../../DATA_DISPLAY_MAPPING.json';
import {usfaOperationsLabels,usfaOperationsSourceUrl} from './usfaProfileOperations';
import {providerEquipmentReferenceRows} from './equipmentSourceRecovery';
import {retainedMunicipalPurchasingRows} from './retainedMunicipalPurchasing';
import {providerPhysicianRows,physicianKinds} from './providerPhysicianRelationships';
import type {loadDepartmentBrief} from './departmentBrief';
import {isMedicaidYearTuple,retainedMedicaidSource} from './retainedOrganizationBilling';

export type PublicBrief=Awaited<ReturnType<typeof loadDepartmentBrief>>;
export type Group={id:string;category:string;root:string;subject:string;fields:string[];storage:string;transform:string;access:string;consumer:string;service:string;route:string;validation:string;filterKind?:string};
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
  const validYearTuple=isMedicaidYearTuple;
  const medicaidRows=(Array.isArray(brief.payments)?brief.payments:[]).flatMap(p=>object(p)&&typeof p.npi==='string'&&object(p.years)?Object.entries(p.years).flatMap(([year,tuple])=>validYearTuple(year,tuple)?[{npi:p.npi,year,claimLines:tuple[0],paidCents:tuple[1],sourceUrl:retainedMedicaidSource}]:[]):[]);
  const paymentIdentityRows=(Array.isArray(brief.payments)?brief.payments:[]).flatMap(p=>object(p)&&typeof p.npi==='string'?[{npi:p.npi,hasRetainedYears:object(p.years)&&Object.entries(p.years).some(([year,tuple])=>validYearTuple(year,tuple))}]:[]);
  const relatedRows=providerPhysicianRows(brief.evidence);
  const physicianRows=Object.fromEntries(physicianKinds.map(kind=>[kind,relatedRows.filter(row=>row.kind===kind)]));
  const evidenceRoots=new Set(publicFieldGroups.filter(g=>g.root.startsWith('evidence.')).map(g=>g.root.slice(9)));
  const evidenceMetadata=Object.fromEntries(Object.entries(brief.evidence??{}).filter(([key])=>!evidenceRoots.has(key)));
  // The aggregate remains visible; each independently reported metric also gets
  // a dated native observation for preparation, Discovery and coaching.
  const ops=brief.ops;
  const usfaMetricRows=ops&&/^FDID:[A-Z]{2}:[A-Za-z0-9]{5}$/.test(ops.registryKey)&&ops.sourceUrl===usfaOperationsSourceUrl&&/^\d{4}-\d{2}-\d{2}$/.test(ops.retrievedAt)
    ?ops.metrics.filter(m=>usfaOperationsLabels.some(label=>label===m.label)&&Number.isSafeInteger(m.value)&&m.value>=0).map(m=>({...m,registryKey:ops.registryKey,source:{label:'USFA National Fire Department Registry',url:ops.sourceUrl,date:ops.retrievedAt}})):[];
  const input={...brief,usfaMetricRows,medicaidRows,paymentIdentityRows,physicianRows,equipmentReferenceRows:providerEquipmentReferenceRows(brief.evidence),municipalPurchasingRows:retainedMunicipalPurchasingRows(brief.evidence),evidenceMetadata,briefMetadata:{evidenceRegistryKey:brief.evidenceRegistryKey,unavailable:brief.unavailable}};
  const result=projectGroups(input,publicFieldGroups.filter(g=>!g.root.startsWith('supplemental.')));
  // Scan the actual object, not just configured roots. Every unclaimed populated
  // path is withheld and counted. Derived Medicaid rows cover only valid tuples.
  const accounted=new Set(publicFieldGroups.filter(g=>!g.root.startsWith('supplemental.')).map(g=>g.root));
  const metadataKeys=new Set(['evidenceRegistryKey','unavailable']);
  const hit=(path:string)=>{result.counts.unmapped['unregistered:'+path]=(result.counts.unmapped['unregistered:'+path]??0)+1;};
  const scan=(value:unknown,path:string)=>{
    if(accounted.has(path))return;
    if(path==='evidence'){return;} // its registered children and metadata are projected separately
    if(metadataKeys.has(path))return;
    if(path==='payments'){
      if(!Array.isArray(value)){leaves(value,path,path,v=>hit(v.field));return;}
      for(const payment of value){
        if(!object(payment)){leaves(payment,path+'[]',path,v=>hit(v.field));continue;}
        for(const [key,v] of Object.entries(payment)){
          if(key==='npi'&&typeof v==='string')continue;
          if(key==='years'&&object(v)){
            for(const [year,tuple] of Object.entries(v))if(!validYearTuple(year,tuple))leaves(tuple,'payments[].years.invalid','',f=>hit(f.field));
          }else if(key==='years'&&v==null)continue;
          else leaves(v,'payments[].'+key,'',f=>hit(f.field));
        }
      }
      return;
    }
    if(object(value)){for(const [key,v] of Object.entries(value))scan(v,path?path+'.'+key:key);return;}
    leaves(value,path,path,f=>hit(f.field));
  };
  for(const [key,value] of Object.entries(brief))scan(value,key);
  const kinds=new Set(publicFieldGroups.filter(g=>g.root==='facts').map(g=>g.filterKind));
  for(const fact of brief.facts??[])if(!kinds.has(fact.kind))leaves(fact,'facts[].unregisteredKind','',f=>hit(f.field));
  return result;
}
export function projectSupplementalFields(supplemental:unknown){
  const defs=publicFieldGroups.filter(g=>g.root.startsWith('supplemental.'));
  const result=projectGroups({supplemental},defs);
  const registered=new Set(defs.map(g=>g.root.slice('supplemental.'.length)));
  if(object(supplemental))for(const [key,value] of Object.entries(supplemental))if(!registered.has(key))leaves(value,key,key,f=>{const path='unregistered:supplemental.'+f.field;result.counts.unmapped[path]=(result.counts.unmapped[path]??0)+1;});
  return result;
}
function projectGroups(input:unknown,definitions:Group[]){
  const mapped:Record<string,number>={},unmapped:Record<string,number>={};
  const groups:FieldGroup[]=[];
  for(const group of definitions){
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
