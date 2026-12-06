import type { DepartmentMetric, ProviderEvidence, ProviderMedicalOversight } from '../data/providerProfileEvidence';
import type { ProviderProfileRef } from '../navigation/providerProfileUrl';
import { validateNpiCheckDigit } from './npiVerificationService';

export type ClinicalFactObservation={kind:'quality';metrics:DepartmentMetric[]}|{kind:'medical-oversight';roles:ProviderMedicalOversight[]};
export function hasUnresolvedMedicalRole(profile:Pick<ClinicalGeographyProfile,'roles'>){return profile.roles.some(r=>!validateNpiCheckDigit(r.person.npi).isValid);}
export type ClinicalGeographyProfile={
 ref:ProviderProfileRef;name:string;counties:string[];
 roles:ProviderMedicalOversight[];quality:DepartmentMetric[];
};
// Derived display projection of the existing canonical brief, not a new
// identity registry. Keep source-reported names when NPI is unresolved.
export function clinicalGeographyProfile(ref:ProviderProfileRef,name:string,counties:string[],evidence?:ProviderEvidence):ClinicalGeographyProfile|undefined{
 const roles=evidence?.medicalOversight??[],quality=evidence?.quality??[];
 if(!roles.length&&!quality.length)return undefined;
 return {ref,name,counties:[...new Set(counties)].sort(),roles,quality};
}
export function scopedClinicalProfiles(profiles:readonly ClinicalGeographyProfile[],state='all',county?:string){
 return profiles.filter(p=>(state==='all'||p.ref.state===state)&&(!county||p.counties.includes(county)));
}
export function physicianProviderNetwork(profiles:readonly ClinicalGeographyProfile[],npi:string){
 if(!validateNpiCheckDigit(npi).isValid)return [];
 return profiles.flatMap(p=>{
  const roles=p.roles.filter(r=>r.person.npi===npi);
  return roles.length?[{ref:p.ref,name:p.name,counties:p.counties,roles}]:[];
 });
}
export function knownPhysicianNpis(evidence?:ProviderEvidence){
 return [...new Set((evidence?.medicalOversight??[]).flatMap(r=>r.person.npi&&validateNpiCheckDigit(r.person.npi).isValid?[r.person.npi]:[]))].sort();
}
export function clinicalProfileKey(ref:ProviderProfileRef){return ref.state+'/'+ref.source+'/'+ref.id;}
