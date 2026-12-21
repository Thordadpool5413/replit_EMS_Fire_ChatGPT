import test from 'node:test';
import assert from 'node:assert/strict';
import retained from '../../../../research/financial-intelligence/municipal-monitor-purchasing-observations-2026-12-02.json' with { type: 'json' };
import type {ProviderEvidence,ProviderEquipmentEvidence} from '../data/providerProfileEvidence';
import {retainedMunicipalPurchasingRows,retainedMunicipalPurchasingSearchText} from './retainedMunicipalPurchasing.ts';

for(const original of retained.observations){
 const stage=original.status==='Proposed purchase'?'proposal' as const:'authorization' as const;
 const equipment:ProviderEquipmentEvidence={category:'monitor',manufacturer:original.manufacturer,model:original.model,
  quantity:original.quantity,status:original.status as ProviderEquipmentEvidence['status'],details:'Existing source observation',source:original.sources[0],
  assetContext:{scope:'department-allocation',quantityBasis:stage==='proposal'?'requested':'authorized',capitalProject:{
   projectId:'existing-project',sourceRecordId:'existing-source',relationship:'exact-project',stage,eventOn:original.eventDate,packageAmount:original.amount
  }}};
 const evidence:ProviderEvidence={registryKey:original.registryKey,registryName:original.registryName,equipment:[equipment]};
 test('original municipal record remains exact and nonadditive: '+original.transactionId,()=>{
  const rows=retainedMunicipalPurchasingRows(evidence);
  assert.deepEqual(rows,[{...original,observedOn:retained.observedOn,limitations:retained.limitations,linkedProjectId:'existing-project',linkedEquipmentSourceRecordId:'existing-source'}]);
  assert.ok(retainedMunicipalPurchasingSearchText(evidence).includes(original.transactionId));
  assert.deepEqual(retainedMunicipalPurchasingRows({...evidence,registryKey:'FDID:ZZ:OTHER'}),[]);
  assert.deepEqual(retainedMunicipalPurchasingRows({...evidence,equipment:[]}),[]);
  assert.deepEqual(retainedMunicipalPurchasingRows({...evidence,equipment:[equipment,equipment]}),[]);
  assert.deepEqual(retainedMunicipalPurchasingRows({...evidence,equipment:[{...equipment,source:{...equipment.source,date:'changed'}}]}),[]);
  assert.deepEqual(retainedMunicipalPurchasingRows({...evidence,equipment:[{...equipment,quantity:original.quantity+1}]}),[]);
  assert.deepEqual(retainedMunicipalPurchasingRows({...evidence,equipment:[{...equipment,status:'In service reported'}]}),[]);
  assert.equal(evidence.equipment?.length,1);
  assert.equal(evidence.procurement,undefined);
  assert.equal(evidence.funding,undefined);
 });
}
