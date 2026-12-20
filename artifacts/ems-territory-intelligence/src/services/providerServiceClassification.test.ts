import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {classifyProviderServices,matchesProviderService,mergeReportedCredentialServices,validateProviderServiceClassification} from './providerServiceClassification';
import {floridaRegistryIdentity,validateFloridaRoster} from './floridaEmsRoster';
import {massachusettsRegistryIdentity,validateMassachusettsRoster} from './massachusettsEmsRoster';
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
 assert.equal(m.providers,4);assert.deepEqual(m.organization,{fire:0,ems:0,combined:4});assert.equal(m.pairs['ALS/Transport'],1);assert.equal(m.pairs['ALS/Nontransport'],1);assert.equal(m.pairs['BLS/Transport'],1);assert.equal(m.clinicalUnreported,2);assert.equal(m.noMedicalReported,2);assert.equal(m.noSourceClassification,1);assert.equal(m.conflictingMedicalScope,1);
 const geo=segmentationByGeography(rows);
 assert.equal(geo.counties['FL/12095'].providers,1);assert.equal(geo.states.FL.providers,4);assert.equal(geo.national.providers,4);
 assert.throws(()=>measureProviderSegmentation([a,a]));
});


test('retained Missouri ground and EMRA credentials preserve independent source-reported dimensions',()=>{
 const native=JSON.parse(readFileSync(new URL('../../../../research/clinical-intelligence/mo-operating-credentials-2026-12-02.json',import.meta.url),'utf8'));
 const fixture=(scope:'ground'|'emra')=>{const source=native.sources.find((s:{scope:string})=>s.scope===scope);const r=source.rows.find((r:{service_license_number:string})=>r.service_license_number===(scope==='ground'?'1015':'101'));assert.ok(r);return {credential:r.service_license_number,scope,classification:r.service_classification,organization:r.service_name,street:r.service_street_1,city:r.service_city,zip:r.service_postal_code,county:r.service_county,reportedState:r.service_state,sourceUrl:source.url};};
 const ground=fixture('ground'),emra=fixture('emra'),day=native.observedOn;
 const empty=classifyProviderServices([]),g=mergeReportedCredentialServices(empty,[ground],day),e=mergeReportedCredentialServices(empty,[emra],day);
 assert.deepEqual(g.transport,['Transport']);assert.deepEqual(g.clinical,[]);assert.equal(g.observations[0].credentialId,'1015');assert.equal(g.observations[0].date,day);
 assert.deepEqual(e.transport,[]);assert.deepEqual(e.clinical,[]);assert.equal(e.observations[0].original,'EMRA');
 const base=classifyProviderServices([],capabilities('ALS NO TRANSPORT'));
 const combined=mergeReportedCredentialServices(base,[ground,emra,ground],day);
 assert.deepEqual(combined.transport,['Transport','Nontransport']);assert.equal(combined.observations.length,3);assert.ok(!matchesProviderService(combined,'ALS','Transport'));assert.ok(matchesProviderService(combined,'ALS','Nontransport'));
 assert.deepEqual(mergeReportedCredentialServices(combined,[ground,emra],day),combined);
 for(const invalid of [{...ground,reportedState:'KS'},{...ground,scope:'air' as const},{...ground,classification:'ALS'},{...ground,sourceUrl:emra.sourceUrl}])assert.equal(mergeReportedCredentialServices(empty,[invalid],day),empty);
 assert.equal(mergeReportedCredentialServices(empty,[ground],'2026-02-30'),empty);
});

test('service geography edition validates independent organization, clinical, transport and county counts',async()=>{
 const {measureProviderSegmentation,validateServiceSegmentationEdition,serviceSegmentationForArea}=await import('./providerSegmentationCoverage');
 const rows=[{ref:{state:'FL',source:'registry' as const,id:'usfa:FL:123'},name:'Example Fire',city:'Example',kind:'fire' as const,countyFips:'12009',serviceClassification:classifyProviderServices([],capabilities('ALS NO TRANSPORT'))}];
 const summary=measureProviderSegmentation(rows);
 const edition={schemaVersion:2 as const,state:'FL',summary,counties:{'12009':summary}};
 assert.deepEqual(summary.organization,{fire:1,ems:0,combined:0});
 assert.equal(summary.clinical.ALS,1);assert.equal(summary.transport.Nontransport,1);assert.equal(summary.pairs['ALS/Transport'],0);
 assert.equal(serviceSegmentationForArea(validateServiceSegmentationEdition(edition,'FL'),'FL','12009'),summary);
 assert.equal(serviceSegmentationForArea(edition,'FL','12095'),undefined);
 assert.throws(()=>validateServiceSegmentationEdition({...edition,schemaVersion:1},'FL'));
 assert.throws(()=>validateServiceSegmentationEdition({...edition,summary:{...summary,organization:{fire:1,ems:1,combined:0}}},'FL'));
 assert.throws(()=>validateServiceSegmentationEdition({...edition,summary:{...summary,pairs:{...summary.pairs,'ALS/Transport':1}}},'FL'));
 assert.throws(()=>validateServiceSegmentationEdition({...edition,summary:{...summary,clinical:{ALS:1}}},'FL'));
 assert.throws(()=>validateServiceSegmentationEdition({...edition,counties:{'bad':summary}},'FL'));
 assert.throws(()=>validateServiceSegmentationEdition(edition,'GA'));
});

test('unavailable classification is not a reported unknown service designation',()=>{
 assert.equal(matchesProviderService(undefined,'all','all'),true);
 assert.equal(matchesProviderService(undefined,'unknown','all'),false);
 assert.equal(matchesProviderService(undefined,'all','unknown'),false);
 assert.equal(matchesProviderService(classifyProviderServices([]),'unknown','unknown'),true);
});

test('all retained Massachusetts ambulance licenses preserve dated transport scope, holding term conflicts',()=>{
 const roster=validateMassachusettsRoster(JSON.parse(readFileSync(new URL('../../public/registry/state-ems/MA.json',import.meta.url),'utf8')));
 let delivered=0,held=0;
 for(const row of roster.records){
  const identity=massachusettsRegistryIdentity(roster,row);
  const record:PublicProviderProfile={name:row.name,kind:'EMS organization',state:'Massachusetts',stateCode:'MA',identity,
    identifier:'State EMS license '+row.identifier,registryKey:'STATE-EMS:MA:license:'+row.identifier,
    source:{name:roster.sourceName,url:roster.sourceUrl,date:roster.sourceDate}};
  const classification=classifyProviderServices([record]);
  const original=classification.observations.find(o=>o.basis==='ma-ambulance-license-scope');
  const eligible=row.issuedAt<=roster.sourceDate&&roster.sourceDate<=row.expiresAt;
  assert.equal(Boolean(original),eligible,row.identifier);
  assert.deepEqual(validateProviderServiceClassification(classification),classification);
  if(eligible){
   delivered++;assert.deepEqual(original?.transport,['Transport']);assert.equal(original?.original,row.serviceLevel);
   assert.equal(original?.credentialId,row.identifier);assert.equal(original?.issued,row.issuedAt);assert.equal(original?.expires,row.expiresAt);
   assert.ok(original?.clinical?.every(level=>matchesProviderService(classification,level,'Transport')));
   assert.throws(()=>validateProviderServiceClassification({...classification,observations:[{...original,transport:['Nontransport']}]}));
  }else{held++;assert.deepEqual(classification.transport,[]);assert.ok(classification.clinical.length);}
  for(const bad of [{...record,registryKey:'STATE-EMS:MA:license:AMB-0000'},
    {...record,source:{...record.source,url:'https://example.org/roster'}},
    {...record,identity:{...identity,licenseStatus:'Expired'}}]){
   assert.ok(!classifyProviderServices([bad]).observations.some(o=>o.basis==='ma-ambulance-license-scope'));
  }
 }
 assert.equal(delivered,303);assert.equal(held,2);
});

test('Kentucky reported permits and transport scopes enter only the exact native identities',()=>{
 const roster=JSON.parse(readFileSync(new URL('../data/kentuckyEmsLicenses.json',import.meta.url),'utf8')) as {rows:string[][];exactNativeLinks:{key:string;licenseId:string}[]};
 assert.equal(roster.rows.length,229);assert.equal(new Set(roster.rows.map(r=>r[1])).size,229);
 assert.equal(roster.exactNativeLinks.length,24);
 for(const link of roster.exactNativeLinks){
  const row=roster.rows.find(r=>r[1]===link.licenseId)!;
  const source={name:link.key.startsWith('NPI:')?'CMS NPPES':'USFA Fire Department Registry',url:'https://example.org/source'};
  const rec:PublicProviderProfile={name:row[0],kind:'EMS organization',state:'Kentucky',stateCode:'KY',registryKey:link.key,identifier:link.key,source};
  const got=classifyProviderServices([rec]);
  assert.deepEqual(got.clinical,row[5].startsWith('ALS/BLS')?['BLS','ALS']:['BLS']);
  assert.deepEqual(got.transport,row[6].includes('without')?['Nontransport']:['Transport']);
  assert.equal(got.observations[0].credentialId,row[1]);assert.deepEqual(validateProviderServiceClassification(got),got);
  assert.equal(classifyProviderServices([{...rec,stateCode:'TN'}]).observations.length,0);
  assert.equal(classifyProviderServices([{...rec,source:{...source,name:'Unrelated source'}}]).observations.length,0);
  assert.equal(classifyProviderServices([{...rec,registryKey:'NPI:0000000000'}]).observations.length,0);
  assert.throws(()=>validateProviderServiceClassification({...got,observations:[{...got.observations[0],transport:['Air transport']}]}));
 }
});

test('Montana licenses classify exact links and WA/OR prices cannot establish capability',()=>{
 const native=JSON.parse(readFileSync(new URL('../data/stateNativeEmsRosters.json',import.meta.url),'utf8')) as {
  states:{
   MT:{rows:string[][];exactNativeLinks:{key:string;licenseId:string}[]};
   WA:{rows:[string,string,string[],string|null][]};
   OR:{rows:[string,string,string,string[],string|null][]};
  };
 };
 // MT
 assert.ok(native.states.MT.exactNativeLinks.length>0);
 const mtLink=native.states.MT.exactNativeLinks[0];
 const mtRec:PublicProviderProfile={name:'MT Fixture',kind:'EMS organization',state:'Montana',stateCode:'MT',registryKey:mtLink.key,identifier:mtLink.key,source:{name:'USFA Fire Department Registry',url:'https://example.org/mt'}};
 const mtGot=classifyProviderServices([mtRec]);
 assert.equal(mtGot.observations[0].basis,'mt-dphhs-license');
 assert.ok(mtGot.clinical.length>0&&mtGot.transport.length>0);
 assert.deepEqual(validateProviderServiceClassification(mtGot),mtGot);
 assert.equal(classifyProviderServices([{...mtRec,stateCode:'ID'}]).observations.length,0);
 assert.throws(()=>validateProviderServiceClassification({...mtGot,observations:[{...mtGot.observations[0],original:'Tampered'}]}));

 // WA
 const waRow=native.states.WA.rows[0];
 const waRec:PublicProviderProfile={name:waRow[1],kind:'EMS organization',state:'Washington',stateCode:'WA',registryKey:'NPI:'+waRow[0],identifier:'NPI '+waRow[0],source:{name:'CMS NPPES',url:'https://example.org/wa'}};
 const waGot=classifyProviderServices([waRec]);
 assert.deepEqual(waGot.observations,[]);
 assert.equal(classifyProviderServices([{...waRec,stateCode:'OR'}]).observations.length,0);

 // OR
 const orRow=native.states.OR.rows[0];
 const orRec:PublicProviderProfile={name:orRow[2],kind:'EMS organization',state:'Oregon',stateCode:'OR',registryKey:'NPI:'+orRow[0],identifier:'NPI '+orRow[0],source:{name:'CMS NPPES',url:'https://example.org/or'}};
 const orGot=classifyProviderServices([orRec]);
 assert.deepEqual(orGot.observations,[]);
 assert.equal(classifyProviderServices([{...orRec,source:{name:'Other',url:'https://example.org/or'}}]).observations.length,0);
});

test('Maine, Connecticut, North Dakota, Vermont, and Indiana native rosters classify exact identities and validate fail-closed',()=>{
 const native=JSON.parse(readFileSync(new URL('../data/stateNativeEmsRosters.json',import.meta.url),'utf8')) as {
  states:Record<'ME'|'CT'|'ND'|'VT'|'IN',{exactNativeLinks:{key:string;licenseId:string}[]}>;
 };
 const cases:[('ME'|'CT'|'ND'|'VT'|'IN'),string,string][]=[
  ['ME','Maine','me-ems-license'],
  ['CT','Connecticut','ct-dph-psa'],
  ['ND','North Dakota','nd-hhs-license'],
  ['VT','Vermont','vt-doh-license'],
  ['IN','Indiana','in-dhs-provider'],
 ];
 for(const [code,stateName,basis] of cases){
  const link=native.states[code].exactNativeLinks[0];
  assert.ok(link,`${code} should have exact native links`);
  const rec:PublicProviderProfile={name:`${code} Fixture`,kind:'EMS organization',state:stateName,stateCode:code,registryKey:link.key,identifier:link.key,source:{name:'USFA Fire Department Registry',url:'https://example.org/'+code.toLowerCase()}};
  const got=classifyProviderServices([rec]);
  assert.equal(got.observations.length,1);
  assert.equal(got.observations[0].basis,basis);
  assert.deepEqual(validateProviderServiceClassification(got),got);
  assert.equal(classifyProviderServices([{...rec,stateCode:'XX'}]).observations.length,0);
  assert.throws(()=>validateProviderServiceClassification({...got,observations:[{...got.observations[0],original:'Tampered'}]}));
  if(code==='VT'||code==='IN')assert.deepEqual(got.clinical,[]);
  if(code==='CT')assert.deepEqual(got.transport,[]);
 }
});

test('a retained operating name is specific to the NPI, reporting state and credential',async()=>{
 const {operatingName,rosterIdentity}=await import('./rosterOperatingNames');
 const {rosterServiceObservation}=await import('./providerServiceClassification');
 const ref={state:'ND',source:'registry',id:'nppes:1710047162'};
 const item=rosterServiceObservation('ND','150')!;
 assert.equal(operatingName(ref),'Jamestown Area Ambulance');
 assert.match(rosterIdentity(ref,item)!,/Jamestown Area Ambulance/);
 assert.equal(rosterIdentity({...ref,state:'MT'},item),undefined);
 assert.equal(rosterIdentity(ref,{...item,credentialId:'142'}),undefined);
 assert.deepEqual(item.clinical,['ALS']);
 assert.deepEqual(item.transport,['Transport']);
});
