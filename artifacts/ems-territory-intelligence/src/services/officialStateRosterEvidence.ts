import source from '../data/officialStateRosterEvidence.json';
import type {ProviderEvidence} from '../data/providerProfileEvidence';
import {departmentKey} from './departmentIdentity';

const allowed=new Set(['verified_native_fdid','verified_existing_alias','documented_pair_no_merge']);
export function officialStateRosterEvidence():ProviderEvidence[]{
 const results:ProviderEvidence[]=[],seen=new Set<string>();
 if(source.schemaVersion!==1)throw Error('Invalid official institutional roster schema');
 for(const [state,doc] of Object.entries(source.states)){
  if(!['MI','UT'].includes(state)||!doc.sourceReceipts.length||doc.sourceReceipts.some(r=>!/^[a-f0-9]{64}$/.test(r.sha256)))throw Error('Invalid original state roster edition');
  let count=0;
  for(const row of doc.fdidRows){
   if(row.canonicalMergeAuthorized)throw Error('Institutional roster is not migration authorization');
   if(!row.providerKey)continue;
   if(!allowed.has(row.disposition)||row.providerKey!=='FDID:'+state+':'+row.fdid||!row.registryName||seen.has(row.providerKey))
    throw Error('Invalid state roster identity '+row.providerKey);
   const sourceReceipt=doc.sourceReceipts.find(r=>r.url===row.sourceUrl);
   if(!sourceReceipt)throw Error('Missing exact source page receipt');
   const pair=row.nerisEvidence;
   if(pair){
    const current=departmentKey(state,'NERIS:'+pair.nerisId);
    if(row.disposition==='verified_existing_alias'?current!==row.providerKey:current!==undefined)
     throw Error('Stale roster canonical relationship '+row.providerKey);
   }
   const evidence= [row.departmentName,'FDID '+row.fdid,
     row.reportedCounty?'Reported county: '+row.reportedCounty:undefined,
     pair?'Official NERIS table: '+pair.departmentName+' · '+pair.nerisId:undefined,
     pair?.reportedCounty?'NERIS table reported county: '+pair.reportedCounty:undefined,
     pair?.reportedPhysicalAddress?'Reported physical address: '+pair.reportedPhysicalAddress:undefined,
     'Table '+row.table+' row '+row.row+'; original page SHA-256 '+sourceReceipt.sha256,
     'Identity and reported source geography only; not service territory or current station ownership.'
   ].filter(Boolean).join(' · ');
   results.push({registryKey:row.providerKey,registryName:row.registryName,identitySources:[{
     label:(state==='MI'?'Michigan State Fire Marshal FDID/county roster':'Utah State Fire Marshal FDID roster')+
      (row.disposition==='documented_pair_no_merge'?' · Reported pair; merge not authorized':''),
     url:row.sourceUrl,date:'Retrieved '+doc.retrievedOn,excerpt:evidence
   }]});
   seen.add(row.providerKey);count++;
  }
  if(count!==doc.counts.delivered)throw Error('Official source delivery population differs');
 }
 return results;
}

/** Only verified same-state native FDID evidence supplements the existing
 * historical station operator name check. No newly inferred canonical alias. */
export function officialStateRosterOperatingNames(state:string,key:string):string[]{
 const doc=source.states[state as keyof typeof source.states];
 if(!doc)return [];
 return doc.fdidRows.filter(r=>r.providerKey===key&&r.disposition!=='documented_pair_no_merge').map(r=>r.departmentName);
}
