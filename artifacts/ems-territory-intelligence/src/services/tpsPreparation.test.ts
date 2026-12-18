import test from 'node:test';
import assert from 'node:assert/strict';
import {makeContext,type ProviderRef} from './providerSourceContextCore';
import {collectProductAccountEvidence} from './productAccountQualification';
import {appendTpsItem,tpsPreparation} from './tpsPreparation';

test('TPS is provider scoped and separates four product families',()=>{
 const ref:ProviderRef={state:'WA',source:'registry',id:'usfa:WA:12345'};
 const c=makeContext(ref,'?profile=WA/registry/usfa:WA:12345',[]);
 const context={...c,productAccountEvidence:collectProductAccountEvidence(c.observations)};
 const now=Date.parse('2026-12-09T12:00:00Z');
 assert.deepEqual(tpsPreparation(context,{...ref,id:'other'},now),[]);
 assert.deepEqual(tpsPreparation(undefined,ref,now),[]);
 const plans=tpsPreparation(context,ref,now);
 assert.deepEqual(plans.map(p=>p.family).sort(),['aed','cpr','monitor','ventilator']);
 for(const p of plans){
  assert.ok(p.roles.includes('Roles to verify'));
  assert.ok(p.action.includes('2026-12-09'));
  assert.ok(p.questions.every(q=>q.role&&q.question&&q.limitation));
 }
});
test('adding research preserves the original draft and prevents duplicate prompts',()=>{
 const initial='Confirmed by customer\nKeep this  spacing.';
 const once=appendTpsItem(initial,'  Confirm\nworkflow  ');
 assert.equal(once,initial+'\nConfirm workflow');
 assert.equal(appendTpsItem(once,'Confirm workflow'),once);
 assert.equal(appendTpsItem(initial,''),initial);
});
