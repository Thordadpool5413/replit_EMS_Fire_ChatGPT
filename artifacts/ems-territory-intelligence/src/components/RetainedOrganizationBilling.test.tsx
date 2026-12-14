import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {OrganizationBillingSourceFields} from './RetainedOrganizationBilling';
import {providerBillingSourceRecords,validateBillingReference,medicareBillingShard,medicaidBillingShard,type OrganizationBillingReference,type RetainedMedicareEvidence} from '../services/retainedOrganizationBilling';
import {medicareSnapshotDataset} from '../services/cmsAmbulanceEvidence';
const npi='1003006180';
const medicare:RetainedMedicareEvidence={dataset:medicareSnapshotDataset,checked:'2026-12-01',codes:{A0429:'BLS emergency'},provider:['Source organization','Example','FL','Ambulance Service Provider',[['A0429','O',null,0,1,12.3456,0,null]]]};
const medicaid={'2024':[0,12345] as [number,number]};
const ref:OrganizationBillingReference={npi,medicare:{shard:medicareBillingShard(npi),dataset:medicare.dataset,checked:medicare.checked,rowCount:1},medicaid:{shard:medicaidBillingShard(npi),years:['2024']}};
test('retained billing refs preserve source values and exact independent payer grain',()=>{
 const v=validateBillingReference(ref,medicare,medicaid);
 assert.deepEqual(v,{npi,medicare,medicaid});
 const html=renderToStaticMarkup(<OrganizationBillingSourceFields values={v}/>);
 assert.match(html,/BLS emergency/);
 assert.match(html,/<td>Not reported<\/td><td>0<\/td><td>1<\/td><td>12\.3456<\/td><td>0<\/td><td>Not reported<\/td>/);
 assert.match(html,/<th>2024<\/th><td>0<\/td><td>12345<\/td><td>\$123\.45<\/td>/);
 assert.match(html,/not individual physician claims/);assert.match(html,/No annual source address/);
});
test('bad source count, edition, path, annual keys and invalid numeric payloads fail closed',()=>{
 assert.throws(()=>validateBillingReference({...ref,medicare:{...ref.medicare!,rowCount:2}},medicare,medicaid));
 assert.throws(()=>validateBillingReference({...ref,medicare:{...ref.medicare!,checked:'wrong'}},medicare,medicaid));
 assert.throws(()=>validateBillingReference({...ref,medicaid:{...ref.medicaid!,shard:'wrong'}},medicare,medicaid));
 assert.throws(()=>validateBillingReference(ref,medicare,{'2023':[1,1]}));
 assert.throws(()=>validateBillingReference(ref,medicare,{'2024':[1,1.5]}));
 assert.throws(()=>validateBillingReference(ref,undefined,medicaid));
 const only=validateBillingReference({npi,medicaid:ref.medicaid},undefined,medicaid);
 assert.equal(only.medicare,undefined);
 assert.doesNotMatch(renderToStaticMarkup(<OrganizationBillingSourceFields values={only}/>),/Original Medicare Part B/);
});

test('direct provider claims require exact verified billing route membership; held candidates and shared source geography cannot attach',()=>{
 const route='registry/usfa:FL:1';
 const linked={id:npi,status:'linked',reason:'verified',sourceState:'GA',routes:[{state:'FL',route},{state:'GA',route:'registry/usfa:GA:2'}],billingReference:ref};
 const held={...linked,status:'identity_unresolved',routes:[],candidates:[{state:'FL',route}]};
 const wrong={...linked,routes:[{state:'FL',route:'registry/usfa:FL:2'}]};
 assert.deepEqual(providerBillingSourceRecords([linked,held,wrong],'FL',route),[linked]);
 assert.deepEqual(providerBillingSourceRecords([held,wrong],'FL',route),[]);
 assert.deepEqual(providerBillingSourceRecords([{...linked,id:'1234567890'}],'FL',route),[]);
});
