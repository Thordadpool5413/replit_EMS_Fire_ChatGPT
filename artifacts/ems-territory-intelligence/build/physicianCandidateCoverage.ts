import {validatePhysicianCandidateCoverage,type PhysicianCandidateCoverage} from '../src/services/physicianCandidateCoverage';
/** Build-only boundary. Do not return a source person, NPI, license, URL, or assumed affiliation. */
export function buildPhysicianCandidateCoverage(raw:unknown):PhysicianCandidateCoverage{
 const source=raw as {observedOn?:unknown;rows?:unknown[]}|null;
 if(!source||typeof source.observedOn!=='string'||!Array.isArray(source.rows))throw Error('Invalid retained candidate edition');
 const states:Record<string,number>=Object.create(null);
 for(const entry of source.rows){
  const row=entry as {state?:unknown;observedOn?:unknown;identityStatus?:unknown}|null;
  if(!row||typeof row.state!=='string'||!/^\w{2}$/.test(row.state)||row.observedOn!==source.observedOn||row.identityStatus!=='candidate_pending_independent_license_and_affiliation_corroboration')throw Error('Unexpected retained candidate disposition');
  states[row.state]=(states[row.state]??0)+1;
 }
 return validatePhysicianCandidateCoverage({schemaVersion:1,scope:'state-only-unconfirmed-candidate-rows',observedOn:source.observedOn,candidateRows:source.rows.length,states});
}
