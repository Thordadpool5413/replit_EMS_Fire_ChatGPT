import assert from 'node:assert/strict';
import {readFile} from './directBuildReads';
import {reviewedMoRosterLinks,validReviewedMoRosterLink} from '../src/services/reviewedMoRosterLinks';
import {reconcileOfficialEligibility,type CredentialRow,type EnrollmentRow,type MatchCandidate,type OfficialEligibilityShard,type OfficialEligibilityObservation,type CredentialNativeValues} from '../src/services/officialEligibilityEvidence';
const base=new URL('../../../research/clinical-intelligence/',import.meta.url);
type Manifest={extractDate:string;sourceCsvUrl:string;sourceRows:number;stateRows:Record<string,number>};
type PackedEnrollment=[string,string,string,string,'Y'|'N'];
type SourceCredential=CredentialNativeValues;
type MoSource={scope:CredentialRow['scope'];url:string;count:number;identifierField:'service_license_number'|'certification_number';rows:SourceCredential[]};
type DirectionSource={scope:CredentialRow['scope'];url:string;rows:(SourceCredential&{user_full_name:string;service_user_position:string})[]};
type ReviewedRow={state:string;agency:string;credential:string;rosterScope:CredentialRow['scope'];person:string;providerKey?:string;status:string;secondPassStatus?:string};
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
  const credentialOriginal=new Map<string,Extract<OfficialEligibilityObservation,{kind:'credential'}>>();
  for(const s of mo.sources){
    assert.equal(s.rows.length,s.count);
    assert.equal(new Set(s.rows.map(r=>r[s.identifierField])).size,s.count);
    for(const r of s.rows){
      assert.ok(r[s.identifierField]&&r.service_name);
      const nativeKey=s.scope+':'+r[s.identifierField];
      assert.ok(!credentialOriginal.has(nativeKey),'Duplicate credential native identity '+nativeKey);
      const nativeFields=new Set(['service_name','service_classification','service_street_1','service_city','service_state','service_postal_code','service_county',s.identifierField]);
      assert.ok(Object.entries(r).every(([key,value])=>nativeFields.has(key)&&typeof value==='string'),'Unexpected source credential field '+nativeKey);
      credentialOriginal.set(nativeKey,{kind:'credential',scope:s.scope,observedOn:mo.observedOn,sourceUrl:s.url,identifierField:s.identifierField,values:{...r}});
      credentials.push({credential:r[s.identifierField]!,scope:s.scope,classification:r.service_classification,
        organization:r.service_name,street:r.service_street_1??'',city:r.service_city??'',zip:r.service_postal_code??'',
        county:r.service_county??'',reportedState:r.service_state??'',sourceUrl:s.url});
    }
  }
  assert.equal(credentials.length,281);
  assert.equal(credentialOriginal.size,credentials.length);
  // Reuse already accepted identity reviews against the original retained role and licensing
  // editions. Never create a provider relationship from a physician name or county alone.
  const direction=await read<{observedOn:string;sources:DirectionSource[]}>('mo-medical-direction-2026-12-02.json');
  const auditRoot=new URL('../../../docs/clinical-intelligence/',import.meta.url);
  const readReview=async(file:string)=>JSON.parse(await readFile(new URL(file,auditRoot),'utf8')) as {observedOn:string;rows:ReviewedRow[]};
  const first=await readReview('2026-12-02-provider-enrichment-audit.json');
  const second=await readReview('2026-12-02-second-pass-reconciliation-audit.json');
  assert.equal(direction.observedOn,mo.observedOn);
  assert.equal(first.observedOn,mo.observedOn);assert.equal(second.observedOn,mo.observedOn);
  const accepted=[...first.rows.filter(r=>r.state==='MO'&&r.status==='mapped_source_reported'),
    ...second.rows.filter(r=>r.state==='MO'&&r.secondPassStatus==='mapped_source_reported_second_pass')];
  const credentialIndex=new Map(credentials.map(c=>[c.scope+':'+c.credential,c]));
  const reviewIndex=new Map<string,string>();
  for(const row of accepted) {
    const id=row.rosterScope+':'+row.credential;
    const credential=credentialIndex.get(id);
    assert.ok(credential&&credential.reportedState==='MO'&&credential.scope!=='air',id);
    assert.ok(row.providerKey&&/^(FDID:MO:|NPI:|NERIS:)/.test(row.providerKey),id);
    const native=direction.sources.filter(s=>s.scope===row.rosterScope).flatMap(s=>s.rows).filter(r=>
      r.service_license_number===row.credential&&r.user_full_name===row.person&&r.service_user_position==='Medical Director');
    assert.ok(native.length,id);
    assert.equal(new Set(native.map(r=>JSON.stringify(r))).size,1,'Conflicting duplicate source role '+id);
    const n=native[0];
    assert.equal(credential.organization,n.service_name,id);assert.equal(row.agency,n.service_name,id);
    assert.equal(credential.classification,n.service_classification,id);
    assert.equal(credential.street,n.service_street_1??'',id);
    assert.equal(credential.city,n.service_city??'',id);
    assert.equal(credential.zip,n.service_postal_code??'',id);
    assert.equal(credential.county,n.service_county??'',id);
    assert.equal(credential.reportedState,n.service_state,id);
    const k=row.providerKey;
    const route=k.startsWith('FDID:')?'registry/usfa:'+k.slice(5):k.startsWith('NPI:')?'registry/nppes:'+k.slice(4):'neris/'+k.slice(6);
    assert.ok(!reviewIndex.has(id)||reviewIndex.get(id)===route,'Conflicting accepted credential review '+id);
    reviewIndex.set(id,route);
  }
  assert.equal(accepted.length,86);assert.equal(reviewIndex.size,86);
  // The separately reviewed clinical roster provides the same organization
  // identity and original ground credential. Reuse it only when the entire
  // retained license and medical-direction source row agree with that review.
  // reconcileOfficialEligibility still withholds conflicting/missing routes.
  for(const review of reviewedMoRosterLinks){
    const id=review.rosterScope+':'+review.credential;
    assert.ok(validReviewedMoRosterLink(review)&&review.sourceObservedOn===mo.observedOn,id);
    const credential=credentialIndex.get(id);
    assert.ok(credential&&credential.scope==='ground'&&credential.reportedState==='MO',id);
    const matches=direction.sources.filter(source=>source.scope===review.rosterScope&&source.url===review.sourceUrl)
      .flatMap(source=>source.rows.filter(row=>row.service_license_number===review.credential&&
        row.user_full_name===review.person&&row.service_user_position===review.role));
    assert.equal(matches.length,1,id);
    const native=matches[0],location=review.sourceLocation;
    assert.equal(credential.organization,review.agency,id);
    assert.equal(credential.organization,native.service_name,id);
    assert.equal(credential.classification,native.service_classification,id);
    for(const [actual,reported,reviewed] of [
      [credential.street,native.service_street_1,location.street],
      [credential.city,native.service_city,location.city],
      [credential.zip,native.service_postal_code,location.zip],
      [credential.county,native.service_county,location.county],
      [credential.reportedState,native.service_state,location.state],
    ]){assert.equal(actual,reported,id);assert.equal(actual,reviewed,id);}
    const route='registry/nppes:'+review.nppes.npi;
    assert.ok(!reviewIndex.has(id)||reviewIndex.get(id)===route,'Conflicting reviewed credential '+id);
    reviewIndex.set(id,route);
  }
  return {manifest,byState,credentials,credentialOriginal,reviewIndex,credentialObservedOn:mo.observedOn};
}
export function buildOfficialEligibilityState(inputs:Awaited<ReturnType<typeof loadOfficialEligibilityInputs>>,state:string,profiles:MatchCandidate[]){
  const result=reconcileOfficialEligibility(state,profiles,inputs.byState.get(state)??[],state==='MO'?inputs.credentials:[],state==='MO'?inputs.reviewIndex:new Map());
  const shard:OfficialEligibilityShard={schemaVersion:1,state,enrollmentExtractDate:inputs.manifest.extractDate,
    enrollmentSourceUrl:inputs.manifest.sourceCsvUrl,credentialObservedOn:inputs.credentialObservedOn,
    credentialSourceCovered:state==='MO',byProfile:result.byProfile};
  return {shard,audit:result.audit};
}
