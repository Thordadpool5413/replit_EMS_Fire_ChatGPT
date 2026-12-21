import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPortfolioEquipmentPriority,portfolioEquipmentCoverage} from './portfolioEquipmentPriority';
import {portfolioVendorPenetration,portfolioVendorPenetrationByGeography} from './portfolioVendorPenetration';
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

test('geographic rollups match filtered calculation, preserve unknowns and expose the observed denominator separately',()=>{
 const snapshot=buildPortfolioEquipmentPriority([
 {...provider('a','FL','12009',[equipment('ZOLL'),equipment('Physio-Control'),equipment('ZOLL Medical Corporation')]),associatedCounties:[{fips:'12095',name:'Orange'}]},
 provider('b','FL','12009',[equipment('Philips',{brand:'ZOLL'}),equipment('Unrecognized',{brand:'ZOLL'})]),
 provider('c','FL','12095',[equipment(undefined,{brand:'Philips'}),equipment('ZOLL',{source:{label:'Future',date:'2027-01-01',url:'https://example.gov/future'}})]),
 provider('d','GA','13001',[equipment('ZOLL',{source:{label:'Invalid date',date:'2026-02-30',url:'https://example.gov/invalid'}})]),
 ]);
 const day='2026-12-12', geography=new Map([['12009','FL'],['12095','FL'],['12127','FL'],['13001','GA']]);
 const all=portfolioVendorPenetrationByGeography(snapshot,day,geography)!;
 const m=all.national.monitor;
 assert.equal(m.denominator,4);assert.equal(m.datedInServiceProfiles,3);
 assert.equal(m.recognizedMakerProfiles,2);assert.equal(m.unrecognizedMakerOnlyProfiles,1);assert.equal(m.mixedMakerProfiles,1);
 assert.deepEqual(m.vendors.map(v=>[v.name,v.percent,v.percentOfRecognizedMakerProfiles]).sort(),[['Philips',25,50],['Stryker / Physio-Control',25,50],['ZOLL',25,50]]);
 assert.deepEqual(all.counties['FL/12095'],portfolioVendorPenetration(snapshot,portfolioEquipmentCoverage(snapshot,'FL','FL/12095')!.providers,day));
 assert.equal(all.counties['FL/12127'].monitor.denominator,0);
 assert.deepEqual(all.counties['FL/12127'].monitor.vendors,[]);
 assert.equal(all.states.GA.monitor.withoutDatedInServiceProfiles,1);
 assert.throws(()=>portfolioVendorPenetrationByGeography(snapshot,day,new Map([['12009','GA'],['12095','FL'],['13001','GA']])),/county/);
 assert.throws(()=>portfolioVendorPenetration({...snapshot,providers:[...snapshot.providers,snapshot.providers[0]]},snapshot.population!,day),/duplicated/);
});
