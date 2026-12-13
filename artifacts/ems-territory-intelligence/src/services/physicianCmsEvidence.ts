import base from '../data/providerPhysicianCmsSnapshot.json';
import supplemental from '../data/providerSupplementalPhysicianCmsSnapshot.json';
import apiEdition from '../data/providerReviewedPhysicianCmsApi.json';
import reviewedIdentities from '../data/providerFloridaNpiCorroboration.json';
import { validateNpiCheckDigit } from './npiVerificationService';
import type { ProviderEvidence } from '../data/providerProfileEvidence';

export type CmsRow = Record<string,string|undefined>;
export type PhysicianCmsRecord = {annual?:CmsRow;procedures?:CmsRow[];measures?:CmsRow[];scores?:CmsRow[]};
type Source = {url:string;year:number;dataset:string;sha256:string};
type Snapshot = {year:number;sources:Record<string,Source>;physicians:Record<string,PhysicianCmsRecord>};
const original=base as unknown as Snapshot;
const extra=supplemental as unknown as Snapshot;
if(original.year!==extra.year||JSON.stringify(original.sources)!==JSON.stringify(extra.sources)) throw Error('Incompatible CMS physician source editions');
const merged:Record<string,PhysicianCmsRecord>={...original.physicians};
for(const [npi,record] of Object.entries(extra.physicians)) {
  const prior=merged[npi];
  if(prior&&JSON.stringify(prior)!==JSON.stringify(record)) throw Error('Conflicting physician snapshot: '+npi);
  merged[npi]=record;
}
type ApiRow={recordId:string;sourceUrl:string;values:CmsRow};
type ApiQuery={datasetId:string;datasetVersion:string;reportingYear:number;queryUrl:string;matchedRows:number;publicationDate:string;reportingPeriod:string;rows:ApiRow[]};
type ApiEdition={observedOn:string;year:number;providers:Record<string,{annual:ApiQuery;procedures:ApiQuery}>};
const api=apiEdition as unknown as ApiEdition;
if(api.year!==original.year)throw Error('Incompatible physician API reporting year');
const apiRecordIds=new Set<string>();
for(const [npi,queries] of Object.entries(api.providers)){
 const identity=reviewedIdentities.records.find(r=>r.npi===npi);
 if(!identity||!validateNpiCheckDigit(npi).isValid||Object.hasOwn(merged,npi))throw Error('Unexpected reviewed physician API identity '+npi);
 const record:PhysicianCmsRecord={};
 for(const kind of ['annual','procedures'] as const){
  const q=queries[kind],source=original.sources[kind];
  if(q.datasetId!==source.dataset||q.datasetVersion!==source.dataset||q.reportingYear!==original.year||q.matchedRows!==q.rows.length||
     !q.queryUrl.startsWith('https://data.cms.gov/data-api/v1/dataset/'+source.dataset+'/data?')||
     (kind==='annual'&&q.rows.length>1))throw Error('Incompatible physician API query '+npi+' '+kind);
  for(const row of q.rows){
   const v=row.values;
   const nativeId=source.dataset+':'+npi+(kind==='procedures'?':'+v.HCPCS_Cd+':'+v.Place_Of_Srvc:'');
   if(v.Rndrng_NPI!==npi||v.Rndrng_Prvdr_First_Name?.toUpperCase()!==identity.firstName.toUpperCase()||
      v.Rndrng_Prvdr_Last_Org_Name?.toUpperCase()!==identity.lastName.toUpperCase()||
      row.recordId!==nativeId||row.sourceUrl!==q.queryUrl||apiRecordIds.has(nativeId))throw Error('Unexpected physician API row '+nativeId);
   apiRecordIds.add(nativeId);
  }
  if(kind==='annual'&&q.rows.length)record.annual=q.rows[0].values;
  if(kind==='procedures'&&q.rows.length)record.procedures=q.rows.map(r=>r.values);
 }
 // An empty published query is retained as acquisition evidence, not a zero-valued clinician record.
 if(record.annual||record.procedures?.length)merged[npi]=record;
}
export function reviewedPhysicianApiQuery(npi:string,kind:'annual'|'procedures'){
 return api.providers[npi]?.[kind];
}
export type PhysicianApiReceipt={npi:string;kind:'annual'|'procedures';datasetId:string;datasetVersion:string;reportingYear:number;queryUrl:string;matchedRows:number;publicationDate:string;reportingPeriod:string;observedOn:string};
export function retainedPhysicianApiReceipts():PhysicianApiReceipt[]{
 return Object.keys(api.providers).sort().flatMap(npi=>(['annual','procedures'] as const).map(kind=>{
  const q=api.providers[npi][kind];
  return {npi,kind,datasetId:q.datasetId,datasetVersion:q.datasetVersion,reportingYear:q.reportingYear,queryUrl:q.queryUrl,matchedRows:q.matchedRows,publicationDate:q.publicationDate,reportingPeriod:q.reportingPeriod,observedOn:api.observedOn};
 }));
}
export const physicianCmsSnapshot:Snapshot={...original,physicians:merged};
export function physicianCmsRecord(npi?:string) {
  if(!npi||!validateNpiCheckDigit(npi).isValid||!Object.hasOwn(merged,npi))return undefined;
  return merged[npi];
}
export function clinicalCoverageFlags(evidence?:ProviderEvidence) {
  const roles=evidence?.medicalOversight??[];
  const npis=[...new Set(roles.flatMap(r=>r.person.npi&&validateNpiCheckDigit(r.person.npi).isValid?[r.person.npi]:[]))];
  const cms=npis.map(physicianCmsRecord);
  return {
    medicalDirection: roles.length>0,
    directorNpi:npis.length>0,
    physicianAnnual:cms.some(r=>Boolean(r?.annual)),
    physicianProcedures:cms.some(r=>Boolean(r?.procedures?.length)),
    physicianQuality:cms.some(r=>Boolean(r?.measures?.length||r?.scores?.length)),
    agencyOutcomes:Boolean(evidence?.quality?.some(q=>q.clinicalObservation?.scope==='provider'&&q.clinicalObservation.kind==='outcome')),
    agencyClinicalProcess:Boolean(evidence?.quality?.some(q=>q.clinicalObservation?.scope==='provider'&&q.clinicalObservation.kind==='process')),
  };
}
