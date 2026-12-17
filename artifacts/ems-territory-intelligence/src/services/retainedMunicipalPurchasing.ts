import retained from '../../../../research/financial-intelligence/municipal-monitor-purchasing-observations-2026-12-02.json' with { type: 'json' };
import type {ProviderEvidence} from '../data/providerProfileEvidence';

export type MunicipalPurchasingObservation=typeof retained.observations[number] & {
 observedOn:string;limitations:string;linkedProjectId:string;linkedEquipmentSourceRecordId:string;
};

/** Context only: use the original research row solely on its already-bound
 * canonical native provider and exact original equipment source/stage.
 * The original research transaction reference is distinct from the established
 * project ID; never create a procurement, inventory, payment or opportunity. */
export function retainedMunicipalPurchasingRows(evidence?:ProviderEvidence):MunicipalPurchasingObservation[]{
 if(!evidence)return [];
 return retained.observations.flatMap(row=>{
  if(row.registryKey!==evidence.registryKey||row.sourceNativeIdentity.source!=='USFA'||
     row.registryKey!=='FDID:'+row.state+':'+row.sourceNativeIdentity.id)return [];
  const stage=row.status==='Proposed purchase'?'proposal':row.status==='Purchase approved'?'authorization':undefined;
  if(!stage)return [];
  const matches=(evidence.equipment??[]).flatMap(item=>{
   const p=item.assetContext?.capitalProject;
   return p?.relationship==='exact-project'&&p.stage===stage&&p.packageAmount===row.amount&&
    item.category==='monitor'&&item.status===row.status&&item.manufacturer===row.manufacturer&&
    item.model===row.model&&item.quantity===row.quantity&&p.projectId&&p.sourceRecordId&&
    row.sources.some(source=>source.url===item.source.url&&source.date===item.source.date)?[p]:[];
  });
  if(matches.length!==1)return [];
  return [{...row,observedOn:retained.observedOn,limitations:retained.limitations,
    linkedProjectId:matches[0].projectId,linkedEquipmentSourceRecordId:matches[0].sourceRecordId}];
 });
}
export function retainedMunicipalPurchasingSearchText(evidence?:ProviderEvidence){
 return retainedMunicipalPurchasingRows(evidence).map(row=>JSON.stringify(row)).join(' ');
}
