import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPortfolioEquipmentPriority,portfolioEquipmentCoverage} from './portfolioEquipmentPriority';
import {portfolioVendorPenetration} from './portfolioVendorPenetration';
import type {ProviderEquipmentEvidence} from '../data/providerProfileEvidence';
const date='2026-12-01';
const equipment=(manufacturer?:string,patch:Partial<ProviderEquipmentEvidence>={}):ProviderEquipmentEvidence=>({category:'monitor',manufacturer,status:'In service reported',details:'Fixture',source:{label:'Fixture inventory',date,url:'https://example.gov/inventory'},...patch});
const provider=(id:string,state:string,fips:string,rows:ProviderEquipmentEvidence[])=>({ref:{state,source:'registry' as const,id:'usfa:'+state+':'+id},name:id,city:'Example',countyFips:fips,kind:'fire' as const,equipment:rows});
test('independent profile denominator, exact aliases, overlap, historical exclusion and county filter',()=>{
 const snapshot=buildPortfolioEquipmentPriority([
 {...provider('a','FL','12009',[equipment('ZOLL'),equipment('ZOLL Medical Corporation'),equipment('Physio-Control')]),associatedCounties:[{fips:'12095',name:'Orange'}]},
 provider('b','FL','12009',[equipment('Stryker',{status:'Purchase approved'})]),
 provider('c','FL','12095',[equipment(undefined,{model:'LIFEPAK 15',supplier:'Stryker'})]),
 provider('d','GA','13001',[equipment('Philips'),equipment('ZOLL',{source:{label:'Future',date:'2027-01-01',url:'https://example.gov/future'}})]),
 provider('e','GA','13001',[]),
 ]);
 const all=portfolioEquipmentCoverage(snapshot)!;
 const m=portfolioVendorPenetration(snapshot,all.providers,'2026-12-09')!.monitor;
 assert.deepEqual({denominator:m.denominator,dated:m.datedInServiceProfiles,recognized:m.recognizedMakerProfiles,unknown:m.unrecognizedMakerOnlyProfiles,unreported:m.withoutDatedInServiceProfiles,mixed:m.mixedMakerProfiles},{denominator:5,dated:3,recognized:2,unknown:1,unreported:2,mixed:1});
 assert.deepEqual(Object.fromEntries(m.vendors.map(v=>[v.name,[v.profiles,v.percent]])),{'Philips':[1,20],'Stryker / Physio-Control':[1,20],ZOLL:[1,20]});
 const county=portfolioEquipmentCoverage(snapshot,'FL','FL/12095')!;
 const c=portfolioVendorPenetration(snapshot,county.providers,'2026-12-09')!.monitor;
 assert.equal(c.denominator,2);assert.equal(c.vendors.find(v=>v.name==='ZOLL')?.percent,50);
 assert.equal(portfolioVendorPenetration(snapshot,[],'2026-12-09')!.monitor.vendors.length,0);
 assert.throws(()=>portfolioVendorPenetration(snapshot,[all.providers[0],all.providers[0]],'2026-12-09'));
});
