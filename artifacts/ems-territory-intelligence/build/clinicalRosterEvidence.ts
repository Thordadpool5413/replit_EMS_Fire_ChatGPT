import assert from 'node:assert/strict';
import {readFile} from './directBuildReads';
import {createHash} from 'node:crypto';
import type {HeldClinicalRosterRecord} from '../src/services/clinicalRosterEvidence';
import type {ClinicalGeographyProfile} from '../src/services/clinicalGeographyEvidence';
import {reviewedMoRosterLinks,reviewedMoRosterRoleId} from '../src/services/reviewedMoRosterLinks';
const root=new URL('../../../',import.meta.url);
type AuditRow={state:string;agency:string;person:string;source:string;secondPassStatus:string;rosterScope?:string;credential?:string;city?:string;role?:string};
type MoRole={service_name:string;user_full_name:string;service_user_position:string;service_state?:string;service_license_number?:string;certification_number?:string;service_classification?:string;service_street_1?:string;service_city?:string;service_postal_code?:string;service_county?:string};
type OhioRole={state:string;agency:string;person:string;source:string;city:string;role:string};
const read=async<T>(file:string)=>JSON.parse(await readFile(new URL(file,root),'utf8')) as T;
export async function buildHeldClinicalRoster(countyLookup:(state:string,label:string)=>string|undefined,profiles:readonly ClinicalGeographyProfile[]){
 const audit=await read<{observedOn:string;remainingSourceRows:number;rows:AuditRow[]}>('docs/clinical-intelligence/2026-12-02-second-pass-reconciliation-audit.json');
 const mo=await read<{observedOn:string;sources:{scope:string;url:string;rows:MoRole[]}[]}>('research/clinical-intelligence/mo-medical-direction-2026-12-02.json');
 const oh=await read<{observedOn:string;rows:OhioRole[]}>('research/clinical-intelligence/ohiohealth-medical-direction-2026-12-02.json');
 assert.equal(audit.observedOn,mo.observedOn);assert.equal(audit.observedOn,oh.observedOn);
 const result:HeldClinicalRosterRecord[]=[];
 for(const [index,row] of audit.rows.entries()){
  if(!row.secondPassStatus.startsWith('hold'))continue;
  const id=createHash('sha256').update(JSON.stringify([audit.observedOn,index,row.state,row.source,row.credential,row.agency,row.person])).digest('hex');
  const shared={id,agency:row.agency,person:row.person,sourceUrl:row.source,observedOn:audit.observedOn,disposition:row.secondPassStatus};
  if(row.state==='MO'){
   const matches=mo.sources.filter(s=>s.scope===row.rosterScope&&s.url===row.source).flatMap(s=>s.rows.filter(r=>r.service_name===row.agency&&r.user_full_name===row.person&&(r.service_license_number??r.certification_number)===row.credential));
   assert.equal(matches.length,1,'Held MO source record '+index);
   const r=matches[0];
   const sourceCounty=r.service_state==='MO'&&r.service_county?countyLookup('MO',r.service_county):undefined;
   result.push({...shared,state:'MO',role:r.service_user_position,credential:r.service_license_number??r.certification_number,rosterScope:row.rosterScope,classification:r.service_classification,street:r.service_street_1,city:r.service_city,zip:r.service_postal_code,reportedState:r.service_state,reportedCounty:r.service_county,...(sourceCounty?{sourceCounty}:{})});
  }else{
   assert.equal(row.state,'OH');
   const matches=oh.rows.filter(r=>r.state==='OH'&&r.agency===row.agency&&r.person===row.person&&r.source===row.source&&r.city===row.city&&r.role===row.role);
   assert.equal(matches.length,1,'Held OH source record '+index);
   const r=matches[0];result.push({...shared,state:'OH',role:r.role,city:r.city});
  }
 }
 assert.equal(result.length,audit.remainingSourceRows);
 assert.equal(new Set(result.map(r=>r.id)).size,result.length);
 const resolved=reviewedMoRosterLinks.map(link=>{
  const matches=result.filter(row=>row.state==='MO'&&row.rosterScope===link.rosterScope&&row.credential===link.credential&&row.person===link.person&&row.sourceUrl===link.sourceUrl);
  assert.equal(matches.length,1,link.registryKey);
  const row=matches[0];
  assert.equal(row.agency,link.agency);
  assert.equal(row.street,link.sourceLocation.street);
  assert.equal(row.city,link.sourceLocation.city);
  assert.equal(row.zip,link.sourceLocation.zip);
  assert.equal(row.reportedState,link.sourceLocation.state);
  assert.equal(row.reportedCounty,link.sourceLocation.county);
  assert.equal(row.observedOn,link.sourceObservedOn);
  const roleId=reviewedMoRosterRoleId(link);
  const recipients=profiles.filter(p=>p.roles.some(role=>role.id===roleId));
  assert.equal(recipients.length,1,link.registryKey);
  const profile=recipients[0];
  assert.deepEqual(profile.ref,{state:'MO',source:'registry',id:'nppes:'+link.nppes.npi});
  const role=profile.roles.find(r=>r.id===roleId)!;
  assert.equal(role.person.name,row.person);
  assert.equal(role.source.url,row.sourceUrl);
  assert.equal(role.person.npi,undefined);
  assert.ok(role.corroboration.some(source=>source.url===link.nppes.sourceUrl));
  return {...row,providerRef:profile.ref,roleId,reviewBasis:'reviewed_organization_npi_name_city_zip_street'};
 });
 const resolvedIds=new Set(resolved.map(row=>row.id));
 assert.equal(resolvedIds.size,reviewedMoRosterLinks.length);
 const held=result.filter(row=>!resolvedIds.has(row.id));
 assert.equal(held.length+resolved.length,audit.remainingSourceRows);
 return {held,resolved};
}
