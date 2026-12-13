import test from 'node:test';
import assert from 'node:assert/strict';
import {equipmentTextMentions,recoverEquipmentReferences} from './equipmentSourceRecovery';
test('extract four independent categories, literal counts, exact source text and normalized model names',()=>{
 const source='Approved request for 3 Philips HeartStart FRx, 2 LIFEPAK 15, 1 LUCAS 3 and 4 HAMILTON-T1';
 const hits=equipmentTextMentions(source);
 assert.deepEqual(hits.map(h=>[h.family,h.quantity,h.model]),[['aed',3,'HeartStart FRx'],['monitor',2,'LIFEPAK 15'],['cpr',1,'LUCAS 3'],['ventilator',4,'HAMILTON-T1']]);
 for(const h of hits)assert.equal(source.slice(h.start,h.end),h.matchedText);
 assert.equal(recoverEquipmentReferences('purpose',source)?.sourceField,'purpose');
});
test('accessory and maintenance context is not a capital count; no device inferred from award amounts or ambiguous words',()=>{
 const hits=equipmentTextMentions('20 AED pads, maintenance for LIFEPAK 15; $900 AEDs; 2026 AEDs; Lucas County');
 assert.equal(hits.length,4);
 assert.equal(hits[0].context,'accessory, service or program reference');
 assert.equal(hits[1].context,'accessory, service or program reference');
 assert.ok(hits.every(h=>h.quantity===undefined));
 assert.deepEqual(equipmentTextMentions('Assistance to Firefighters Grants $10000; defibrillator; Lucas County'),[]);
});
test('model aliases do not collapse standalone AEDs into monitors',()=>{
 const hits=equipmentTextMentions('LIFEPAK 1000 and LIFEPAK 15 and Philips HeartStart MRx and HeartStart FRx');
 assert.deepEqual(hits.map(h=>h.family),['aed','monitor','monitor','aed']);
});

test('literal parenthesized count and repeated AED abbreviation in retained federal descriptions',()=>{
 const hits=equipmentTextMentions('THIS BPA CALL IS FOR THREE (3) AUTOMATIC EXTERNAL DEFIBRILLATOR (AED)');
 assert.equal(hits.length,1);assert.equal(hits[0].quantity,3);
 assert.equal(hits[0].matchedText,'AUTOMATIC EXTERNAL DEFIBRILLATOR');
 const program=equipmentTextMentions('AUTOMATIC EXTERNAL DEFIBRILLATOR (AED) MANAGEMENT PROGRAM');
 assert.equal(program.length,1);assert.equal(program[0].context,'accessory, service or program reference');
});

import {providerEquipmentTextReferences} from './equipmentSourceRecovery';
test('provider-linked grant and procurement mentions remain separate from structured installed equipment',()=>{
 const source={label:'Official procurement example',date:'2026-11-01',url:'https://example.gov/purchase'};
 const evidence={registryKey:'fixture',registryName:'Fixture',funding:[{title:'Grant for 3 AEDs',status:'Awarded' as const,basis:'Award only',source}],equipment:[{category:'monitor' as const,status:'In service reported' as const,details:'Dated observation',source}]};
 const entries=providerEquipmentTextReferences(evidence);
 assert.equal(entries.length,1);
 assert.equal(entries[0].status,'Awarded');
 assert.equal(entries[0].reference.mentions[0].quantity,3);
 assert.equal(evidence.equipment.length,1);
 assert.equal(evidence.equipment[0].category,'monitor');
});

test('retained grant and federal descriptions preserve explicit maker without inventing a model and flag modified battery descriptions',()=>{
 const vent=equipmentTextMentions('LifePak 35, Hamilton Ventilator')[1];
 assert.equal(vent.family,'ventilator');assert.equal(vent.manufacturer,'Hamilton Medical');assert.equal(vent.model,undefined);
 const battery=equipmentTextMentions('3 LIFEPAK CR2 LITHIUM 4-YEAR BATTERY, PN: 11141-000165')[0];
 assert.equal(battery.context,'accessory, service or program reference');assert.equal(battery.quantity,undefined);
});

test('source native suffix quantities, plural monitor and model variants are not fleet counts',()=>{
 for(const [text,quantity] of [['AED (4)',4],['Mechanical CPR (3)',3],['Lifepak 15 (2)',2]] as const){
  const hit=equipmentTextMentions(text)[0];assert.equal(hit.quantity,quantity);assert.equal(hit.quantityPosition,'after');
 }
 assert.equal(equipmentTextMentions('2 AED (4)')[0].quantity,undefined);
 assert.equal(equipmentTextMentions('LifePak 35s')[0].model,'LIFEPAK 35');
 assert.equal(equipmentTextMentions('Zoll X-Series Cardiac Monitor')[0].model,'X Series');
 assert.equal(equipmentTextMentions('2 LUCAS Chest Compression System')[0].quantity,2);
 assert.equal(equipmentTextMentions('LIFEPAK AEDs')[0].family,'aed');
});

test('original source field and contract period reach the provider research view without an inferred lifecycle date',()=>{
 const source={label:'Grant',date:'2026-11-01',url:'https://example.gov/source'};
 const evidence={registryKey:'fixture',registryName:'Fixture',funding:[{title:'Federal contract recipient',status:'Awarded' as const,basis:'Contractor',source,equipmentSource:{recordId:'native',field:'otherFundingObservation.record.description',text:'3 AEDs',role:'contract-recipient' as const}}]};
 const rows=providerEquipmentTextReferences(evidence);
 assert.equal(rows.length,1);assert.equal(rows[0].originalText,'3 AEDs');assert.equal(rows[0].role,'contract-recipient');assert.equal(rows[0].recordId,'native');
 assert.equal(rows[0].reference.mentions[0].quantity,3);
});

import {federalGrantEquipmentNarratives,federalContractEquipmentNarratives,federalAnnualEquipmentNarratives,providerEquipmentReferenceRows} from './equipmentSourceRecovery';
import type {FederalGrantDetail} from './retainedFederalGrantDetail';
import type {FederalGrantArchiveGroup} from './retainedFederalGrantArchive';
import type {RetainedFederalAwardDetail,AnnualContractObservation} from './retainedFederalAwardDetail';
test('federal native text preserves fields, original offsets, dates and recipient role separately from quantities',()=>{
 const grant={id:'ASST_NON_fixture',awardNumber:'award-1',description:'2 AEDs',sourceUrl:'https://example.gov/grant',observedOn:'2026-12-01'} as FederalGrantDetail;
 const archive={awardNumber:'award-1',archive:{url:'https://example.gov/archive',member:'FY25.csv',publishedOn:'2026-01-01'},rows:[{sourceId:'native-1',nativeObservationKey:'transaction-1',sourceRow:17,values:{action_date:'2025-02-03',transaction_description:'3 LUCAS 3',prime_award_base_transaction_description:'2 AEDs'}}]} as unknown as FederalGrantArchiveGroup;
 const entries=federalGrantEquipmentNarratives(grant,archive);
 assert.equal(entries.length,3);
 assert.equal(entries[1].recordId,'transaction-1');assert.equal(entries[1].source.date,'2025-02-03');
 assert.equal(entries[1].reference.mentions[0].quantity,3);
 for(const entry of entries){
  assert.equal(entry.role,'grant-recipient');
  for(const mention of entry.reference.mentions)assert.equal(entry.originalText.slice(mention.start,mention.end),mention.matchedText);
 }
 const funding={registryKey:'fixture',registryName:'Fixture',funding:[{title:'FEMA award',status:'Awarded' as const,basis:'Award only',source:{label:'FEMA',date:'2026-01-01',url:'https://example.gov/fema'},federalGrantDetail:grant,federalGrantArchive:archive}]};
 const projected=providerEquipmentReferenceRows(funding);
 assert.equal(projected.length,3);assert.ok(projected.every(r=>r.role==='grant-recipient'));
 assert.equal('equipment' in funding,false);
});
test('contract history and archive are available without a provider but conflicting historical names are withheld from provider context',()=>{
 const annual={awardId:'CONT_AWD_fixture',nativeTransactionKey:'annual-1',fiscalYear:2025,recipientContext:'historical_or_conflicting_name',source:{fileUrl:'https://example.gov/csv',member:'FY25.csv',csvLine:7},values:{transaction_description:'LIFEPAK 15',action_date:'2025-03-04'}} as unknown as AnnualContractObservation;
 const record={id:'CONT_AWD_fixture',observedOn:'2026-12-01',sourceUrl:'https://example.gov/contract',fields:{description:'2 AEDs'},transactionHistory:{endpoint:'https://example.gov/actions',rows:[{id:'CONT_TX_fixture',actionDate:'2026-01-01',description:'4 HAMILTON-T1'}]},annualObservations:[annual]} as unknown as RetainedFederalAwardDetail;
 assert.equal(federalContractEquipmentNarratives(record).length,3);
 const bound=federalContractEquipmentNarratives(record,true);
 assert.equal(bound.length,2);assert.ok(bound.every(r=>r.role==='contract-recipient'));
 assert.equal(federalAnnualEquipmentNarratives([annual],true).length,0);
 assert.equal(federalAnnualEquipmentNarratives([annual])[0].recordId,'annual-1');
 assert.equal(bound[1].reference.mentions[0].quantity,4);
});

test('retains literal quantities before qualified ventilator descriptions without inferring inventory',()=>{
 const source='5 Mechanical Ventilators; 2 Portable Ventilators';
 const hits=equipmentTextMentions(source);
 assert.deepEqual(hits.map(h=>[h.family,h.quantity]),[['ventilator',5],['ventilator',2]]);
 for(const hit of hits)assert.equal(source.slice(hit.start,hit.end),hit.matchedText);
});

test('distinct original assistance transactions cannot collapse into a shared award narrative identity',()=>{
 const archive={awardNumber:'award-1',archive:{url:'https://example.gov/archive',member:'FY25.csv',publishedOn:'2026-01-01'},rows:[
 {sourceId:'same-award',nativeObservationKey:'action-a',sourceRow:17,values:{action_date:'2025-02-03',transaction_description:'2 AEDs'}},
 {sourceId:'same-award',nativeObservationKey:'action-b',sourceRow:18,values:{action_date:'2025-02-04',transaction_description:'2 AEDs'}}
 ]} as unknown as FederalGrantArchiveGroup;
 const result=federalGrantEquipmentNarratives(undefined,archive);
 assert.deepEqual(result.map(r=>r.recordId),['action-a','action-b']);
 assert.equal(new Set(result.map(r=>r.key)).size,2);
});

test('manufacturer-qualified CPR model retains exact literal quantity and refuses ancillary counts',()=>{
 const native='1 Stryker LUCAS3 CPR Device';
 const hits=equipmentTextMentions(native);
 assert.equal(hits.length,1);
 assert.deepEqual([hits[0].family,hits[0].manufacturer,hits[0].model,hits[0].quantity],['cpr','Stryker','LUCAS 3',1]);
 assert.equal(native.slice(hits[0].start,hits[0].end),'Stryker LUCAS3');
 for(const text of ['2 Stryker LUCAS 3 pads','Maintenance for Stryker LUCAS 2','3 Stryker LUCAS 3 batteries','2026 Stryker LUCAS3','$900 Stryker LUCAS3','1 Stryker LUCAS3 (2)']){
  const [hit]=equipmentTextMentions(text);
  assert.ok(hit,text);
  assert.equal(hit.quantity,undefined,text);
  assert.equal(text.slice(hit.start,hit.end),hit.matchedText,text);
 }
});

test('recover original Virginia LIFEPAK 35 spacing and spelling variants without treating award text as inventory',()=>{
 for(const [native,count,match] of [
  ['2 Stryker Life Pak 35',2,'Stryker Life Pak 35'],
  ['3 Stryker Lifepack 35',3,'Stryker Lifepack 35']
 ] as const){
  const mentions=equipmentTextMentions(native);
  assert.equal(mentions.length,1);
  const [m]=mentions;
  assert.deepEqual([m.family,m.manufacturer,m.model,m.quantity],['monitor','Stryker / Physio-Control','LIFEPAK 35',count]);
  assert.equal(m.matchedText,match);
  assert.equal(native.slice(m.start,m.end),match);
 }
 const [battery]=equipmentTextMentions('3 Stryker Life Pak 35 batteries');
 assert.equal(battery.context,'accessory, service or program reference');
 assert.equal(battery.quantity,undefined);
});
