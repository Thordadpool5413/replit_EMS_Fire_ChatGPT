type Group={id:string;fields:string[];storage?:string;consumer?:string};
export function missingPaths(groups:Group[],primary:Record<string,number>,supplemental:Record<string,number>){
 const populated=new Set([...Object.keys(primary),...Object.keys(supplemental)].filter(k=>primary[k]>0||supplemental[k]>0).map(k=>k.split(':')[0]));
 return groups.flatMap(g=>g.fields.flatMap(field=>{
  const key=g.id+':'+field;
  if(primary[key]>0||supplemental[key]>0)return [];
  const action=field.startsWith('federal')?'Check original award records and recipient scope before assigning to a department.':
   /equipment|funding|procurement/.test(g.id)?'Confirm event date, amount, quantity and end user from the original record.':
   'Check the source field and its transformation before treating this value as unavailable.';
  return [{key,source:g.storage,consumer:g.consumer,active:populated.has(g.id),action}];
 })).sort((a,b)=>a.key.localeCompare(b.key));
}
