import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {reconcileOfficialEligibility,type CredentialRow,type EnrollmentRow,type MatchCandidate,type OfficialEligibilityShard} from '../src/services/officialEligibilityEvidence';
const base=new URL('../../../research/clinical-intelligence/',import.meta.url);
type Manifest={extractDate:string;sourceCsvUrl:string;sourceRows:number;stateRows:Record<string,number>};
type PackedEnrollment=[string,string,string,string,'Y'|'N'];
type SourceCredential={service_name:string;service_classification:string;service_street_1?:string;service_city?:string;service_state:string;service_postal_code?:string;service_county?:string;service_license_number?:string;certification_number?:string};
type MoSource={scope:CredentialRow['scope'];url:string;count:number;identifierField:'service_license_number'|'certification_number';rows:SourceCredential[]};
const read=async<T>(p:string):Promise<T>=>JSON.parse(await readFile(new URL(p,base),'utf8')) as T;
export async function loadOfficialEligibilityInputs() {
  const manifest=await read<Manifest>('pecos-q4-2026/manifest.json');
  assert.equal(manifest.extractDate,'2026-09-29');
  assert.equal(manifest.sourceRows,10479);
  const byState=new Map<string,EnrollmentRow[]>();
  const ids=new Set<string>();
  for(const [state,count] of Object.entries(manifest.stateRows).sort()){
    const rows=await read<PackedEnrollment[]>('pecos-q4-2026/'+state+'.json');
    assert.equal(rows.length,count);
    byState.set(state,rows.map(([npi,enrollmentId,pacId,organization,flag])=>{
      assert.ok(!ids.has(enrollmentId)&&/^\d{10}$/.test(npi)&&organization&&/^[YN]$/.test(flag));
      ids.add(enrollmentId);
      return {npi,enrollmentId,pacId,organization,enrollmentState:state,multipleNpi:flag==='Y'};
    }));
  }
  assert.equal(ids.size,manifest.sourceRows);
  const mo=await read<{observedOn:string;sources:MoSource[]}>('mo-operating-credentials-2026-12-02.json');
  const credentials:CredentialRow[]=[];
  for(const s of mo.sources){
    assert.equal(s.rows.length,s.count);
    assert.equal(new Set(s.rows.map(r=>r[s.identifierField])).size,s.count);
    for(const r of s.rows){
      assert.ok(r[s.identifierField]&&r.service_name);
      credentials.push({credential:r[s.identifierField]!,scope:s.scope,classification:r.service_classification,
        organization:r.service_name,street:r.service_street_1??'',city:r.service_city??'',zip:r.service_postal_code??'',
        county:r.service_county??'',reportedState:r.service_state??'',sourceUrl:s.url});
    }
  }
  assert.equal(credentials.length,281);
  return {manifest,byState,credentials,credentialObservedOn:mo.observedOn};
}
export function buildOfficialEligibilityState(inputs:Awaited<ReturnType<typeof loadOfficialEligibilityInputs>>,state:string,profiles:MatchCandidate[]){
  const result=reconcileOfficialEligibility(state,profiles,inputs.byState.get(state)??[],state==='MO'?inputs.credentials:[]);
  const shard:OfficialEligibilityShard={schemaVersion:1,state,enrollmentExtractDate:inputs.manifest.extractDate,
    enrollmentSourceUrl:inputs.manifest.sourceCsvUrl,credentialObservedOn:inputs.credentialObservedOn,
    credentialSourceCovered:state==='MO',byProfile:result.byProfile};
  return {shard,audit:result.audit};
}
