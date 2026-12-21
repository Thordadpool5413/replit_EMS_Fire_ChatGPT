import test from 'node:test';
import assert from 'node:assert/strict';
import type {Agency} from '../types';
import {profileCmsLookupNpi,parseCmsServiceEvidence,loadPreferredCmsServiceEvidence,publishedCmsTransportUnits,cmsDiscoveryFacts,type CmsServiceEvidence,type CmsServiceRow} from './cmsAmbulanceEvidence';
test('valid recorded NPI can be queried without a state verification record',()=>{
 const a={id:'test',stateCode:'NY',npiNumber:'1003006180'} as Agency;
 assert.equal(profileCmsLookupNpi(a).npi,'1003006180');
 assert.equal(profileCmsLookupNpi({...a,npiNumber:'1234567890'}).npi,null);
 assert.throws(()=>parseCmsServiceEvidence({npi:a.npiNumber,rows:[]},a.npiNumber!));
});

test('unrelated state registry errors cannot gate the federal NPI lookup',()=>{
 const stateClaim={id:'state-legacy',sourceName:'State EMS',decision:'confirmed',sourceRecordId:'NY:0012',sourceUrl:'https://example.invalid',sourceFields:{stateCode:'NY'},matchBasis:'Legacy source',decidedAt:'2026-11-25T00:00:00Z'};
 const a={id:'test',stateCode:'NY',npiNumber:'1003006180',sourceRecordAssociations:[stateClaim]} as unknown as Agency;
 assert.equal(profileCmsLookupNpi(a).npi,'1003006180');
 const conflict={...stateClaim,id:'npi-legacy',sourceName:'NPPES'};
 assert.equal(profileCmsLookupNpi({...a,sourceRecordAssociations:[conflict]} as unknown as Agency).npi,null);
});

const npi='1003006180';
const sampleRow=(hcpcs:string,services:number|null,placeOfService:'F'|'O'='O'):CmsServiceRow=>({rowKey:npi+':'+hcpcs+':'+placeOfService,npi,organizationName:'Fixture billing organization',city:'Example',state:'NY',providerType:null,hcpcs,description:null,placeOfService,beneficiaries:0,services,beneficiaryDayServices:null,averageSubmittedCharge:135.25,averageAllowedAmount:0,averageMedicarePayment:23.75});
const edition=(year:2023|2024=2024):CmsServiceEvidence=>({schemaVersion:1,npi,datasetVersion:'fixture',reportingYear:year,sourceUrl:'https://example.gov',queryUrl:'https://example.gov/query',retrievedAt:'2026-12-01T00:00:00Z',status:'published-rows',rows:[sampleRow('A0427',0)],endUserValidationRequired:true,operatingRelationshipEstablished:false,denialRateAvailable:false,totalClaimCountAvailable:false});
test('retained-first financial and discovery selection is independent of external availability',async()=>{
 let live=0,retained=0;
 const loaders={retained:async()=>{retained++;return edition();},live:async(_npi:string,_signal?:AbortSignal,year:2023|2024=2024)=>{live++;return edition(year);}};
 assert.equal((await loadPreferredCmsServiceEvidence(npi,undefined,2024,loaders)).reportingYear,2024);
 assert.equal(retained,1);assert.equal(live,0);
 assert.equal((await loadPreferredCmsServiceEvidence(npi,undefined,2023,loaders)).reportingYear,2023);
 assert.equal(retained,1);assert.equal(live,1);
 await loadPreferredCmsServiceEvidence(npi,undefined,2024,{...loaders,retained:async()=>{throw Error('unavailable');}});
 assert.equal(live,2);
 const c=new AbortController();c.abort();
 await assert.rejects(loadPreferredCmsServiceEvidence(npi,c.signal,2024,loaders));assert.equal(live,2);
});
test('published transport units independently exclude mileage, unreported values and treatment without transport',()=>{
 assert.equal(publishedCmsTransportUnits([sampleRow('A0427',15),sampleRow('A0429',5),sampleRow('A0427',2,'F'),sampleRow('A0425',1000),sampleRow('A0998',30),sampleRow('A0433',null)]),22);
 assert.equal(publishedCmsTransportUnits([sampleRow('A0427',0),sampleRow('A0425',1000)]),0);
 assert.equal(publishedCmsTransportUnits([sampleRow('A0427',null),sampleRow('A0425',1000)]),undefined);
 assert.equal(publishedCmsTransportUnits([]),undefined);
});
test('Discovery receives every original CMS numeric field and source scope, including explicit zero and unreported values',()=>{
 const [fact]=cmsDiscoveryFacts(edition());
 assert.match(fact.detail,/Published service units 0/);assert.match(fact.detail,/Beneficiaries \(this row\) 0/);
 assert.match(fact.detail,/Beneficiary-day services Not reported/);assert.match(fact.detail,/Average submitted charge 135.25 USD/);
 assert.match(fact.detail,/Average Medicare allowed 0 USD/);assert.match(fact.detail,/Average Medicare payment 23.75 USD/);
 assert.match(fact.detail,/Billing organization only/);assert.equal(fact.source.url,edition().queryUrl);
});

test('Discovery preserves typed Medicare values, native edition and billing limitations',()=>{
 const e=edition();
 const [fact]=cmsDiscoveryFacts(e);
 const data=Object.fromEntries(fact.fields.map(f=>[f.field,f.value]));
 assert.equal(data.npi,npi);
 assert.equal(data.datasetVersion,e.datasetVersion);
 assert.equal(data.services,0);
 assert.equal(data.averageAllowedAmount,0);
 assert.equal(data.operatingRelationshipEstablished,false);
 assert.equal(data.denialRateAvailable,false);
 assert.ok(!Object.hasOwn(data,'beneficiaryDayServices'));
 assert.deepEqual(cmsDiscoveryFacts({...e,rows:[{...e.rows[0],npi:'1234567893'}]}),[]);
});
