import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {ProviderCallPrep} from '../components/profile/ProviderCallPrep';
import {providerCallPrep} from './providerCallPrep';
import {FLORIDA_EMS_ROSTER_URL} from './floridaEmsRoster';
import {MASSACHUSETTS_EMS_SOURCE_URL} from './massachusettsEmsRoster';
import type {PublicProviderProfile} from './publicProviderProfile';

type Brief=Parameters<typeof providerCallPrep>[2];
const empty:Brief={contacts:[],billingContacts:[],publicActivity:[],awards:[],payments:[],medicare:[],evidence:undefined};

function fixture(state:'FL'|'MA'){
 const fl=state==='FL',id=fl?'123456':'AMB-9999';
 const ref={source:'state-ems' as const,state,id};
 const provider={ref,name:'Sample Ambulance',city:'Sample',county:'',zip:'',kind:'ems' as const};
 const date='2026-11-23',phone='3215550183';
 const source={name:'State license roster',date,url:fl?FLORIDA_EMS_ROSTER_URL:MASSACHUSETTS_EMS_SOURCE_URL};
 const identity={sourceName:'State EMS' as const,sourceAuthority:source.name,identifierKind:'license' as const,
  name:provider.name,identifier:id,stateCode:state,headquartersState:state,sourceUrl:source.url,sourceDate:date,retrievedAt:date};
 const row:PublicProviderProfile={name:provider.name,kind:'EMS organization',state,stateCode:state,
  registryKey:'STATE-EMS:'+state+':license:'+id,source,identifier:'License '+id,identity,
  registryFields:fl?[]:[{label:'Service contact phone',value:phone}]};
 const fact={kind:'people' as const,label:'EMS license contact',source:source.name+' · '+date,
  value:'Roster contact',note:phone+' · info@example.org'};
 const brief:Brief={...empty,records:[row],facts:fl?[fact]:[]};
 const call=(patch:Partial<Brief>={})=>providerCallPrep(ref,undefined,{...brief,...patch},{provider})!;
 return {row,identity,phone,fact,call};
}

for(const state of ['FL','MA'] as const){
 test(state+' license phone is a dated fallback with no buyer designation',()=>{
  const {row,phone,call}=fixture(state);
  const plan=call(),html=renderToStaticMarkup(<ProviderCallPrep plan={plan}/>);
  assert.equal(plan.contact?.phone,phone);
  assert.equal(plan.contact?.name,row.name);
  assert.equal(plan.contact?.date,row.source.date);
  assert.equal(plan.contact?.url,row.source.url);
  assert.match(plan.contact!.role,/license/i);
  assert.ok(html.includes('tel:'+phone));
  assert.match(html,/Confirm the role and purchasing authority separately/);
  assert.doesNotMatch(html,/info@example.org/);
 });

 test(state+' rejects unbound records, source changes and duplicate licenses',()=>{
  const {row,identity,call}=fixture(state);
  for(const records of [
    [row,row],[{...row,registryKey:row.registryKey+'0'}],[{...row,stateCode:'OH'}],
    [{...row,identity:{...identity,identifier:'other'}}],[{...row,identity:undefined}],
    [{...row,source:{...row.source,date:'2026-10-31'}}],
    [{...row,source:{...row.source,url:'https://example.org'},identity:{...identity,sourceUrl:'https://example.org'}}],
  ])assert.equal(call({records}).contact,undefined);
 });

 test(state+' keeps an earlier expiry visible without treating the license as current',()=>{
  const {row,identity,call}=fixture(state);
  const plan=call({records:[{...row,identity:{...identity,licenseExpiresAt:'2026-01-12'}}]});
  assert.ok(plan.contact?.role.includes('License roster contact only'));
  assert.ok(plan.contact?.role.includes('Listed expiry 2026-01-12'));
  assert.doesNotMatch(plan.contact!.role,/current|active|buyer/i);
 });
}

test('never guesses a phone from a duplicate or mismatched source, an email or a trailing extension',()=>{
 const fl=fixture('FL'),ma=fixture('MA');
 for(const facts of [[fl.fact,fl.fact],[{...fl.fact,source:'Older edition'}],[{...fl.fact,note:'info@example.org'}],
   [{...fl.fact,note:'1234567890 ext. 123'}],[]])assert.equal(fl.call({facts}).contact,undefined);
 const field=ma.row.registryFields![0];
 for(const registryFields of [[field,field],[{...field,value:'3215550183100'}],[{...field,value:'0000000000'}],[]])
  assert.equal(ma.call({records:[{...ma.row,registryFields}]}).contact,undefined);
});

test('a retained operating contact takes precedence and a billing contact never substitutes',()=>{
 const {call,phone,row}=fixture('FL');
 const billingContacts=[{key:'NPI:1234567890',agency:'Payer office',phone:'3215550190',state:'FL',
  label:'Billing',sourceUrl:'https://example.org',date:'2026-10-01',billingOnly:true as const}];
 assert.equal(call({billingContacts}).contact?.phone,phone);
 const person={name:'Sample contact',phone:'3215550177',role:'Operations',source:{label:'Directory',date:'2026-04-03',url:'https://example.org'}};
 const plan=call({billingContacts,evidence:{registryKey:row.registryKey!,registryName:row.name,contacts:[person]}});
 assert.equal(plan.contact?.phone,person.phone);
});
