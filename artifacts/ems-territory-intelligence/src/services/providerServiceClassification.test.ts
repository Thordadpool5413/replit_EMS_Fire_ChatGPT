import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {classifyProviderServices,matchesProviderService} from './providerServiceClassification';
import {floridaRegistryIdentity,validateFloridaRoster} from './floridaEmsRoster';
import type {PublicProviderProfile} from './publicProviderProfile';
import type {ProviderEvidence} from '../data/providerProfileEvidence';

const florida=validateFloridaRoster(JSON.parse(readFileSync(new URL('../../public/registry/state-ems/FL.json',import.meta.url),'utf8')));
function profile(name:string):PublicProviderProfile{
 const r=florida.records.find(r=>r.name===name)!;
 assert.ok(r,name);
 const identity=floridaRegistryIdentity(florida,r,new Map())!;
 assert.ok(identity);
 return {name,kind:'Fire department',state:'Florida',stateCode:'FL',identity,identifier:identity.identifier,source:{name:florida.sourceName,url:florida.sourceUrl,date:florida.sourceDate}};
}
const capabilities=(value:string):ProviderEvidence=>({registryKey:'NERIS:FD12345678',registryName:'Fixture',serviceCapabilities:[{label:'NERIS reported EMS capabilities',value,source:{label:'NERIS department directory',date:'2026-11-29',url:'https://example.gov/source'}}]});
test('original Florida license records distinguish ALS transport and ALS nontransport',()=>{
 const brevard=classifyProviderServices([profile('Brevard County Fire Rescue')]);
 const satellite=classifyProviderServices([profile('Satellite Beach Fire Department')]);
 assert.deepEqual(brevard.clinical,['ALS']);assert.deepEqual(brevard.transport,['Transport']);
 assert.deepEqual(satellite.clinical,['ALS']);assert.deepEqual(satellite.transport,['Nontransport']);
 assert.equal(brevard.observations[0].original,'ALS/T');
 assert.equal(satellite.observations[0].original,'ALS/N');
 assert.equal(brevard.observations[0].expires,'2028-12-11');
 assert.ok(matchesProviderService(brevard,'ALS','Transport'));
 assert.ok(!matchesProviderService(satellite,'ALS','Transport'));
});
test('multiple source-reported clinical levels and operating models do not invent pairings',()=>{
 const mixed=classifyProviderServices([],capabilities('ALS NO TRANSPORT, BLS TRANSPORT'));
 assert.deepEqual(mixed.clinical,['BLS','ALS']);assert.deepEqual(mixed.transport,['Transport','Nontransport']);
 assert.ok(matchesProviderService(mixed,'ALS','Nontransport'));
 assert.ok(matchesProviderService(mixed,'BLS','Transport'));
 assert.ok(!matchesProviderService(mixed,'ALS','Transport'));
 assert.ok(!mixed.conflictingMedicalScope);
});
test('unknown, explicit NERIS no medical and conflicting scope are distinct; air does not infer ALS',()=>{
 const unknown=classifyProviderServices([],undefined);
 assert.ok(matchesProviderService(unknown,'unknown','unknown'));assert.ok(!unknown.noMedicalReported);
 const noMedical=classifyProviderServices([],capabilities('NO MEDICAL'));
 assert.ok(noMedical.noMedicalReported);assert.equal(noMedical.transport.length,0);
 const air=classifyProviderServices([],capabilities('AERO TRANSPORT'));
 assert.ok(matchesProviderService(air,'unknown','Transport'));assert.ok(matchesProviderService(air,'unknown','Air transport'));
 assert.equal(air.clinical.length,0);
 const conflict=classifyProviderServices([profile('Satellite Beach Fire Department')],capabilities('NO MEDICAL'));
 assert.ok(conflict.conflictingMedicalScope);assert.ok(conflict.noMedicalReported);
 assert.ok(matchesProviderService(conflict,'ALS','Nontransport'));
});

test('segmentation counts observed pairs, no-medical, conflicts and unknown separately across overlapping geography',async()=>{
 const {measureProviderSegmentation,segmentationByGeography}=await import('./providerSegmentationCoverage');
 const fixture=(id:string,serviceClassification:ReturnType<typeof classifyProviderServices>)=>({ref:{state:'FL',source:'registry' as const,id:'usfa:FL:'+id},name:id,city:'Example',kind:'combined' as const,countyFips:'12009',serviceClassification});
 const a={...fixture('1',classifyProviderServices([],capabilities('ALS NO TRANSPORT, BLS TRANSPORT'))),associatedCounties:[{fips:'12095',name:'Orange'}]};
 const b=fixture('2',classifyProviderServices([],capabilities('NO MEDICAL')));
 const c=fixture('3',classifyProviderServices([],undefined));
 const d=fixture('4',classifyProviderServices([],capabilities('ALS TRANSPORT, NO MEDICAL')));
 const rows=[a,b,c,d],m=measureProviderSegmentation(rows);
 assert.equal(m.providers,4);assert.equal(m.pairs['ALS/Transport'],1);assert.equal(m.pairs['ALS/Nontransport'],1);assert.equal(m.pairs['BLS/Transport'],1);assert.equal(m.clinicalUnreported,2);assert.equal(m.noMedicalReported,2);assert.equal(m.noSourceClassification,1);assert.equal(m.conflictingMedicalScope,1);
 const geo=segmentationByGeography(rows);
 assert.equal(geo.counties['FL/12095'].providers,1);assert.equal(geo.states.FL.providers,4);assert.equal(geo.national.providers,4);
 assert.throws(()=>measureProviderSegmentation([a,a]));
});
