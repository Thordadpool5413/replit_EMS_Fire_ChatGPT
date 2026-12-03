import base from '../data/providerPhysicianCmsSnapshot.json';
import supplemental from '../data/providerSupplementalPhysicianCmsSnapshot.json';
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
