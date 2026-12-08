import assert from 'node:assert/strict';
import test from 'node:test';
import {findProviderEvidenceByConfirmedKeys} from '../data/providerProfileEvidence';
import {assetEvidenceFlags,assetLifecycleObservations,equipmentQuantityLabel,stationAllocationMatches,completedAcquisitionYears,replacementEvidenceGaps} from './equipmentAssetLifecycle';
import {buildPortfolioEquipmentPriority,portfolioEquipmentCoverage} from './portfolioEquipmentPriority';
import type {EquipmentAssetAllocation,ProviderEquipmentEvidence,ProviderStation,ProviderEvidenceSource} from '../data/providerProfileEvidence';

const evidence=(key:string)=>findProviderEvidenceByConfirmedKeys([key])!;
test('retained Westbrook council packet preserves six historical monitors and two individually named apparatus, not eight devices',()=>{
 const rows=assetLifecycleObservations(evidence('FDID:ME:C0260'));
 const historical=rows.find(o=>o.row.status==='Documented historically')!;
 assert.equal(historical.row.quantity,6);
 assert.equal(historical.scope,'response-fleet');
 assert.deepEqual(historical.allocations.filter(a=>a.kind==='apparatus').map(a=>[a.label,a.quantity]),[['Engine 3',1],['Ladder 4',1]]);
 assert.ok(historical.allocations.every(a=>!a.stationNumber));
 assert.equal(rows.find(o=>o.row.status==='Proposed purchase')?.row.quantity,2);
 assert.equal(assetEvidenceFlags(rows.map(o=>o.row)).responseFleetInventory,true);
});
test('actual public-access and mixed-municipal reports do not count as response fleet inventory',()=>{
 for(const [key,count,scope] of [['FDID:MA:17049',42,'public-access'],['FDID:IL:KA191',142,'municipal-mixed']] as const){
  const rows=assetLifecycleObservations(evidence(key));
  assert.ok(rows.some(o=>o.row.quantity===count&&o.scope===scope));
  assert.equal(assetEvidenceFlags(rows.map(o=>o.row)).responseFleetInventory,false);
 }
 const carver=assetLifecycleObservations(evidence('FDID:MA:23052')).find(o=>o.row.model==='LIFEPAK 1000')!;
 assert.equal(carver.row.quantity,4);
 assert.deepEqual(carver.events.map(e=>e.kind),['allocated']);
 assert.equal(carver.allocations[0].quantity,4);
 const cache=assetLifecycleObservations(evidence('FDID:UT:05002')).find(o=>o.row.model==='AED Plus')!;
 assert.deepEqual(cache.events.map(e=>[e.kind,e.date]),[['ordered','2021'],['received','2022'],['paid','2022']]);
 assert.equal(cache.row.quantity,undefined);
 const cambria=assetLifecycleObservations(evidence('NPI:1710983929')).find(o=>o.scope==='leased-assets')!;
 assert.equal(cambria.row.quantity,4);assert.equal(cambria.quantityBasis,'leased-units');
 assert.deepEqual(cambria.events.map(e=>[e.kind,e.date]),[['lease-start','2020-06-30'],['right-to-use','2023-06-30']]);
});
test('station association requires explicitly reported exact station directory identity and rejects duplicates',()=>{
 const source:ProviderEvidenceSource={label:'Station directory',url:'https://example.gov/stations',date:'2026-01-01'};
 const station:ProviderStation={number:'3',name:'Station 3',address:'100 Example Road',category:'Department'};
 const directory={source,stations:[station]};
 const allocation:EquipmentAssetAllocation={kind:'station',label:'Station 3',stationNumber:'3',stationAddress:station.address,stationDirectoryUrl:source.url};
 assert.equal(stationAllocationMatches(allocation,station,source,[directory]),true);
 assert.equal(stationAllocationMatches({...allocation,kind:'apparatus',label:'Engine 3'},station,source,[directory]),false);
 assert.equal(stationAllocationMatches(allocation,station,{...source,url:'https://example.gov/other'},[directory]),false);
 assert.equal(stationAllocationMatches(allocation,station,source,[directory,directory]),false);
 assert.equal(stationAllocationMatches({...allocation,stationAddress:undefined},station,source,[directory]),false);
});
test('geographic coverage counts source-bearing providers, not inventory totals across scopes or counties',()=>{
 const row=(scope:'response-fleet'|'public-access',quantity:number):ProviderEquipmentEvidence=>({category:'aed',quantity,status:'In service reported',details:'Dated report',source:{label:'Report',date:'2025-01-01',url:'https://example.gov/report'},assetContext:{scope,quantityBasis:'dated-inventory'}});
 const provider=(id:string,rows:ProviderEquipmentEvidence[])=>({ref:{state:'FL',source:'registry' as const,id:'usfa:FL:'+id},name:'Example '+id,city:'Example',countyFips:'12009',countyName:'Brevard',kind:'fire' as const,equipment:rows});
 const snapshot=buildPortfolioEquipmentPriority([provider('100',[row('response-fleet',4),row('response-fleet',5)]),provider('200',[row('public-access',142)]),provider('300',[])]);
 const c=portfolioEquipmentCoverage(snapshot,'FL','FL/12009')!;
 assert.equal(c.providerCount,3);assert.equal(c.assetCoverage.aed.responseFleetInventory,1);assert.equal(c.assetCoverage.aed.publicAccessInventory,1);
 assert.equal(c.categories.aed.inServiceReported,2);
 assert.equal(equipmentQuantityLabel(row('public-access',142)),'142 · Dated reported inventory');
});

test('acquisition elapsed years preserve precision and never infer device age or intent',()=>{
 const row:ProviderEquipmentEvidence={category:'monitor',status:'Documented historically',details:'Historical report',source:{label:'Report',date:'2026-01-01',url:'https://example.gov/report'},acquiredOn:'2019-12-07'};
 assert.equal(completedAcquisitionYears(row,'2026-12-06'),6);
 assert.equal(completedAcquisitionYears(row,'2026-12-07'),7);
 for(const acquiredOn of ['2019','2019-12','2019-02-30','2027-01-01',''])assert.equal(completedAcquisitionYears({...row,acquiredOn},'2026-12-06'),undefined);
 const result=replacementEvidenceGaps(row,'2026-12-06');
 assert.equal(result.acquisitionYears,6);
 assert.ok(result.gaps.some(g=>g.includes('actual device age')));
 assert.ok(result.gaps.some(g=>g.includes('Replacement authorization')));
 assert.ok(result.gaps.some(g=>g.includes('station directory')));
 assert.ok(result.gaps.some(g=>g.includes('Apparatus')));
 assert.ok(!replacementEvidenceGaps({...row,serviceEnds:'2027-01-01'},'2026-12-06').gaps.some(g=>g.includes('Service agreement end')));
});
