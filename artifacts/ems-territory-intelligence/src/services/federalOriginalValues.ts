import mapping from '../../../../DATA_DISPLAY_MAPPING.json';

export type FederalPrefix='federalAwardDetail'|'federalGrantDetail'|'federalGrantArchive';
export type FederalScalar=string|number|boolean|null;
export type FederalOriginalValue={field:string;path:string;value:FederalScalar};
const allowed=new Set(mapping.fullStackLineage.groups.filter(g=>g.id==='funding'||g.id==='retained-awards').flatMap(g=>g.fields));
/** Use the existing authoritative field allowlist at original source grain.
 * Null and empty source strings are kept distinct in the raw view.
 * This is independent geography/research context, not provider attribution.
 */
export function federalOriginalValues(prefix:FederalPrefix,record:unknown){
 const rows:FederalOriginalValue[]=[],withheld:Record<string,number>={};
 const visit=(v:unknown,field:string,path:string)=>{
  if(Array.isArray(v)){v.forEach((x,i)=>visit(x,field+'[]',path+'['+(i+1)+']'));return;}
  if(v!==null&&typeof v==='object'){for(const [k,x] of Object.entries(v))visit(x,field+'.'+k,path+'.'+k);return;}
  if(v===undefined)return;
  if(v!==null&&typeof v!=='string'&&typeof v!=='boolean'&&!(typeof v==='number'&&Number.isFinite(v)))throw Error('Invalid retained federal scalar: '+field);
  if(allowed.has(field))rows.push({field,path,value:v as FederalScalar});
  else withheld[field]=(withheld[field]??0)+1;
 };
 visit(record,prefix,prefix);
 return {rows,withheld};
}
export function federalOriginalValueKind(v:FederalScalar){return v===null?'null':v===''?'empty-string':typeof v;}
export function federalOriginalValueText(v:FederalScalar){return v===null?'Not reported (null)':v===''?'Empty source string':String(v);}
