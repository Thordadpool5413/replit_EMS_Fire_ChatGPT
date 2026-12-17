import assert from 'node:assert/strict';
import test from 'node:test';
import type {EquipmentCapitalProject,ProviderEquipmentEvidence} from '../data/providerProfileEvidence';
import {findProviderEvidenceByConfirmedKeys} from '../data/providerProfileEvidence';
import {buildCapitalProjects,capitalProjectFacts,capitalObservationFields} from './equipmentCapitalPlanning';
import {assetEvidenceFlags,assetLifecycleObservations} from './equipmentAssetLifecycle';
import {projectPublicFields,type PublicBrief} from './publicFieldLineage';
import {makeContext,assertProjectionDelivery} from './providerSourceContextCore';
import {mergeDiscoverySourceContext,serializeDiscoveryCoachFacts} from './discoverySourceContextCore';
import {discoveryFacts} from './discoveryEvidence';
const today='2026-12-06';
const source={label:'Official synthetic test record',date:today,url:'https://example.gov/test'};
const row=(stage:EquipmentCapitalProject['stage'],eventOn:string,patch:Partial<EquipmentCapitalProject>={},category:ProviderEquipmentEvidence['category']='monitor'):ProviderEquipmentEvidence=>({category,status:'Proposed purchase',details:'Synthetic contract',source,assetContext:{scope:'department-allocation',quantityBasis:'requested',capitalProject:{projectId:'test-project',sourceRecordId:stage,relationship:'exact-project',stage,eventOn,...patch}}});
const state=(rows:ProviderEquipmentEvidence[])=>buildCapitalProjects(rows,today)[0]?.state;
test('fresh exact competitive notice only; stale, expired, restricted and invalid status never open',()=>{
 const notice=row('solicitation-open','2026-12-05',{procurementMethod:'competitive',noticeDeadline:'2027-01-01',officialStatusCheckedOn:today,scopeId:'line-1',noticeId:'BID-1',noticeStatus:'open',addendaCheckedOn:today,noticeStatusSourceUrl:'https://example.gov/notice',noticeAddendaSourceUrl:'https://example.gov/addenda',noticeAddendaBasis:'Synthetic verified addenda list'});
 assert.equal(state([notice]),'open-competitive-notice');
 assert.equal(state([row('solicitation-open','2026-12-05',{procurementMethod:'competitive',noticeDeadline:'2027-01-01',officialStatusCheckedOn:'2026-12-05'})]),'notice-status-review');
 assert.equal(state([row('solicitation-open','2026-12-05',{procurementMethod:'competitive',noticeDeadline:today,officialStatusCheckedOn:today})]),'notice-status-review');
 assert.equal(state([row('solicitation-open','2026-12-05',{procurementMethod:'sole-source',noticeDeadline:'2027-01-01',officialStatusCheckedOn:today})]),'restricted-procurement');
 assert.equal(state([notice,row('solicitation-open','2026-12-05',{sourceRecordId:'different-bid',procurementMethod:'competitive',noticeDeadline:'2027-01-01',officialStatusCheckedOn:today})]),'notice-status-review');
 assert.equal(state([row('solicitation-open','2026-02-30',{procurementMethod:'competitive',noticeDeadline:'2027-01-01',officialStatusCheckedOn:today})]),'conflicting-evidence');
});
test('invalid partial dates fail closed; supported partial dates are not promoted to exact dates',()=>{
 const terms={procurementMethod:'competitive' as const,noticeDeadline:'2027-01-01',officialStatusCheckedOn:today};
 for(const invalid of ['2026-00','2026-13','2026-2','2026-02-30','not-a-date']){
  assert.equal(state([row('solicitation-open',invalid,terms)]),'conflicting-evidence',invalid);
 }
 assert.equal(state([row('solicitation-open','2026-02',terms)]),'notice-status-review');
 assert.equal(state([row('authorization','2025')]),'authorization-followup');
});
test('award, order, delivery and deployment reconcile only exact project and category; related evidence is not closure',()=>{
 const proposal=row('proposal','2026-01-01');
 assert.equal(state([proposal,row('award','2026-02-01')]),'award-order-followup');
 assert.equal(state([proposal,row('ordered','2026-02')]),'award-order-followup');
 assert.equal(state([proposal,row('received','2026-03-01')]),'delivery-followup');
 assert.equal(state([proposal,row('deployed','2026-04-01')]),'completed');
 assert.equal(state([proposal,row('deployed','2026-04-01',{relationship:'program-context'})]),'related-deployment-review');
 assert.equal(state([proposal,row('cancelled','2026-04-01')]),'cancelled');
 assert.equal(state([proposal,row('cancelled','2026-04-01'),row('deployed','2026-03-01')]),'conflicting-evidence');
 assert.equal(state([proposal,row('deployed','2026-04-01'),row('proposal','2026-01-01',{},'cpr')]),'mixed-stage-review');
 assert.equal(buildCapitalProjects([proposal,row('deployed','2026-04-01',{projectId:'unrelated'})],today).length,2);
 assert.equal(state([proposal,row('deployed','2027-04-01')]),'proposal-review');
 assert.equal(state([{...proposal,source:{...source,url:'javascript:alert(1)'}}]),undefined);
});
test('retained provider projects preserve mixed scope, separate funding and current evidence limits',()=>{
 const records=(key:string)=>findProviderEvidenceByConfirmedKeys([key])!;
 const brown=records('FDID:TX:BV701'),p=buildCapitalProjects(brown.equipment??[],today)[0];
 assert.equal(p.state,'restricted-procurement');
 assert.deepEqual(p.observations.map(o=>o.project.stage),['proposal','authorization']);
 assert.equal(p.observations[1].equipment.quantity,20);assert.equal(p.activeCompetitiveNotice,false);
 assert.equal(p.replacementDocumented,false);
 const facts=capitalProjectFacts(brown.equipment??[],today);
 assert.ok(facts.every(f=>f.detail.includes('not verified open competition')));
 assert.ok(discoveryFacts(brown).some(f=>f.topic==='Capital planning'&&f.source.url.endsWith('/3664')));
 const flagler=buildCapitalProjects(records('FDID:FL:61091').equipment??[],today)[0];
 assert.equal(flagler.state,'related-deployment-review');
 const odessa=buildCapitalProjects(records('FDID:TX:DZ704').equipment??[],today)[0];
 assert.equal(odessa.scopes.length,2);assert.equal(odessa.replacementDocumented,true);
 assert.deepEqual(odessa.observations.map(o=>o.equipment.quantity).sort((a,b)=>Number(a)-Number(b)),[11,13]);
 assert.equal(odessa.activeCompetitiveNotice,false);
 const westbrook=buildCapitalProjects(records('FDID:ME:C0260').equipment??[],today)[0];
 assert.equal(westbrook.state,'proposal-review');assert.equal(westbrook.activeCompetitiveNotice,false);
});

test('Merced authorized acquisition delivers intended apparatus without inventing allocation, replacement or installed equipment',()=>{
 const evidence=findProviderEvidenceByConfirmedKeys(['FDID:CA:24030'])!;
 const project=buildCapitalProjects(evidence.equipment??[],today).find(p=>p.projectId==='merced-council-26-798')!;
 assert.ok(project);assert.equal(project.observations.length,1);
 const o=project.observations[0],r=o.equipment;
 assert.equal(r.model,'LIFEPAK 35');assert.equal(r.quantity,1);
 assert.equal(r.status,'Purchase approved');assert.equal(r.approvedOn,'2026-10-05');
 assert.equal(o.project.packageAmount,60000);assert.equal(o.project.purpose,'acquisition');
 assert.equal(o.project.intendedApparatus,'Truck 51');assert.match(o.project.fundingBasis??'',/Fund 2003/);
 assert.equal(o.project.procurementMethod,'cooperative');assert.equal(o.project.availableFundingAmount,undefined);
 assert.equal(project.state,'restricted-procurement');assert.equal(project.activeCompetitiveNotice,false);assert.equal(project.replacementDocumented,false);
 assert.deepEqual(assetLifecycleObservations({...evidence,equipment:[r]})[0].allocations,[]);
 assert.equal(assetEvidenceFlags([r]).namedApparatus,false);
 assert.equal(assetEvidenceFlags([r]).responseFleetInventory,false);
 assert.equal(r.lastPurchasedOn,undefined);assert.equal(r.paidOn,undefined);
 assert.ok(capitalObservationFields(o).some(([k,v])=>k==='Intended apparatus (not confirmed allocation)'&&v==='Truck 51'));
 const brief={payments:[],facts:[],evidence:{...evidence,equipment:[r]}} as unknown as PublicBrief;
 const p=projectPublicFields(brief);
 assert.equal(p.counts.mapped['equipment:assetContext.capitalProject.intendedApparatus'],1);
 assert.equal(p.counts.unmapped['equipment:assetContext.capitalProject.intendedApparatus'],undefined);
 const ref={state:'CA',source:'registry' as const,id:'usfa:CA:24030'};
 const context=makeContext(ref,'?profile='+encodeURIComponent('CA/registry/usfa:CA:24030'),[p]);
 assertProjectionDelivery(context,[p]);
 const observation=context.observations.find(v=>v.groupId==='equipment')!;
 assert.ok(observation.fields.some(v=>v.field==='assetContext.capitalProject.intendedApparatus'&&v.value==='Truck 51'));
 assert.match(observation.limitation,/not confirmed allocation, installation, current inventory/);assert.match(observation.question,/Truck 51/);
 const facts=mergeDiscoverySourceContext(discoveryFacts(evidence),ref,context);
 const serialized=serializeDiscoveryCoachFacts(facts,'What is the status of Truck 51?');
 assert.ok(serialized[0].includes('Truck 51'));assert.ok(serialized[0].includes('not confirmed allocation'));
 assert.ok(serialized.some(v=>v.includes('assetContext.capitalProject.intendedApparatus: Truck 51')));
 assert.ok(capitalProjectFacts([r],today)[0].detail.includes('Documented acquisition scope'));
});

test('ATLAS-017 through 020 retain exact historical source values without promoting response readiness',()=>{
 const day='2026-12-15', get=(key:string)=>findProviderEvidenceByConfirmedKeys([key])!;
 const project=(key:string,id:string)=>buildCapitalProjects(get(key).equipment??[],day).find(p=>p.projectId===id)!;
 const fdny=project('FDID:NY:31000','nyc-pin-05727Y0677'),notice=fdny.observations[0];
 assert.equal(notice.project.noticeId,'05727Y0677');
 assert.equal(notice.project.sourceRecordId,'20261112022');
 assert.equal(notice.project.noticeDeadline,'2026-11-30');
 assert.equal(notice.project.noticeDeadlineAt,'2026-11-30T19:00:00Z');
 assert.equal(notice.project.noticeStatus,'closed');
 assert.match(notice.project.limitation??'',/Archived/);
 assert.equal(notice.project.noticeSubmissionChannel,'PASSPort (EPIN 05727Y0677)');
 assert.equal(notice.equipment.quantity,undefined);
 assert.equal(fdny.activeCompetitiveNotice,false);
 assert.ok(capitalObservationFields(notice).some(([k,v])=>k==='noticeSubmissionChannel'&&v.includes('PASSPort')));
 const elgin=project('FDID:IL:KA191','elgin-aed-replacement-289199-2025');
 assert.deepEqual(elgin.observations.map(o=>o.project.stage),['proposal','authorization']);
 assert.equal(elgin.observations[0].project.availableFundingAmount,40000);
 assert.equal(elgin.observations[0].project.availableFundingAsOf,'2025-09-24');
 assert.match(elgin.observations[0].project.availableFundingBasis??'',/289199/);
 assert.equal(elgin.observations[1].project.packageAmount,35151);
 assert.equal(elgin.observations[1].project.availableFundingAmount,undefined);
 const orange=project('FDID:FL:07252','orange-county-m115372').observations[0].equipment;
 assert.equal(orange.warrantyEnds,'2025-07-30');
 assert.equal(orange.serviceEnds,'2025-07-30');
 const cases=[
  ['FDID:FL:07252','orange-county-m115372','authorization'],
  ['FDID:FL:52021','baker-county-2026-ems-monitor-grant-request','proposal'],
  ['FDID:MI:08205','dearborn-resolution-1-47-26','authorization'],
  ['FDID:TN:71333','cookeville-council-2026-03-19-6d','authorization'],
  ['FDID:TX:KZ601','borger-council-2025-02-04-lifepak35','authorization']
 ];
 for(const [key,id,stage] of cases){
  const p=project(key,id),o=p.observations.find(o=>o.project.stage===stage)!;
  assert.equal(o.project.procurementMethod,'sole-source',id);
  assert.equal(o.project.restrictionDisposition,'restricted',id);
  assert.ok(o.project.restrictionsCheckedOn!<day,id);
  assert.ok(o.project.restrictionsSourceUrl&&o.project.restrictionsBasis,id);
  assert.equal(p.activeCompetitiveNotice,false,id);
  assert.ok(capitalObservationFields(o).some(([k,v])=>k==='restrictionDisposition'&&v==='restricted'),id);
  const brief={payments:[],facts:[],evidence:{...get(key),equipment:[o.equipment]}} as unknown as PublicBrief;
  const projection=projectPublicFields(brief);
  assert.equal(projection.counts.mapped['equipment:assetContext.capitalProject.restrictionDisposition'],1,id);
  assert.equal(projection.counts.unmapped['equipment:assetContext.capitalProject.restrictionDisposition'],undefined,id);
 }
 const baker=project('FDID:FL:52021','baker-county-2026-ems-monitor-grant-request').observations[0];
 assert.equal(baker.equipment.status,'Proposed purchase');
 assert.equal(baker.equipment.assetContext?.quantityBasis,'requested');
});

test('Waterford and Teton source decisions preserve historical inventory, funding authority and distinct purchase stages',()=>{
 const day='2026-12-16',get=(key:string)=>findProviderEvidenceByConfirmedKeys([key])!;
 for(const [key,id,amount,qty,expectedState] of [
  ['FDID:MI:06342','waterford-board-2026-03-09-item-11-4',99382.20,5,'authorization-followup'],
  ['FDID:WY:39405','teton-bcc-2026-10-06-item-11',20366.29,1,'restricted-procurement']
 ] as const){
  const e=get(key);assert.ok(e,key);
  const p=buildCapitalProjects(e.equipment??[],day).find(p=>p.projectId===id)!;
  assert.ok(p,id);assert.equal(p.state,expectedState);assert.equal(p.activeCompetitiveNotice,false);
  const o=p.observations[0],r=o.equipment;
  assert.equal(r.quantity,qty);assert.equal(r.status,'Purchase approved');
  assert.equal(r.assetContext?.quantityBasis,'authorized');assert.equal(o.project.packageAmount,amount);
  assert.equal(o.project.availableFundingAmount,undefined);assert.equal(r.lastPurchasedOn,undefined);
  assert.equal(r.acquiredOn,undefined);assert.equal(r.paidOn,undefined);
  assert.equal(assetEvidenceFlags([r]).responseFleetInventory,false);
  assert.equal(assetEvidenceFlags([r]).namedApparatus,false);
  assert.equal(e.funding?.filter(f=>f.transactionId===id).length,1);
  assert.equal(e.procurement?.filter(f=>f.transactionId===id).length,1);
  assert.equal(e.funding?.find(f=>f.transactionId===id)?.amount,amount);
  assert.equal(e.procurement?.find(f=>f.transactionId===id)?.amount,amount);
  assert.ok(capitalObservationFields(o).some(([k,v])=>k==='Intended apparatus (not confirmed allocation)'&&v.includes('intended')||k==='Intended apparatus (not confirmed allocation)'&&v.includes('planned')));
  const brief={payments:[],facts:[],evidence:{...e,equipment:[r]}} as unknown as PublicBrief;
  const projection=projectPublicFields(brief);
  assert.equal(projection.counts.mapped['equipment:assetContext.capitalProject.intendedApparatus'],1);
  assert.equal(projection.counts.unmapped['equipment:assetContext.capitalProject.intendedApparatus'],undefined);
  assert.ok(discoveryFacts(e).some(f=>f.topic==='Capital planning'&&f.source.url===r.source.url));
 }
 const waterford=get('FDID:MI:06342'),old=waterford.equipment?.find(r=>r.source.url.includes('_03092026-1603')&&r.status==='In service reported')!;
 assert.equal(old.quantity,5);assert.equal(old.assetContext?.quantityBasis,'dated-inventory');
 assert.equal(assetEvidenceFlags([old]).responseFleetInventory,true);
 const wy=get('FDID:WY:39405'),existing=wy.equipment?.find(r=>r.source.url.includes('100611-Mechanical')&&r.status==='In service reported')!;
 assert.equal(existing.quantity,undefined);assert.equal(existing.assetContext?.quantityBasis,'unresolved');
 assert.equal(assetEvidenceFlags([existing]).responseFleetInventory,false);
});

test('Fresno budget reallocation and Redmond vendor quote are not paid funding, current inventory or active procurement',()=>{
 const get=(key:string)=>findProviderEvidenceByConfirmedKeys([key])!;
 const fresno=get('FDID:CA:10030'),f=fresno.funding?.find(f=>f.transactionId==='fresno-fy2026-motion-12')!;
 assert.ok(f);assert.equal(f.amount,20000);assert.equal(f.status,'Approved');assert.equal(f.fiscalYear,2026);
 assert.match(f.basis,/not an additional appropriation|Not an additional appropriation/);
 assert.equal(fresno.procurement?.some(r=>r.transactionId===f.transactionId)??false,false);
 const redmond=get('FDID:OR:00538'),id='redmond-board-2026-02-18-ems-equipment';
 const p=buildCapitalProjects(redmond.equipment??[],'2026-12-16').find(p=>p.projectId===id)!;
 assert.ok(p);assert.equal(p.activeCompetitiveNotice,false);
 assert.equal(p.observations.length,2);assert.deepEqual(p.scopes.map(s=>s.category),['cpr','monitor']);
 assert.deepEqual(p.observations.map(o=>o.equipment.quantity).sort((a,b)=>Number(a)-Number(b)),[3,9]);
 for(const {equipment:r,project} of p.observations){
  assert.equal(r.status,'Proposed purchase');assert.equal(r.assetContext?.quantityBasis,'requested');
  assert.equal(r.serviceEnds,undefined);assert.equal(r.warrantyEnds,undefined);
  assert.equal(project.packageAmount,574341);assert.equal(project.availableFundingAmount,undefined);
  assert.equal(assetEvidenceFlags([r]).responseFleetInventory,false);
 }
 assert.equal(redmond.funding?.find(f=>f.transactionId===id)?.amount,400000);
 assert.equal(redmond.funding?.find(f=>f.transactionId===id)?.status,'Requested');
 assert.equal(redmond.procurement?.some(r=>r.transactionId===id)??false,false);
});
