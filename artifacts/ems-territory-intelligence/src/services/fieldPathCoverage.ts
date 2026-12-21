import index from './providerFieldDispositions.json';
type Availability={status:string;geographic?:number;checked?:number};
const byPath:Record<string,Availability>=index;
const reason:Record<string,[string,string]>={
 independent_federal_evidence_without_provider_value:['Geographic evidence only','Review the original funding record in the source area. Confirm who received the equipment before linking it to an account.'],
 not_populated_in_checked_federal_editions:['Empty federal field','The retained federal editions contain no value for this path. Keep it available for a later edition.'],
 not_applicable_to_native_incident_contract:['Outside incident report scope','Use a separate clinical source for this measure. Incident counts cannot establish a clinical outcome.'],
 unpopulated_in_checked_adapter_inputs:['Empty source input','The checked inputs contained no value. Review the earlier transformation if the original document contains one.'],
 structured_neris_source_without_excerpt:['Structured NERIS record','Use the reported capability fields. The roster provides no narrative excerpt.'],
 conditional_source_failure_diagnostic:['Failure diagnostic','Populates only when a source cannot be loaded. An empty diagnostic is expected on a successful build.'],
};
export function fieldAvailability(key:string){
 const row=Object.hasOwn(byPath,key)?byPath[key]:undefined;
 const [label,detail]=(row&&reason[row.status])||['Needs review','Check the source edition and field mapping.'];
 return {label,detail,geographic:row?.geographic,checked:row?.checked};
}
type Group={id:string;fields:string[];storage?:string;consumer?:string};
export function missingPaths(groups:Group[],primary:Record<string,number>,supplemental:Record<string,number>){
 const populated=new Set([...Object.keys(primary),...Object.keys(supplemental)].filter(k=>primary[k]>0||supplemental[k]>0).map(k=>k.split(':')[0]));
 return groups.flatMap(g=>g.fields.flatMap(field=>{
  const key=g.id+':'+field;
  if(primary[key]>0||supplemental[key]>0)return [];
  const {label,detail,geographic,checked}=fieldAvailability(key);
  const action=detail+(geographic!==undefined?' Geographic value occurrences: '+geographic.toLocaleString('en-US')+'.':'')+
   (checked!==undefined?' Input rows checked: '+checked.toLocaleString('en-US')+'.':'');
  return [{label,key,source:g.storage,consumer:g.consumer,active:populated.has(g.id),action}];
 })).sort((a,b)=>a.key.localeCompare(b.key));
}
