// Run after the full territory build using pnpm --dir scripts exec tsx verify-provider-delivery.mts
import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {parseProviderProfileRef,providerProfileHref} from '../artifacts/ems-territory-intelligence/src/navigation/providerProfileUrl';
import {routeIdentity} from '../shared/retainedReconciliation.mjs';
import {register} from '../artifacts/ems-territory-intelligence/src/services/providerReviewRegister';
const base=new URL('../artifacts/ems-territory-intelligence/dist/public/data/providers/',import.meta.url);
const load=(file:string)=>JSON.parse(readFileSync(new URL(file+'.json',base),'utf8'));
const states=readdirSync(base).filter(f=>/^[A-Z]{2}\.json$/.test(f)).map(f=>f.slice(0,2));
const routes=new Set<string>(),urls=new Set<string>();
const totals:Record<string,number>={};
const supported=new Map<string,number>();
const add=(k:string,v:number|boolean)=>{totals[k]=(totals[k]??0)+Number(v)};
// A change in the competing Missouri identities requires review before
// publishing the pinned public role warnings and field decisions.
const conflicts=load('official-eligibility-reconciliation').states.MO.filter((r:{type:string;status:string})=>
 r.type==='credential'&&r.status==='hold_reviewed_credential_identity_conflict');
assert.deepEqual(conflicts.map((r:{id:string})=>r.id).sort(),['ground:189014','ground:189065','ground:189201']);
assert.ok(conflicts.every((r:{candidates:string[]})=>new Set(r.candidates).size>1));
const national=load('reconciliation-national').national;
assert.equal(states.length,51);
for(const state of states){
 const reconciled=load('reconciliation-'+state);
 const eligibility=load('eligibility-facts-'+state);
 const clinical=load('clinical-linkage-'+state);
 const service=load('service-classification-'+state).byRoute;
 const data=load(state);
 for(const {ref} of data){
  const slug=ref.source+'/'+ref.id;
  const key=state+'/'+slug;
  assert.equal(ref.state,state);
  assert.ok(!routes.has(key),key);routes.add(key);
  const href=providerProfileHref(ref);
  const parsed=parseProviderProfileRef(new URLSearchParams(href).get('profile')!);
  assert.ok(parsed&&providerProfileHref(parsed)===href,key);
  urls.add(href);
  const id=routeIdentity(state,slug);
  if(id)supported.set(state+'/'+id,1+(supported.get(state+'/'+id)??0));
  else add('unsupportedIdentity',1);
  for(const obj of [reconciled.providers,clinical,eligibility,service])assert.ok(Object.hasOwn(obj,slug),key);
  const e=eligibility[slug];
  for(const field of ['namedMedicalRoles','resolvedMedicalRoles','namedLeadership','structuredClinicalMeasures','sourcedCurrentDeviceRows','datedInventoryObservationRows','medicareTransportNpis','medicaidPublishedNpis']){
    add(field,Array.isArray(e[field])?e[field].length>0:!!e[field]);
  }
  const s=service[slug];
  add('missingCareLevel',!s.clinical.length);
  add('missingTransport',!s.transport.length);
  add('missingOperations',!s.observations.length);
  add('conflictingScope',s.conflictingMedicalScope);
 }
 for(const [name,c] of Object.entries(reconciled.counts) as [string,Record<string,number>][]){
   const pending=c.geography_unresolved+c.identity_unresolved+c.ambiguous+c.identity_conflict+c.review_required;
   assert.equal(c.records,c.linked+c.excluded+c.duplicate+pending,state+' '+name);
   add('statePending',pending);
   add('stateObservations',c.records);
 }
}
// State rollups can overlap or omit evidence without a jurisdiction.
const scope=load('reconciliation-national').geographyScope.national;
for(const [key,c] of Object.entries(national) as [string,Record<string,number>][]){
 const open=c.geography_unresolved+c.identity_unresolved+c.ambiguous+c.identity_conflict+c.review_required;
 assert.equal(c.records,c.linked+c.excluded+c.duplicate+open,key);
 assert.equal(c.records,Object.values(scope[key]).reduce((n:number,x:any)=>n+x,0),key);
 add('nationalPending',open);
 add('nationalRecords',c.records);
 add('nationalLinked',c.linked);
 add('withoutStateOrRoute',scope[key].neither);
}
assert.equal(totals.nationalPending-totals.statePending,scope['organization-billing'].neither);
const fields=Object.entries(register.fields).flatMap(([t,keys])=>[...keys,...(register.supplements[t]??[])].map(k=>t+'.'+k));
assert.equal(new Set(fields).size,91);
assert.equal(routes.size,45581);
console.log(JSON.stringify({states:states.length,routes:routes.size,canonicalUrls:urls.size,uniqueStateKeys:supported.size,duplicateStateKeys:[...supported.values()].filter(n=>n>1).length,fields:fields.length,...totals},null,2));
