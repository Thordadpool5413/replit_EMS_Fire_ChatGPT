import mapping from '../../../../DATA_DISPLAY_MAPPING.json';
import type {FieldGroup,SourceContext} from './providerSourceContextCore';

/** A primary functional destination for every registered projection group.
 * Source metadata remains in Sources/Evidence, and all groups remain available
 * there for audit. These are delivery routes, not proof of semantic calculation. */
export const functionalDestinations=mapping.sourceContextDelivery.functionalDestinations;
type Mode='public'|'saved';
type Counts=Record<string,[number,number]>;
export type FunctionalDestinationCounts=Counts;
const byGroup=new Map<string,typeof functionalDestinations[number]>();
for(const destination of functionalDestinations){
 if(!destination.id||!destination.publicSection||!destination.savedSection||!destination.groups.length)throw Error('Invalid functional destination');
 for(const id of destination.groups){
  if(byGroup.has(id))throw Error('Duplicate functional source group '+id);
  byGroup.set(id,destination);
 }
}
if(new Set(functionalDestinations.map(d=>d.id)).size!==functionalDestinations.length||
 mapping.fullStackLineage.groups.length!==byGroup.size||
 mapping.fullStackLineage.groups.some(g=>!byGroup.has(g.id)))throw Error('Incomplete functional source destination contract');
function destinationFor(group:string){const d=byGroup.get(group);if(!d)throw Error('No functional destination for '+group);return d;}
export function hasFunctionalDestination(mode:Mode,section:string){
 return functionalDestinations.some(d=>d.id!=='source-metadata'&&d[mode==='public'?'publicSection':'savedSection']===section);
}
export function functionalGroups(context:Pick<SourceContext,'groups'>,mode:Mode,section:string):FieldGroup[]{
 return context.groups.filter(g=>destinationFor(g.id)[mode==='public'?'publicSection':'savedSection']===section);
}
export function addFunctionalCounts(target:Counts,source:Counts){
 for(const [id,[rows,fields]] of Object.entries(source)){const total=target[id]??=[0,0];total[0]+=rows;total[1]+=fields;}
 return target;
}
export function functionalDestinationCounts(groups:readonly FieldGroup[]):Counts{
 const result:Counts={};
 for(const group of groups){
  const id=destinationFor(group.id).id;
  addFunctionalCounts(result,{[id]:[group.rows.length,group.rows.reduce((n,row)=>n+row.length,0)]});
 }
 return result;
}
