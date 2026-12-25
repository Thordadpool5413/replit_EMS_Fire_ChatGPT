import test from 'node:test';
import assert from 'node:assert/strict';
import type {ProviderEvidence,ProviderFundingEvidence,ProviderProcurementEvidence} from '../data/providerProfileEvidence';
import {providerDocumentPurchaseReview} from './documentaryPurchaseReview';

const source={label:'Agency minutes',date:'2025-03-04',url:'https://example.gov/minutes'};
const funding:ProviderFundingEvidence={
  title:'AED and cardiac monitors',status:'Awarded',amount:1000,awardCode:'A1',awardCycle:'FY2025',
  recipient:'County district',amountBasis:'State share',basis:'Grant award',source,
};
const contract:ProviderProcurementEvidence={
  evidenceId:'C1',transactionId:'project-1',title:'AEDs and LIFEPAK 35',status:'Awarded',
  amount:1000,amountBasis:'Contract ceiling',supplier:'Contract vendor',details:'LIFEPAK 35 and AEDs',
  source,eventDate:'2025-02-03',retrievedOn:'2025-03-04',endsOn:'2027-02-02',
};
const provider:ProviderEvidence={registryKey:'FDID:ME:12345',registryName:'Test department'};

test('one original award with two products keeps its amount once and omits match, totals and revisions',()=>{
  const record={...funding,localMatch:500,projectTotal:1500,previousReports:[{amount:900,note:'Earlier',source}]};
  const result=providerDocumentPurchaseReview({...provider,funding:[record,{...record,title:'Fire engine'}]});
  assert.equal(result.length,1);
  assert.deepEqual(result[0].products,['AED','cardiac monitor']);
  assert.deepEqual([result[0].recipient,result[0].date,result[0].amount,result[0].amountBasis],['County district','FY2025',1000,'State share']);
  assert.equal(result[0].source,source);
  assert.match(result[0].request,/receiving log/);
  assert.match(result[0].question,/AED/);
});

test('retain one matching ceiling, distinct periods, a separate project and zero or reversed amounts',()=>{
  const same={...funding,transactionId:contract.transactionId};
  const entries=providerDocumentPurchaseReview({...provider,procurement:[contract],funding:[
    same,{...same,transactionId:'other'},
    {...same,status:'Reported expenditure',amount:0,source:{...source,date:'CY2025'},awardCycle:undefined},
    {...same,status:'De-obligation',amount:-10},
  ]});
  assert.deepEqual(entries.map(x=>x.amount),[1000,0,-10,1000]);
  assert.match(entries[1].question,/invoices/);
  assert.match(entries[2].question,/reduction/);
  assert.deepEqual(entries[3].products,['AED','LIFEPAK 35']);
  assert.equal(entries[3].supplier,contract.supplier);
  assert.equal(entries[3].recipient,undefined);
  assert.match(entries[3].request,/2027-02-02/);
});

test('skip records held for identity or contract review and keep structured device reviews separate',()=>{
  const state={...funding,evidenceId:'doc:row',equipmentSource:{
    role:'grant-recipient' as const,field:'stateEmsObservation.purpose',recordId:'doc:row',text:'AED',
  }};
  const review={providerKey:provider.registryKey,providerName:provider.registryName,recordId:'doc:row',
    reviewedOn:source.date,method:'Printed recipient',evidenceUrls:[source.url]};
  assert.deepEqual(providerDocumentPurchaseReview({...provider,funding:[
    state,{...state,identityReview:{...review,providerKey:'other'}},
    {...state,identityReview:{...review,recordId:'wrong'}},
    {...funding,supersededBy:['replacement']},{...funding,fundingStatus:'Held'},
    {...funding,equipmentSource:{...state.equipmentSource,field:'description',role:'contract-recipient'}},
  ]}),[]);
  assert.equal(providerDocumentPurchaseReview({...provider,funding:[{...state,identityReview:review}]}).length,1);
  assert.deepEqual(providerDocumentPurchaseReview({...provider,funding:[funding],
    equipment:[{category:'aed',status:'Documented historically',source,details:'Dated inventory'}]}),[]);
  assert.deepEqual(providerDocumentPurchaseReview(undefined),[]);
});

test('grant requests, accessory grants and budget approvals ask for different evidence',()=>{
  const rows=providerDocumentPurchaseReview({...provider,funding:[
    {...funding,title:'AED pads'}, {...funding,status:'Requested'},
    {...funding,title:'LUCAS device',status:'Approved',awardCycle:undefined,fiscalYear:2029},
  ]});
  assert.match(rows[0].request,/scope/);
  assert.match(rows[1].request,/Decision/);
  assert.match(rows[2].request,/Budget release/);
  assert.equal(rows[2].date,'FY2029');
  const [partial]=providerDocumentPurchaseReview({...provider,funding:[{...funding,fundingStatus:'Partial'}]});
  assert.match(partial.question,/partial award/);
});

test('exact native contractor describes service scope and awarding office, never a device allocation',()=>{
  const id='C1', retainedSourceId='usaspending:'+id;
  const fields={recipientName:'Contractor',awardingOffice:'Contracting office',description:'AED management program'};
  const detail={id,retainedSourceId,fields,relationship:'contract-recipient'} as ProviderFundingEvidence['federalAwardDetail'];
  const x:ProviderFundingEvidence={
    source,title:'Service award',status:'Awarded',basis:'Program',amount:23,federalAwardDetail:detail,
    equipmentSource:{field:'otherFundingObservation.record.description',recordId:retainedSourceId,text:'AED management program',role:'contract-recipient'},
  };
  const [result]=providerDocumentPurchaseReview({...provider,funding:[x]});
  assert.equal(result.award,id);
  assert.equal(result.recipient,'Contractor');
  assert.match(result.amountBasis,/Contracting office/);
  assert.match(result.status,/Contract recipient only/);
  assert.match(result.request,/Scope of work/);
  assert.deepEqual(providerDocumentPurchaseReview({...provider,funding:[{...x,
    federalAwardDetail:{...detail!,retainedSourceId:'other'}}]}),[]);
});
