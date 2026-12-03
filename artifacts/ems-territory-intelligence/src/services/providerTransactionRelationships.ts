import type {ProviderEvidence,ProviderProcurementEvidence,ProviderFundingEvidence,ProviderEquipmentEvidence} from '../data/providerProfileEvidence';
import {observationKey,uniqueObservations} from './reconcileProviderEvidence';
import {PORTFOLIO_EQUIPMENT_PRIORITY} from './portfolioEquipmentPriority';

export function providerTransactionRelationships(evidence?:ProviderEvidence){
 const rows=new Map<string,{transactionId:string;procurement:ProviderProcurementEvidence[];funding:ProviderFundingEvidence[]}>();
 // The source's explicit transaction reference is the join key. Never match by
 // manufacturer, geography, amount, title, date or a shared URL alone.
 for(const item of uniqueObservations(evidence?.procurement??[])){
  if(!item.transactionId?.trim())continue;
  const group=rows.get(item.transactionId)??{transactionId:item.transactionId,procurement:[],funding:[]};
  group.procurement.push(item);rows.set(item.transactionId,group);
 }
 for(const item of uniqueObservations(evidence?.funding??[])){
  if(!item.transactionId?.trim())continue;
  const group=rows.get(item.transactionId)??{transactionId:item.transactionId,procurement:[],funding:[]};
  group.funding.push(item);rows.set(item.transactionId,group);
 }
 return [...rows.values()].sort((a,b)=>a.transactionId.localeCompare(b.transactionId));
}
export function equipmentRelationshipContext(evidence?:ProviderEvidence){
 const observations=uniqueObservations(evidence?.equipment??[]);
 const stations=uniqueObservations(evidence?.stationDirectories??(evidence?.stationDirectory?[evidence.stationDirectory]:[]));
 const categories=PORTFOLIO_EQUIPMENT_PRIORITY.filter(c=>observations.some(r=>r.category===c.category));
 return {observations,stations,categories,priority:categories[0]?.rank??null,
  // Same source document is useful review context, not proof of a transaction
  // or installation relationship. Retain each equipment observation independently.
  sourceContext:observations.map(row=>({observationKey:observationKey(row),category:row.category,
   relatedTransactionIds:providerTransactionRelationships(evidence).filter(t=>[...t.procurement,...t.funding].some(r=>r.source.url===row.source.url)).map(t=>t.transactionId),
   deployment:row.deployment??null,status:row.status}))};
}
