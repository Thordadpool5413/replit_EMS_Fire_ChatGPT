import assert from 'node:assert/strict';
import test from 'node:test';
import type {EquipmentCapitalProject,ProviderEquipmentEvidence} from '../data/providerProfileEvidence';
import {findProviderEvidenceByConfirmedKeys} from '../data/providerProfileEvidence';
import {buildCapitalProjects,capitalProjectFacts} from './equipmentCapitalPlanning';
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
