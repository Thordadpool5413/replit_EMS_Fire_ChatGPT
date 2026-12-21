import {validatePhysicianCandidateCoverage,physicianCandidateStatus,type PhysicianIdentityCandidate,type PhysicianCandidateCoverage} from '../src/services/physicianCandidateCoverage';
/** Authorized allowlist: original professional name, NPI, source state and unresolved status only. */
export function buildPhysicianCandidateCoverage(raw:unknown):PhysicianCandidateCoverage{
 const source=raw as {observedOn?:unknown;rows?:unknown[]}|null;
 if(!source||typeof source.observedOn!=='string'||!Array.isArray(source.rows))throw Error('Invalid retained candidate edition');
 const states:Record<string,number>=Object.create(null),rows:PhysicianIdentityCandidate[]=[];
 for(const entry of source.rows){
  const row=entry as {state?:unknown;observedOn?:unknown;identityStatus?:unknown;registryName?:unknown;npi?:unknown}|null;
  if(!row||typeof row.state!=='string'||row.observedOn!==source.observedOn||row.identityStatus!==physicianCandidateStatus||
   typeof row.registryName!=='string'||typeof row.npi!=='string')throw Error('Unexpected retained candidate disposition');
  states[row.state]=(states[row.state]??0)+1;
  rows.push({state:row.state,registryName:row.registryName,npi:row.npi,identityStatus:physicianCandidateStatus});
 }
 return validatePhysicianCandidateCoverage({schemaVersion:2,scope:'state-only-unconfirmed-candidate-rows',observedOn:source.observedOn,candidateRows:rows.length,states,rows});
}
