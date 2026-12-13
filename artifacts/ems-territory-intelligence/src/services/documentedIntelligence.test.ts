import test from 'node:test';
import assert from 'node:assert/strict';
import type {Agency} from '../types';
import {createIntelligenceFact,equipmentObservationFacts,documentedContractExpiration,validIntelligenceFacts,type IntelligenceKind} from './documentedIntelligence';
import {agencyOpportunitySignals,buildOpportunityRadar} from './opportunityRadar';
import {equipmentPresence,matchesEquipmentFilter,parseEquipmentFilter,getRecordedEquipmentEntries} from '../utils/equipmentPresence';
import {buildEquipmentGeography} from '../utils/equipmentGeography';
const now=Date.parse('2026-11-24T12:00:00Z');
const agency={id:'a',name:'Test EMS',stateCode:'FL',county:'Bay',countyFips:'12005',installedFleet:{defibBrand:'ZOLL X Series'},competitorContract:{contractEndDate:'2027-02-28'}} as Agency;
const make=(kind:IntelligenceKind,value:string,extra:Partial<Parameters<typeof createIntelligenceFact>[1]>={})=>createIntelligenceFact(agency,{kind,value,sourceName:'Municipal records',sourceRecordId:'doc1',sourceUrl:'https://example.gov/records/doc1',documentDate:'2026-11-20',...extra},kind+value,now);
test('explicit agency evidence excludes category-only data, future documents, wrong geography and planned purchases',()=>{
 const fact=make('installed-monitor','LIFEPAK 15');
 assert.equal(equipmentObservationFacts(agency,now).length,0);
 assert.equal(equipmentObservationFacts({...agency,sourceFacts:[fact]},now).length,1);
 for(const invalid of [{...fact,basis:'calculated' as const},{...fact,geographicId:'other'},{...fact,geographicLevel:'county' as const},{...fact,intelligence:undefined},{...fact,sourceUrl:'https://example.gov/'},{...fact,intelligence:{...fact.intelligence,documentDate:'2027-01-01'}}])assert.equal(validIntelligenceFacts({...agency,sourceFacts:[invalid]},now).length,0);
 for(const value of ['Proposed LIFEPAK 15','No ZOLL devices','Previously used LIFEPAK 15','Retired LIFEPAK 15','LIFEPAK 15 out of service','Not recorded: ZOLL X Series'])assert.throws(()=>make('installed-monitor',value),/exact/);
 assert.throws(()=>make('contract-expiration','2027-02-31'),/exact/);
 assert.equal(validIntelligenceFacts({...agency,id:'fire-fl-12005-town',sourceFacts:[{...fact,geographicId:'fire-fl-12005-town'}]},now).length,0);
});
test('latest equipment inventory wins; contradictory documents do not imply a mixed fleet',()=>{
 const old=make('installed-monitor','ZOLL X Series',{documentDate:'2026-10-01'});
 const latest=make('installed-monitor','LIFEPAK 15');
 assert.deepEqual(equipmentObservationFacts({...agency,sourceFacts:[old,latest]},now).map(f=>f.value),['LIFEPAK 15']);
 const conflicting=make('installed-monitor','ZOLL X Series',{sourceRecordId:'doc2'});
 assert.equal(equipmentObservationFacts({...agency,sourceFacts:[latest,conflicting]},now).length,0);
 const sameDoc=make('installed-monitor','ZOLL X Series');
 assert.equal(equipmentObservationFacts({...agency,sourceFacts:[latest,sameDoc]},now).length,2);
 const oldOnly=make('installed-monitor','LIFEPAK 15',{documentDate:'2023-01-01'});
 assert.equal(equipmentObservationFacts({...agency,sourceFacts:[oldOnly]},now).length,0);
});
test('Radar includes dated facts, not raw contracts or inferred grants; closure overrides solicitation',()=>{
 const monitor=make('installed-monitor','LIFEPAK 15'),contract=make('contract-expiration','2027-02-28'),open=make('procurement-open','Monitor RFP',{dueDate:'2026-12-12',sourceRecordId:'RFP-9'}),grant=make('grant-awarded','Equipment grant');
 assert.equal(agencyOpportunitySignals(agency,now).length,0);
 const populated={...agency,sourceFacts:[monitor,contract,open,grant]};
 assert.deepEqual(agencyOpportunitySignals(populated,now).map(s=>s.kind).sort(),['competitor-equipment','contract-renewal','grant-award','open-procurement']);
 const closed=make('procurement-closed','RFP cancelled',{sourceRecordId:'RFP-9',documentDate:'2026-11-22'});
 assert(!agencyOpportunitySignals({...populated,sourceFacts:[...populated.sourceFacts,closed]},now).some(s=>s.kind==='open-procurement'));
 assert.equal(agencyOpportunitySignals({...agency,sourceFacts:[make('procurement-open','Old bid',{dueDate:'2026-11-21'})]},now).length,0);
 assert.equal(documentedContractExpiration({...agency,sourceFacts:[contract,make('contract-expiration','2027-03-15',{sourceRecordId:'doc2'})]},now),undefined);
 assert.equal(buildOpportunityRadar([populated,populated],'FL','all',now).signalAccounts,1);
 const conflict=buildOpportunityRadar([populated,{...populated,stateCode:'GA'}],'FL','all',now);
 assert.equal(conflict.conflictingAccounts,1);assert.equal(conflict.signals.length,0);
});
test('documented equipment filter and county composition use source observations rather than recorded brand fields',()=>{
 const actualNow=Date.now(),d=new Date(actualNow-1000).toISOString().slice(0,10);
 const fact=createIntelligenceFact(agency,{kind:'installed-monitor',value:'LIFEPAK 15',sourceName:'Inventory',sourceRecordId:'id',sourceUrl:'https://example.gov/inventory/1',documentDate:d},'fresh',actualNow-1000);
 const a={...agency,sourceFacts:[fact]};
 assert.equal(equipmentPresence(a,'monitors'),'zoll');assert.equal(equipmentPresence(a,'monitors','documented'),'competitor');
 assert.equal(equipmentPresence(agency,'monitors','documented'),'unknown');
 assert.equal(matchesEquipmentFilter(a,{presence:'competitor',family:'monitors',evidence:'documented'}),true);
 assert.equal(parseEquipmentFilter({presence:'all',family:'all',evidence:'documented'}).evidence,'documented');
 assert.equal(getRecordedEquipmentEntries(a,'monitors','documented')[0].sourceStatus,'documented-observation');
 const c=buildEquipmentGeography([a],[{code:'FL',state:'Florida'}],[{stateCode:'FL',countyFips:'12005',countyName:'Bay County'}],{presence:'all',family:'monitors',evidence:'documented'},{includeAgencyRecords:true}).byCounty['12005'];
 assert.equal(c.competitor,1);assert.equal(c.zoll,0);assert.equal(c.documentedEquipmentRecordCount,1);assert.equal(c.agencyRecords?.[0].equipmentRecords[0].product,'LIFEPAK 15');
});

test('saved provider AED document remains independent of existing monitor fleet and rejects planned inventory',()=>{
 const aed=make('installed-aed','Philips HeartStart FRx');
 const monitor=make('installed-monitor','ZOLL X Series');
 const a={...agency,sourceFacts:[aed,monitor]};
 assert.equal(aed.fieldKey,'aedFleet');
 assert.equal(equipmentObservationFacts(a,now).length,2);
 assert.equal(equipmentPresence(a,'aed','documented'),'competitor');
 assert.equal(equipmentPresence(a,'monitors','documented'),'zoll');
 assert.equal(equipmentPresence({...agency,sourceFacts:[monitor]},'aed','documented'),'unknown');
 assert.throws(()=>make('installed-aed','Proposed ZOLL AED Plus'),/exact/);
});
