import source from '../data/officialStateDepartmentCrosswalks.json';
import { departmentKey } from './departmentIdentity';
import type { ProviderEvidence } from '../data/providerProfileEvidence';

type CrosswalkRow = {state:string;fdid:string;nerisId:string;departmentName:string;reportedCounty:string|null;
 page:number;line:number;sourceText:string;disposition:string;fdidKey:string;nerisKey:string;
 existingAliasTargets:string[];registryName:string|null;canonicalMergeAuthorized:boolean};
const accepted = new Set(['existing_alias_confirmed_by_authority','official_pair_with_both_native_identities']);

/** Deliver exact authoritative identity provenance, not a new alias or
 * historical station ownership relationship. Existing FDID routes are stable. */
export function officialStateIdentityEvidence(): ProviderEvidence[] {
  if(source.schemaVersion!==1) throw Error('Unsupported official state crosswalk edition');
  const results:ProviderEvidence[]=[];
  const keys=new Set<string>();
  for(const [state,edition] of Object.entries(source.states)){
    if(!/^[a-f0-9]{64}$/.test(edition.pdfSha256)||!/^[a-f0-9]{64}$/.test(edition.layoutSha256)||
      !/^https:\/\//.test(edition.sourceUrl)||!/^\d{4}-\d{2}-\d{2}$/.test(edition.retrievedOn))throw Error('Invalid original crosswalk receipt');
    for(const row of edition.rows as CrosswalkRow[]){
      if(row.canonicalMergeAuthorized)throw Error('Crosswalk is not a canonical migration authorization');
      if(!accepted.has(row.disposition))continue;
      if(row.state!==state||row.fdidKey!=='FDID:'+state+':'+row.fdid||
        row.nerisKey!=='NERIS:'+row.nerisId||!row.registryName||!row.sourceText||
        !Number.isInteger(row.page)||row.page<1||!Number.isInteger(row.line)||row.line<1||keys.has(row.fdidKey))
        throw Error('Invalid official identity evidence: '+row.fdidKey);
      const established=row.disposition==='existing_alias_confirmed_by_authority';
      const current=departmentKey(state,row.nerisKey);
      if(established?current!==row.fdidKey:current!==undefined)
        throw Error('Official identity disposition is stale: '+row.nerisKey);
      keys.add(row.fdidKey);
      const label=(state==='MN'?'Minnesota State Fire Marshal':'West Virginia State Fire Marshal')+
        ' · FDID '+row.fdid+' · NERIS '+row.nerisId+
        (established?' · Existing alias corroborated':' · Reported pair; canonical merge not authorized');
      results.push({registryKey:row.fdidKey,registryName:row.registryName,identitySources:[{
        label,date:'Retrieved '+edition.retrievedOn,url:edition.sourceUrl+'#page='+row.page,
        excerpt:row.sourceText
      }]});
    }
  }
  return results;
}
