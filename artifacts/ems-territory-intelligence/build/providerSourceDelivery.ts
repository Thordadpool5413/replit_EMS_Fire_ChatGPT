import {hash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {mergeDiscoverySourceContext} from '../src/services/discoverySourceContextCore';
import {coachingWorkflowOptions} from '../src/services/fieldCoaching';
import {tpsPreparation} from '../src/services/tpsPreparation';
import {accountProductFamilies,productAccountPlans} from '../src/services/productAccountQualification';
import assert from 'node:assert/strict';
import {collectProductAccountEvidence,productWorkflowQuestions} from '../src/services/productAccountQualification';
import {makeContext,assertProjectionDelivery,sourceContextSummary,canonicalFields,type SourceContext,type Projection,type ProviderRef,routeKey} from '../src/services/providerSourceContextCore';
import {addFunctionalCounts,functionalDestinationCounts,type FunctionalDestinationCounts} from '../src/services/functionalSourceDestinations';
// Use the built-in Node implementation for catalog generation. Browser IDs use
// the portable implementation and must produce identical UTF-8 hex digests.
export const catalogSha256=(text:string)=>hash('sha256',text,'hex');
export type DeliverySummary=ReturnType<typeof sourceContextSummary>;
const physicianGroups=new Set(['physician-annual','physician-procedures','physician-measures','physician-scores']);
type Counts=DeliverySummary&{profiles:number};
const zero=():Counts=>({profiles:0,projectionRows:0,sourceRows:0,summaryRows:0,metadataRows:0,preparationItems:0,registeredFields:0,unmappedFields:0,sourceRevisions:0,contentFallbackRows:0,unavailable:0});
function accumulate(count:Counts,row:DeliverySummary){count.profiles++;for(const k of Object.keys(row) as (keyof DeliverySummary)[])count[k]+=row[k];}
export function receipt(c:SourceContext,p:Projection,includeValues=false){
 assertProjectionDelivery(c,[p]);
 const counts=sourceContextSummary(c);
 const expected=Object.values(p.counts.mapped).reduce((a,b)=>a+b,0);
 assert.equal(counts.registeredFields,expected,'Scalar field delivery conservation failed');
 // Preserve native physician ledger identifiers, without duplicating the underlying clinical values.
 const physicianSourceIds:Record<string,string[]>={};
 for(const o of c.observations){
  if(!physicianGroups.has(o.groupId))continue;
  const sourceId=o.fields.find(f=>f.field==='sourceId')?.value;
  assert.ok(typeof sourceId==='string'&&sourceId.length>0,'Missing physician source row identity');
  (physicianSourceIds[o.groupId]??=[]).push(sourceId);
 }
 for(const ids of Object.values(physicianSourceIds)){assert.equal(new Set(ids).size,ids.length,'Duplicate physician source row identity');ids.sort();}
 // Capture the exact projected award fields, rather than only the existence
 // of a provider route or a count of funding observations.
 const afgObservations:Record<string,Record<string,string|number|boolean>[]>={};
 const awardFields=new Set(['evidenceType','evidenceId','documentId','awardCode','recipient','amount','fiscalYear','source.url']);
 for(const o of c.observations){
  if(o.groupId!=='funding'&&o.groupId!=='retained-awards')continue;
  const id=o.fields.find(f=>f.field==='evidenceId')?.value;
  if(typeof id!=='string'||!id.startsWith('fema-afg:'))continue;
  const values=Object.fromEntries(o.fields.filter(f=>awardFields.has(f.field)).map(f=>[f.field,f.value]));
  (afgObservations[o.groupId]??=[]).push(values);
 }
 for(const rows of Object.values(afgObservations)){
  assert.equal(new Set(rows.map(r=>r.evidenceId)).size,rows.length,'Duplicate native FEMA award in projection');
  rows.sort((a,b)=>String(a.evidenceId).localeCompare(String(b.evidenceId)));
 }
 // Native contact receipt uses only already-public source keys, URLs and value
 // digests, not duplicate raw contact values or new private directory fields.
 const contactObservations:Record<string,{key:string;sourceUrl:string;scope:string;sourceRecordId:string;revisionId:string;associationId:string;observationId:string;fieldCount:number;fieldsDigest:string}[]>={};
 for(const o of c.observations){
  if(o.groupId!=='operating-contacts'&&o.groupId!=='billing-contacts')continue;
  const key=o.fields.find(f=>f.field==='key')?.value;
  assert.ok(typeof key==='string'&&o.identityBasis==='native'&&o.source.url,'Contact source locator or identity unavailable');
  (contactObservations[o.groupId]??=[]).push({key,sourceUrl:o.source.url,scope:o.scope,sourceRecordId:o.sourceRecordId,revisionId:o.revisionId,associationId:o.associationId,observationId:o.observationId,fieldCount:o.fields.length,fieldsDigest:catalogSha256(JSON.stringify(canonicalFields(o.fields)))});
 }
 for(const rows of Object.values(contactObservations)){
  assert.equal(new Set(rows.map(r=>r.key)).size,rows.length,'Duplicate retained contact observation');
  rows.sort((a,b)=>a.key.localeCompare(b.key));
 }
 // Preserve exact public Medicaid billing tuples with explicit source grain.
 // Do not convert cents or infer trips, revenue or a provider ownership relationship.
 const medicaidObservations=c.observations.filter(o=>o.groupId==='medicaid').map(o=>{
  const row=Object.fromEntries(o.fields.map(v=>[v.field,v.value]));
  assert.equal(o.scope,'billing-organization');
  assert.equal(o.identityBasis,'native');
  assert.equal(o.source.url,row.sourceUrl);
  assert.equal(o.source.date,row.year);
  assert.ok(typeof row.npi==='string'&&typeof row.year==='string'&&Number.isSafeInteger(row.claimLines)&&Number.isSafeInteger(row.paidCents));
  return {npi:row.npi,year:row.year,claimLines:row.claimLines,paidCents:row.paidCents,sourceUrl:row.sourceUrl,scope:o.scope};
 });
 assert.equal(new Set(medicaidObservations.map(r=>JSON.stringify([r.npi,r.year]))).size,medicaidObservations.length,'Duplicate Medicaid billing NPI/year');
 // Verify the actual shared preparation logic for each public provider,
 // without copying clinical values, personal details or additional raw data.
 const clinicianResearch:Record<string,{sourceId:string;roleIds:string[]}[]>={};
 // Independently compare the original dated, provider-scoped USFA counts by FDID.
 const usfaOperations:Record<string,string|number|boolean>[]=[];
 for(const o of c.observations){
  if(o.groupId!=='usfa-native-metrics')continue;
  assert.equal(o.scope,'provider');assert.equal(o.identityBasis,'native');
  usfaOperations.push(Object.fromEntries(o.fields.map(f=>[f.field,f.value])));
 }
 assert.equal(new Set(usfaOperations.map(v=>v.label)).size,usfaOperations.length,'Duplicate USFA metric');
 usfaOperations.sort((a,b)=>String(a.label).localeCompare(String(b.label)));
 const workflowResearch:Record<string,string[]>={};
 if(!includeValues){
  for(const e of collectProductAccountEvidence(c.observations)){
   const candidates=(e.clinicianContext??[]).map(({observation:o,roles})=>{
    const sourceId=o.fields.find(f=>f.field==='sourceId')?.value;
    const roleIds=[...new Set(roles.map(r=>r.fields.find(f=>f.field==='id')?.value))].sort();
    assert.ok(typeof sourceId==='string'&&roleIds.every(r=>typeof r==='string'));
    return {sourceId,roleIds:roleIds as string[]};
   }).sort((a,b)=>a.sourceId.localeCompare(b.sourceId));
   if(candidates.length)clinicianResearch[e.family]=candidates;
   const questions=productWorkflowQuestions(e);
   for(const q of questions){
    assert.ok(q.sources.length&&q.sources.every(o=>c.observations.some(r=>r.observationId===o.observationId)),'Workflow research must reference existing canonical observations');
   }
   if(questions.length)workflowResearch[e.family]=questions.map(q=>q.id).sort();
  }
 }
 // For documentary portfolio delivery, bind each original funding/procurement
 // record to its canonical registered field row before the separate report
 // projection. This receipt contains only typed digests, not duplicate values.
 const documentaryPurchasingSourceDigests=c.groups.some(g=>g.id==='equipment-document-references'&&g.rows.length)?Object.fromEntries(c.groups.filter(g=>g.id==='funding'||g.id==='procurement').map(g=>[g.id,g.rows.map(row=>catalogSha256(JSON.stringify(canonicalFields(row))))])):undefined;
 // Record the original projected operational values only for independently
 // reconciled public native department and incident families.
 const operationalNative:Record<string,Record<string,string|number|boolean>[]>={};
 for(const o of c.observations){
  if(!['neris-department-native','neris-native-metrics','nfirs-native-metrics'].includes(o.groupId))continue;
  assert.equal(o.scope,'provider');assert.equal(o.identityBasis,'native');
  const fields=Object.fromEntries(o.fields.filter(f=>f.field!=='context').map(f=>[f.field,f.value]));
  (operationalNative[o.groupId]??=[]).push(fields);
  if(o.groupId!=='neris-department-native'){
   const matches=c.observations.filter(r=>r.groupId==='operations'&&r.scope===o.scope&&r.identityBasis==='native'&&r.sourceRecordId===o.sourceRecordId&&r.revisionId===o.revisionId);
   assert.equal(matches.length,1,'Native incident row must also reach shared Operations');
   assert.deepEqual(canonicalFields(matches[0].fields),canonicalFields(o.fields));
  }
 }
 const functionalDestinations=functionalDestinationCounts(c.groups);
 assert.equal(Object.values(functionalDestinations).reduce((n,v)=>n+v[0],0),counts.projectionRows);
 assert.equal(Object.values(functionalDestinations).reduce((n,v)=>n+v[1],0),counts.registeredFields);
 return {counts,functionalDestinations,...(Object.keys(operationalNative).length?{operationalNative}:{}),...(documentaryPurchasingSourceDigests?{documentaryPurchasingSourceDigests}:{}),...(usfaOperations.length?{usfaOperations}:{}),...(Object.keys(clinicianResearch).length?{clinicianResearch}:{}),...(Object.keys(workflowResearch).length?{workflowResearch}:{}),...(medicaidObservations.length?{medicaidObservations}:{}),...(Object.keys(contactObservations).length?{contactObservations}:{}),...(Object.keys(afgObservations).length?{afgObservations}:{}),...(Object.keys(physicianSourceIds).length?{physicianSourceIds}:{}),groupRows:Object.fromEntries(c.groups.map(g=>[g.id,g.rows.length])),valueDigest:catalogSha256(JSON.stringify(c.observations.map(o=>[o.groupId,canonicalFields(o.fields)]))),...(includeValues?{rows:c.observations.map(o=>({groupId:o.groupId,sourceRecordId:o.sourceRecordId,associationId:o.associationId,observationId:o.observationId,revisionId:o.revisionId,scope:o.scope,fields:o.fields}))}:{})};
}
export type DeliveryReceipt=ReturnType<typeof receipt>;
export class SourceDeliveryCatalog{
 private readonly auditDir=process.env.ATLAS_COMMERCIAL_AUDIT;
 private readonly checked=new Set<string>();
 private readonly totals={profiles:0,plans:0,workflowQuestions:0,discoveryFields:0};
 private readonly fields=new Map<string,number>();
 private readonly now=Date.now();
 verifyCommercial(context:SourceContext){
  if(!this.auditDir)return;
  const ref=context.provider.ref,key=routeKey(ref);
  assert.ok(!this.checked.has(key),key);
  const plans=productAccountPlans(context,this.now);
  const discovery=mergeDiscoverySourceContext([],ref,context,this.now);
  const coaching=coachingWorkflowOptions(ref,context,this.now);
  const tps=tpsPreparation(context,ref,this.now);
  assert.deepEqual(plans.map(p=>p.family).sort(),[...accountProductFamilies].sort(),key);
  assert.equal(tps.length,plans.length,key);
  const delivered=new Map(discovery.map(f=>[f.sourceContext?.observationId,f.fields]));
  for(const o of context.observations){
   if(o.kind!=='observation'||o.scope==='source-edition'||o.scope==='unresolved')continue;
   assert.deepEqual(delivered.get(o.observationId),o.fields,key+' Discovery '+o.groupId);
   for(const f of o.fields){
    const name=o.groupId+'.'+f.field;
    this.fields.set(name,(this.fields.get(name)??0)+1);
    this.totals.discoveryFields++;
   }
  }
  for(const plan of plans){
   const card=tps.find(t=>t.family===plan.family);
   const label=key+' '+plan.family;
   assert.ok(card&&card.roles.includes(plan.roles)&&card.action.includes(plan.nextAction),label);
   assert.deepEqual(card.records.map(r=>r.id),[...plan.evidence.equipment,...plan.evidence.documents].map(o=>o.observationId),label+' equipment');
   assert.equal(card.projects.length,plan.projects.length,label+' purchasing assessments');
   for(const [i,{action}] of plan.projects.entries()){
    const {funding,remaining,sources}=action.q;
    const {detail,references}=card.projects[i];
    assert.deepEqual(references,sources.map(s=>[s.label,s.date,s.url].join(' · ')),label+' project sources');
    assert.ok(detail.includes(funding?'available funds '+funding.value+' USD as of '+funding.asOf:'Available funding unknown'),label+' funding');
    assert.ok(detail.includes(remaining?'remaining quantity '+remaining.value+' as of '+remaining.asOf:'Remaining quantity unknown'),label+' quantity');
   }
   assert.equal(card.questions.length,plan.workflowQuestions.length+plan.evidenceGaps.length,label);
   for(const q of plan.workflowQuestions){
    assert.ok(card.questions.some(t=>t.question===q.question&&t.role===q.role&&q.sources.every(s=>t.references.some(r=>r.endsWith(' · '+s.sourceRecordId)))),label+' TPS');
    assert.ok(coaching.some(c=>c.id===q.id&&c.question===q.question&&c.sources.length===q.sources.length&&c.sources.every((s,i)=>s.observationId===q.sources[i]?.observationId)),label+' coaching');
    if(plan.hasResearch)assert.ok(discovery.some(f=>f.researchFamily===plan.family&&f.workflowQuestion?.id===q.id&&f.workflowQuestion?.question===q.question),label+' Discovery');
    this.totals.workflowQuestions++;
   }
  }
  this.checked.add(key);this.totals.profiles++;this.totals.plans+=plans.length;
 }
 private functionalNational:FunctionalDestinationCounts={};private functionalStates:Record<string,FunctionalDestinationCounts>={};private functionalCounties:Record<string,FunctionalDestinationCounts>={};
 private national=zero();private states:Record<string,Counts>={};private state='';private providers:Record<string,DeliveryReceipt>={};private counties:Record<string,Counts>={};private seenRecords=new Set<string>();private seenRevisions=new Set<string>();
 constructor(private readonly family:'public'|'supplemental'){}
 start(state:string){assert.ok(!this.states[state]);this.state=state;this.states[state]=zero();this.functionalStates[state]={};this.functionalCounties={};this.providers={};this.counties={};}
 add(ref:ProviderRef,counties:string[],projection:Projection,unavailable:string[]=[],inspect?:(context:SourceContext)=>void){
  assert.equal(ref.state,this.state);const route=ref.source+'/'+ref.id;assert.ok(!Object.hasOwn(this.providers,route));
  const c=makeContext(ref,'?'+new URLSearchParams({profile:routeKey(ref)}).toString(),[projection],unavailable,catalogSha256),r=receipt(c,projection,this.family==='supplemental');
  inspect?.(c);
  this.providers[route]=r;accumulate(this.national,r.counts);accumulate(this.states[this.state],r.counts);
  addFunctionalCounts(this.functionalNational,r.functionalDestinations);addFunctionalCounts(this.functionalStates[this.state],r.functionalDestinations);
  for(const county of new Set(counties)){accumulate(this.counties[county]??=zero(),r.counts);addFunctionalCounts(this.functionalCounties[county]??={},r.functionalDestinations);}
  for(const o of c.observations)if(o.kind==='observation'){this.seenRecords.add(o.sourceRecordId);this.seenRevisions.add(o.revisionId);}
  return r;
 }
 async finish(write:(name:string,payload:string)=>Promise<void>){assert.equal(Object.keys(this.providers).length,this.states[this.state].profiles);await write('source-delivery-'+this.family+'-'+this.state+'.json',JSON.stringify({schemaVersion:1,state:this.state,scope:this.family,summary:this.states[this.state],counties:this.counties,functionalDestinations:{summary:this.functionalStates[this.state],counties:this.functionalCounties},providers:this.providers}));this.providers={};this.counties={};}
 async publish(write:(name:string,payload:string)=>Promise<void>){assert.equal(Object.values(this.states).reduce((n,s)=>n+s.profiles,0),this.national.profiles);if(this.auditDir){
   assert.equal(this.checked.size,this.national.profiles);
   mkdirSync(this.auditDir,{recursive:true});
   writeFileSync(join(this.auditDir,'commercial-'+this.family+'.json'),JSON.stringify({
    scope:'Separate projection, consumer functions only',asOf:this.now,...this.totals,
    discoveryByField:Object.fromEntries(this.fields),routes:[...this.checked].sort()
   }));
   console.log('Commercial verification',this.family,JSON.stringify(this.totals));
  }
  await write('source-delivery-'+this.family+'-national.json',JSON.stringify({schemaVersion:1,scope:this.family,national:this.national,states:this.states,functionalDestinations:{national:this.functionalNational,states:this.functionalStates},uniqueSourceRecordsWithinFamily:this.seenRecords.size,uniqueSourceRevisionsWithinFamily:this.seenRevisions.size,limitations:'Build receipt only. Provider/county associations are nonadditive across overlapping geographies; source-native values and actual rendered presentation require independent checks.'}));}
}
