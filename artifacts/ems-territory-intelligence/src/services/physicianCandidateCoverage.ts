/** Explicitly authorized public research candidates; no affiliation or license/source details. */
export const physicianCandidateStatus='candidate_pending_independent_license_and_affiliation_corroboration' as const;
export type PhysicianIdentityCandidate={state:string;registryName:string;npi:string;identityStatus:typeof physicianCandidateStatus};
type BaseCoverage={scope:'state-only-unconfirmed-candidate-rows';observedOn:string;candidateRows:number;states:Record<string,number>};
export type PhysicianCandidateCoverage=BaseCoverage&({schemaVersion:1;rows?:never}|{schemaVersion:2;rows:PhysicianIdentityCandidate[]});
const stateCodes=new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VA WA WV WI WY'.split(' '));
export function validatePhysicianCandidateCoverage(raw:unknown):PhysicianCandidateCoverage{
 const value=raw as PhysicianCandidateCoverage|null;
 if(!value||typeof value!=='object'||Array.isArray(value)||
 (value.schemaVersion!==1&&value.schemaVersion!==2)||
 Object.keys(value).sort().join(',')!==(value.schemaVersion===2?'candidateRows,observedOn,rows,schemaVersion,scope,states':'candidateRows,observedOn,schemaVersion,scope,states')||
 value.scope!=='state-only-unconfirmed-candidate-rows'||typeof value.observedOn!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value.observedOn)||
 !Number.isSafeInteger(value.candidateRows)||value.candidateRows<0||!value.states||typeof value.states!=='object'||Array.isArray(value.states)||
 Object.entries(value.states).some(([state,count])=>!stateCodes.has(state)||!Number.isSafeInteger(count)||count<=0)||
 Object.values(value.states).reduce((n,count)=>n+count,0)!==value.candidateRows)throw Error('Invalid unconfirmed candidate coverage');
 if(value.schemaVersion===2){
  if(!Array.isArray(value.rows)||value.rows.length!==value.candidateRows)throw Error('Candidate identity row total differs');
  const counts:Record<string,number>=Object.create(null);
  for(const row of value.rows){
   if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).sort().join(',')!=='identityStatus,npi,registryName,state'||
    typeof row.state!=='string'||!stateCodes.has(row.state)||typeof row.registryName!=='string'||!row.registryName.trim()||
    typeof row.npi!=='string'||!/^\d{10}$/.test(row.npi)||row.identityStatus!==physicianCandidateStatus)throw Error('Invalid unconfirmed professional candidate');
   counts[row.state]=(counts[row.state]??0)+1;
  }
  if(Object.keys(counts).length!==Object.keys(value.states).length||Object.entries(counts).some(([state,count])=>value.states[state]!==count))throw Error('Candidate identity geography differs from counts');
 }
 return value;
}
export function physicianCandidateCount(value:PhysicianCandidateCoverage,state='all',county?:string){
 if(county)return undefined;
 return state==='all'?value.candidateRows:stateCodes.has(state)?value.states[state]??0:undefined;
}
export function physicianCandidateRows(value:PhysicianCandidateCoverage,state='all',county?:string){
 if(county||value.schemaVersion!==2||state!=='all'&&!stateCodes.has(state))return undefined;
 return value.rows.filter(row=>state==='all'||row.state===state);
}
