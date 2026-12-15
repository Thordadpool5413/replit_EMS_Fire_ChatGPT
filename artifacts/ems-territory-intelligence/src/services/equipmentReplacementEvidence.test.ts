import assert from 'node:assert/strict';
import test from 'node:test';
import {findProviderEvidenceByConfirmedKeys} from '../data/providerProfileEvidence';
import {assetEvidenceFlags,replacementEvidence,manufacturerLifecycleContext} from './equipmentAssetLifecycle';
import type {ProviderEquipmentEvidence} from '../data/providerProfileEvidence';

const records=(key:string)=>findProviderEvidenceByConfirmedKeys([key])?.equipment??[];
test('retained Westbrook proposal and Pembroke authorization are distinct documentary signals, never active pipeline',()=>{
 const westbrook=records('FDID:ME:C0260').find(r=>r.status==='Proposed purchase')!;
 const pembroke=records('FDID:FL:10082').find(r=>r.model==='LIFEPAK 35')!;
 assert.equal(replacementEvidence(westbrook).signals[0]?.label,'Replacement proposal documented');
 assert.equal(replacementEvidence(westbrook).currentOpportunityVerified,false);
 // Odessa and Muskegon have explicit authorization for replacement, not just purchases.
 const odessa=records('FDID:TX:DZ704');
 assert.equal(odessa.filter(r=>replacementEvidence(r).signals.some(s=>s.label==='Replacement authorization documented')).length,2);
 assert.equal(assetEvidenceFlags(odessa).documentedReplacementAuthorization,true);
 const muskegon=records('FDID:MI:06110').find(r=>r.status==='Purchase approved')!;
 assert.equal(replacementEvidence(muskegon).hasDocumentedPlan,true);
 assert.equal(replacementEvidence(muskegon).currentOpportunityVerified,false);
 assert.equal(replacementEvidence(pembroke).signals[0]?.label,'Replacement authorization documented');
 assert.equal(replacementEvidence(pembroke).currentOpportunityVerified,false);
});
test('historic service and acquisition dates cannot establish open replacement opportunity',()=>{
 const orange=records('FDID:FL:07252').find(r=>r.serviceEnds==='2025-07-30')!;
 assert.deepEqual(replacementEvidence(orange).dates,[{label:'Warranty end reported',date:'2025-07-30'},{label:'Service end reported',date:'2025-07-30'}]);
 assert.equal(replacementEvidence(orange).currentOpportunityVerified,false);
 assert.equal(replacementEvidence(orange).hasDocumentedPlan,false);
 const normal=records('FDID:IL:MK332').find(r=>r.lastPurchasedOn==='2016')!;
 assert.deepEqual(replacementEvidence(normal).dates,[{label:'Purchase reported',date:'2016'}]);
 assert.equal(replacementEvidence(normal).currentOpportunityVerified,false);
 const flagler=records('FDID:FL:61091').find(r=>r.assetContext?.events?.some(e=>e.kind==='replacement-reported'));
 assert.ok(flagler);
 assert.equal(replacementEvidence(flagler).hasDocumentedPlan,false);
 assert.equal(replacementEvidence(flagler).signals[0]?.label,'Replacement reported historically');
 const generic:ProviderEquipmentEvidence={category:'monitor',status:'Purchase approved',details:'Approved new monitors',source:{label:'Example',date:'2026-01-01',url:'https://example.gov/record'},approvedOn:'2026-01-01'};
 assert.equal(replacementEvidence(generic).hasDocumentedPlan,false);
 const ended:ProviderEquipmentEvidence={...generic,status:'Service agreement',warrantyEnds:'2024',serviceEnds:'2025'};
 assert.equal(replacementEvidence(ended).hasDocumentedPlan,false);
 assert.equal(assetEvidenceFlags([ended]).datedWarrantyEnd,true);
});

test('manufacturer context requires exact named model and never derives provider age or end date',()=>{
 const orange=records('FDID:FL:07252').find(r=>r.model==='LIFEPAK 15')!;
 assert.equal(manufacturerLifecycleContext(orange)?.expectedLifeYears,8);
 assert.equal(manufacturerLifecycleContext({...orange,model:'LIFEPAK (specific model not stated)'}),undefined);
 assert.equal(manufacturerLifecycleContext({...orange,model:'LIFEPAK 35'}),undefined);
 assert.equal(manufacturerLifecycleContext({...orange,manufacturer:undefined,brand:undefined}),undefined);
 assert.equal(replacementEvidence(orange).currentOpportunityVerified,false);
});
