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
