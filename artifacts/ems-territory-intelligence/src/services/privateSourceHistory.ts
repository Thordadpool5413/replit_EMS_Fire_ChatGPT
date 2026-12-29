import {loadProviderBillingSourceRecords,type ProviderBillingSourceRecord} from './retainedOrganizationBilling';
import {loadMedicareSnapshot} from './cmsAmbulanceEvidence';
import {loadRetainedMedicaidYears,retainedMedicaidRows} from './retainedOrganizationBilling';
import {loadPublicProviderProfile,type PublicProviderProfile} from './publicProviderProfile';
import {profileSourceKey} from './departmentIdentity';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import {loadUsfaProfileOperations} from './usfaProfileOperations';
import {loadNerisDepartmentFacts} from './nerisDepartmentFacts';
import {validateNpiCheckDigit} from './npiVerificationService';

export function payerScope(rows:ProviderBillingSourceRecord[],state:string,slug:string,npi:string){
 const matches=rows.filter(r=>r.id===npi&&r.billingReference?.npi===npi&&r.status==='linked');
 if(matches.length!==1)return;
 const routes=new Set<string>();
 for(const ref of matches[0].routes??[]){
   if(!/^[A-Z]{2}$/.test(ref.state)||!ref.route)return;
   routes.add(ref.state+'/'+ref.route);
 }
 if(!routes.has(state+'/'+slug))return;
 return {count:routes.size,shared:routes.size>1};
}

export function registryRows(p:PublicProviderProfile,ref:ProviderProfileRef){
 if(p.stateCode!==ref.state)throw Error('Jurisdiction mismatch');
 const key=profileSourceKey(ref);
 const site=ref.id.startsWith('usfa:'+ref.state+':location-');
 if(site ? !!p.registryKey : p.registryKey!==key)throw Error('Registry mismatch');
 const rows=[{label:'Source name',value:p.name},{label:'Registry reference',value:site?ref.id:p.identifier}];
 const add=(label:string,v:string|number|null|undefined)=>{
   if(v!=null&&String(v).trim())rows.push({label,value:String(v)});
 };
 add('Reported service level',p.identity?.serviceLevel);
 add('Credential status',p.identity?.licenseStatus);
 add('License issued',p.identity?.licenseIssuedAt);
 add('License expires',p.identity?.licenseExpiresAt);
 add('Reported stations',p.reportedStationCount);
 add('Recorded address',p.recordedAddress);
 add('Location scope',p.locationLabel);
 return [...rows,...(p.registryFields??[])];
}

export async function readSourceHistory(ref:ProviderProfileRef,signal:AbortSignal){
 const {state,source,id}=ref;
 const slug=source+'/'+id;
 const npi=source==='registry'&&id.startsWith('nppes:')?id.slice(6):undefined;
 if(npi!==undefined&&!validateNpiCheckDigit(npi).isValid)throw Error('Invalid NPI');
 const key=profileSourceKey(ref);
 // Read only local retained editions. No lookup against live payer services.
 const [registry,scope,medicare,medicaid,operations,department]=await Promise.allSettled([
   loadPublicProviderProfile(ref).then(p=>p&&({source:p.source,fields:registryRows(p,ref)})),
   npi?loadProviderBillingSourceRecords(state,slug,signal).then(rows=>payerScope(rows,state,slug,npi)):undefined,
   npi?loadMedicareSnapshot(npi):undefined,
   npi?loadRetainedMedicaidYears(npi).then(retainedMedicaidRows):undefined,
   key.startsWith('FDID:')&&!id.startsWith('usfa:'+state+':location-')?loadUsfaProfileOperations(state,key):undefined,
   source==='neris'?loadNerisDepartmentFacts(state,[key]):undefined
 ] as const);
 return {npi,registry,scope,medicare,medicaid,operations,department};
}
