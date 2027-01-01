import test from 'node:test';
import assert from 'node:assert/strict';
import {formatUsdCents,medicaidDiscoveryFacts,loadOrganizationBillingSource,medicareBillingShard,medicaidBillingShard,type OrganizationBillingReference,type RetainedMedicareEvidence} from './retainedOrganizationBilling';
import {medicareSnapshotDataset} from './cmsAmbulanceEvidence';

const npi='1234567893';
const medicare:RetainedMedicareEvidence={checked:'2026-11-26',dataset:medicareSnapshotDataset,codes:{A0427:'ALS emergency transport'},provider:['Synthetic organization','Example','FL','Ambulance',[['A0427','O',null,19,17,1200.75,600,450.25]]]};
const medicaid={'2023':[0,-125] as [number,number],'2024':[17,123456] as [number,number]};
const ref:OrganizationBillingReference={npi,medicare:{shard:medicareBillingShard(npi),dataset:medicare.dataset,checked:medicare.checked,rowCount:1},medicaid:{shard:medicaidBillingShard(npi),years:['2023','2024']}};

test('Medicare and Medicaid can load and settle independently without cross-source calls',async()=>{
 let resolveMedicare!:(v:RetainedMedicareEvidence)=>void;
 const pendingMedicare=new Promise<RetainedMedicareEvidence>(resolve=>{resolveMedicare=resolve;});
 const calls:string[]=[];
 const loaders={medicare:async(id:string)=>{calls.push('medicare/'+id);return pendingMedicare;},medicaid:async(id:string)=>{calls.push('medicaid/'+id);return medicaid;}};
 const pending=loadOrganizationBillingSource(ref,'medicare',loaders);
 const available=await loadOrganizationBillingSource(ref,'medicaid',loaders);
 assert.deepEqual(available,{npi,medicaid});
 assert.deepEqual(calls,['medicare/'+npi,'medicaid/'+npi]);
 resolveMedicare(medicare);
 assert.deepEqual(await pending,{npi,medicare});
});

test('an unavailable or incorrect payer edition cannot suppress the independent valid source',async()=>{
 const medicareFailure={medicare:async()=>{throw Error('Offline Medicare');},medicaid:async()=>medicaid};
 const outcomes=await Promise.allSettled([loadOrganizationBillingSource(ref,'medicare',medicareFailure),loadOrganizationBillingSource(ref,'medicaid',medicareFailure)]);
 assert.equal(outcomes[0].status,'rejected');
 assert.deepEqual(outcomes[1],{status:'fulfilled',value:{npi,medicaid}});
 const medicaidFailure={medicare:async()=>medicare,medicaid:async()=>({'2024':[17,123456] as [number,number]})};
 const reverse=await Promise.allSettled([loadOrganizationBillingSource(ref,'medicare',medicaidFailure),loadOrganizationBillingSource(ref,'medicaid',medicaidFailure)]);
 assert.deepEqual(reverse[0],{status:'fulfilled',value:{npi,medicare}});
 assert.equal(reverse[1].status,'rejected');
 await assert.rejects(loadOrganizationBillingSource(ref,'medicare',{...medicareFailure,medicare:async()=>({...medicare,checked:'2025-11-26'})}),/edition or record mismatch/);
});

test('each retry invokes only the requested payer, preserving exact signed cents and absent values',async()=>{
 let attempts=0;
 const loaders={medicare:async()=>{throw Error('Unexpected Medicare call');},medicaid:async()=>{if(++attempts===1)throw Error('Offline');return medicaid;}};
 await assert.rejects(loadOrganizationBillingSource(ref,'medicaid',loaders),/Offline/);
 assert.deepEqual(await loadOrganizationBillingSource(ref,'medicaid',loaders),{npi,medicaid});
 assert.equal(attempts,2);
 const noCalls={medicare:async()=>{throw Error('Unexpected fetch');},medicaid:async()=>{throw Error('Unexpected fetch');}};
 await assert.rejects(loadOrganizationBillingSource({...ref,npi:'0000000000'},'medicare',noCalls),/Invalid retained billing identity/);
 await assert.rejects(loadOrganizationBillingSource({...ref,medicaid:{...ref.medicaid!,shard:'data/medicaid/99.json'}},'medicaid',noCalls),/Invalid retained Medicaid reference/);
 await assert.rejects(loadOrganizationBillingSource({...ref,medicare:undefined},'medicare',noCalls),/Invalid retained Medicare reference/);
});

test('USD totals preserve signed cents and distinguish adjacent safe integer limits in Discovery',()=>{
 const cases=[
  [0,'$0.00'],[-1,'-$0.01'],[123400,'$1,234.00'],[9007199254740990,'$90,071,992,547,409.90'],
  [9007199254740991,'$90,071,992,547,409.91'],[-9007199254740991,'-$90,071,992,547,409.91']
 ] as const;
 for(const [cents,display] of cases){
  assert.equal(formatUsdCents(cents),display);
  const [fact]=medicaidDiscoveryFacts(npi,{'2024':[1,cents]});
  assert.ok(fact.detail.includes(' · '+display+' paid.'));
  assert.equal(fact.fields.find(f=>f.field==='paidCents')?.value,cents);
 }
 assert.equal(formatUsdCents(0,0),'$0');
 assert.equal(formatUsdCents(-1,0),'-$0.01');
 assert.equal(formatUsdCents(9007199254740990,0),'$90,071,992,547,409.9');
 assert.equal(formatUsdCents(9007199254740991,0),'$90,071,992,547,409.91');
 for(const invalid of [Number.MAX_SAFE_INTEGER+1,0.5,NaN,Infinity])assert.equal(formatUsdCents(invalid),'Unavailable');
});

test('Discovery receives original signed cents and zero claim lines, not provider revenue',()=>{
 const facts=medicaidDiscoveryFacts(npi,medicaid);
 assert.equal(facts.length,2);
 const f=facts.find(row=>row.source.date==='2023')!;
 const values=Object.fromEntries(f.fields.map(v=>[v.field,v.value]));
 assert.deepEqual(values,{npi,year:'2023',claimLines:0,paidCents:-125});
 assert.match(f.detail,/not operating-provider revenue or unique transports/);
 assert.deepEqual(medicaidDiscoveryFacts('0000000000',medicaid),[]);
});
