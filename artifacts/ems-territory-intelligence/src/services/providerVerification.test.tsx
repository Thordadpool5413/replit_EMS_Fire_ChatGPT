import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ProviderFieldChecks} from '../components/profile/ProviderFieldChecks';
import {makeContext} from './providerSourceContextCore';
import {checksFor,directoryChecks} from './providerVerification';
import type {DirectoryProvider} from './providerCatalog';
import {resolutionQuestion,equipmentFollowUp} from './relationshipResolution';
import {fieldAvailability,missingPaths} from './fieldPathCoverage';
import paths from './providerFieldDispositions.json';
import {sharedAddressCounty} from '../../build/retainedStreetCounty';
import type {SnapshotLocation} from './nationalLocationSnapshot';

const ref={state:'ME',source:'registry',id:'usfa:ME:12345'} as const;
const checks=(values={},county='01001')=>directoryChecks({ref,county,
 serviceClassification:{observations:[],clinical:[],transport:[],...values}} as unknown as DirectoryProvider);
test('unreported scope and out-of-state county produce questions only on the matching account',()=>{
 const context={...makeContext(ref,'?profile='+encodeURIComponent('ME/registry/usfa:ME:12345'),[]),directoryChecks:checks()};
 assert.deepEqual(checksFor(context,ref).map(c=>c.id),['designation','clinical','transport','county']);
 assert.deepEqual(context.observations,[]);
 const panel=(record:typeof context.provider.ref=ref)=>renderToStaticMarkup(<ProviderFieldChecks record={record} context={context} add={()=>{}}/>);
 assert.match(panel(),/Add clinical level question to TPS/);
 assert.equal(panel({...ref,id:'usfa:ME:22222'}),'');
 assert.deepEqual(checksFor({...context,directoryChecks:{...checks(),ref:{...ref,state:'WA'}}},ref),[]);
 assert.deepEqual(checks({noMedicalReported:true},'23001').items.map(c=>c.id),['medical']);
 assert.deepEqual(checks({conflictingMedicalScope:true,noMedicalReported:true},'23001').items.map(c=>c.id),['conflict']);
 assert.equal(checks({observations:[{}],clinical:['BLS'],transport:['Transport']},'23001').items.length,0);
});
test('do not turn suppliers or exclusions into provider assignments',()=>{
 const status='identity_unresolved';
 const contract={kind:'federal-contract'} as const;
 assert.equal(resolutionQuestion('funding-contract',{status,otherFundingObservation:contract} as Parameters<typeof resolutionQuestion>[1])?.step,'recipient');
 assert.equal(resolutionQuestion('other',{status,candidates:[{state:'ME',route:'r'}]})?.step,'compare');
 assert.equal(resolutionQuestion('other',{status:'linked'}),undefined);
 assert.deepEqual(equipmentFollowUp('excluded',['aed']),[]);
 assert.equal(equipmentFollowUp('contract-recipient',['aed','aed','cpr','monitor','ventilator']).length,5);
});
test('every audited empty path has a reason and observed values take precedence',()=>{
 const keys=Object.keys(paths);
 assert.equal(new Set(keys.map(k=>fieldAvailability(k).label)).size,6);
 assert.ok(keys.every(k=>fieldAvailability(k).label!=='Needs review'));
 assert.equal(fieldAvailability('constructor').label,'Needs review');
 const [id,field]=keys[0].split(':');
 assert.equal(missingPaths([{id,fields:[field]}],{},{[keys[0]]:1}).length,0);
});
test('registry county comparisons require a matching ZIP, site and unique in-state county',()=>{
 const address={state:'ME',city:'Town',street:'1 Maple Road',zip:'04000'};
 const common={state:'ME',status:'no-match',sourceDate:'2026-01-01',address};
 const subject={...common,key:'a',source:'NPPES'};
 const peer={...common,key:'b',source:'USFA',sourceCounty:'23001'};
 const placement=(records:unknown[])=>sharedAddressCounty('a','ME',new Map((records as SnapshotLocation[]).map(r=>[r.key,r])),new Map([['23001','ME']]),{'23001':'County'});
 assert.equal(placement([subject,peer])?.county,'23001');
 assert.equal(placement([subject,peer,{...peer,key:'c',sourceCounty:'23003'}]),undefined);
 for(const change of [{zip:''},{zip:'04001'},{city:'Other'},{street:'PO Box 2'}]){
  assert.equal(placement([{...subject,address:{...address,...change}},peer]),undefined);
 }
});
