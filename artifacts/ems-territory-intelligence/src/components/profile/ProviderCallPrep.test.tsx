import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup as render} from 'react-dom/server';
import {providerCallPrep} from '../../services/providerCallPrep';
import type {CmsServiceEvidence} from '../../services/cmsAmbulanceEvidence';
import type {ProviderServiceClassification} from '../../services/providerServiceClassification';
import {ProviderCallPrep} from './ProviderCallPrep';

const ref={source:'registry' as const,state:'CT',id:'usfa:CT:99999'};
const npi='1234567890';
const source={label:'Roster',date:'2026-04-21',url:'https://example.org/report'};
const service:ProviderServiceClassification={clinical:['BLS'],transport:[],communityParamedicine:false,
 noMedicalReported:false,conflictingMedicalScope:false,observations:[{
  original:'Basic',source:source.label,date:source.date,url:source.url,basis:'ct-dph-psa',credentialId:'B-12',
 }]};
const edition={npi,reportingYear:2024,sourceUrl:source.url,status:'published-rows',rows:[
 {npi,hcpcs:'A0427',services:40,organizationName:'Municipal billing',placeOfService:'F'},
 {npi,hcpcs:'A0434',services:15,organizationName:'Municipal billing',placeOfService:'O'},
 {npi,hcpcs:'A0425',services:5000,organizationName:'Municipal billing',placeOfService:'O'},
 {npi:'9999999999',hcpcs:'A0429',services:10,organizationName:'Different agency',placeOfService:'O'},
]} as unknown as CmsServiceEvidence;
type Brief=Parameters<typeof providerCallPrep>[2];
const empty:Brief={contacts:[],billingContacts:[],publicActivity:[],awards:[],payments:[],medicare:[],evidence:undefined};
const b:Brief={...empty,medicare:[edition],payments:[
 {npi,years:{'2021':[9,1200],'2024':[87,103450]}},{npi:'9999999999',years:{'2024':[12,985000]}}],
 billingContacts:[{key:'NPI:'+npi,agency:'Billing agency',phone:'555-111-0000',state:'CT',
  label:'Directory',sourceUrl:source.url,date:source.date,billingOnly:true}]};

test('source scope, sparse payer years and phone placement survive the full call view',()=>{
 const plan=providerCallPrep(ref,service,b)!;
 assert.equal(plan.issue,'transport');
 assert.equal(plan.contact,undefined);
 assert.equal(plan.billing[0].linked,true);
 assert.equal(plan.billing[0].ALS,40);
 assert.equal(plan.billing[0].BLS,0);
 assert.deepEqual(plan.billing[0].medicaid,['2021','2024']);
 assert.deepEqual(plan.billing[0].paid,{year:'2024',lines:87,cents:103450});
 const html=render(<ProviderCallPrep plan={plan}/>);
 assert.match(html,/Municipal billing/);
 assert.match(html,/Who supplied ALS support/);
 assert.match(html,/specialty care transport/);
 assert.match(html,/A0434/);
 assert.equal(plan.billing[0].other[0].units,15);
 assert.match(html,/B-12/);
 assert.match(html,/\$1,034\.50/);
 assert.doesNotMatch(html,/555-111|tel:|Different agency|9,850|5,000/);
});

test('dated conflict keeps the operating directory and excludes unsafe links',()=>{
 const c={...b.billingContacts[0],key:'FDID:CT:99999',agency:'Fire office',phone:'(555) 111-0002',billingOnly:false as const,sourceUrl:'javascript:alert(1)'};
 const s={...service,noMedicalReported:true,clinical:[],observations:[{...service.observations[0],original:'NO MEDICAL',noMedical:true}]};
 const plan=providerCallPrep(ref,s,{...b,contacts:[{...c,key:'FDID:CT:99998',phone:'5550000003'},c]})!;
 assert.equal(plan.issue,'conflict');
 const html=render(<ProviderCallPrep plan={plan}/>);
 assert.match(html,/tel:5551110002/);
 assert.match(html,/NO MEDICAL/);
 assert.doesNotMatch(html,/javascript:|5550000003/);
 assert.equal(providerCallPrep(ref,undefined,b),undefined);
 assert.equal(providerCallPrep(ref,service,empty),undefined);
});

test('an aggregate outcome with no case counts keeps its cohort, bound and missing values',()=>{
 const plan=providerCallPrep(ref,service,{...empty,evidence:{registryKey:'FDID:CT:99999',registryName:'Fire office',
  quality:[{label:'Reported rate',source,value:10,format:'percent',reportedComparison:'<',reportingPeriod:'2025',
   clinicalObservation:{measureId:'1',scope:'provider',reporter:'Fire office',kind:'outcome',cohort:'All ages',numerator:null,denominator:null}}]}})!;
 assert.equal(plan.clinical?.value,'<10%');
 assert.deepEqual(plan.clinical?.missing,['outcome count','positive eligible case count']);
 assert.match(plan.ask,/children separately/);
 assert.match(render(<ProviderCallPrep plan={plan}/>),/All ages/);
});
