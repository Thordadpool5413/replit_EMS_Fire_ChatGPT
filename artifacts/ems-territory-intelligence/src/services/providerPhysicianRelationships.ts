import {physicianCmsSnapshot,physicianCmsRecord,reviewedPhysicianApiQuery,type CmsRow} from './physicianCmsEvidence';
import type {ProviderEvidence} from '../data/providerProfileEvidence';

export const physicianKinds=['annual','procedures','measures','scores'] as const;
export type PhysicianKind=typeof physicianKinds[number];
export type PhysicianSourceRow={sourceId:string;npi:string;kind:PhysicianKind;sourceRow:number;reportingYear:number;dataset:string;sourceUrl:string;sourceSha256:string;nativeRecordId?:string;sourceAcquisition?:'official-api';reportingPeriod?:string;publicationDate?:string;values:CmsRow};
export function retainedPhysicianRows(npi:string):PhysicianSourceRow[]{
 const record=physicianCmsRecord(npi);
 if(!record)return [];
 return physicianKinds.flatMap(kind=>{
  const raw=record[kind],rows=Array.isArray(raw)?raw:raw?[raw]:[];
  const edition=physicianCmsSnapshot.sources[kind];
  const api=kind==='annual'||kind==='procedures'?reviewedPhysicianApiQuery(npi,kind):undefined;
  return rows.map((values,index)=>({
   sourceId:npi+'/'+kind+'/'+(index+1),npi,kind,sourceRow:index+1,reportingYear:edition.year,dataset:edition.dataset,
   sourceUrl:api?.rows[index]?.sourceUrl??edition.url,
   // This is the checksum of the pinned bulk source edition, not an API response digest.
   sourceSha256:edition.sha256,
   ...(api?{nativeRecordId:api.rows[index].recordId,sourceAcquisition:'official-api' as const,reportingPeriod:api.reportingPeriod,publicationDate:api.publicationDate}:{}),values
  }));
 });
}
/** Only explicit rendering clinician address state, never agency location. */
export function physicianSourceState(row:PhysicianSourceRow,states:ReadonlySet<string>):string|undefined{
 const value=row.values.Rndrng_Prvdr_State_Abrvtn;
 return typeof value==='string'&&states.has(value)?value:undefined;
}
export function providerPhysicianRows(evidence?:ProviderEvidence){
 // Multiple documented appointments for one NPI do not multiply CMS observations.
 // The association is to the physician, never to agency-level clinical performance.
 const byNpi=new Map<string,Set<string>>();
 for(const role of evidence?.medicalOversight??[]){
  const npi=role.person.npi;
  if(!npi||!physicianCmsRecord(npi))continue;
  const ids=byNpi.get(npi)??new Set<string>();ids.add(role.id);byNpi.set(npi,ids);
 }
 return [...byNpi].flatMap(([npi,ids])=>retainedPhysicianRows(npi).map(row=>({...row,roleIds:[...ids].sort(),relationship:'source-reported medical oversight' as const})));
}
