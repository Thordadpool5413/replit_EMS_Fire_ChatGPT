import {missingPaymentHistory} from './tpsPreparation';
import test from 'node:test';
import assert from 'node:assert/strict';
import {accountEvidenceReview,reviewGaps} from './accountEvidenceReview';
import type {SourceObservation,SourceContext,ProviderRef} from './providerSourceContextCore';

test('planning retains agency and payer scope, source limits and reported zeros',()=>{
 const ref:ProviderRef={source:'registry',state:'FL',id:'usfa:FL:12345'};
 const row=(groupId:string,scope:SourceObservation['scope'],id:string)=>({
  groupId,scope,kind:'observation',observationId:id,sourceRecordId:id,
  fields:[{field:'clinicalObservation.kind',value:'process',path:'clinicalObservation.kind'}],
  detail:'Reported 0%',question:'Which cohort?',limitation:'Only 2024',
  source:{label:'Report',date:'2024',url:'https://example.org/report'}
 } as SourceObservation);
 const clinical=row('quality','provider','clinical');
 const context={provider:{ref},observations:[clinical,clinical,row('quality','physician','physician'),
  row('quality','geography','regional'),row('medicaid','billing-organization','payer'),
  row('billingDenials','billing-organization','denial'),row('billing','provider','wrong-scope'),
  row('equipment','unresolved','candidate')]} as SourceContext;
 const items=accountEvidenceReview(context,ref);
 assert.deepEqual(items.map(i=>i.label),['Care process','Medicaid','Denials']);
 assert.ok(items.every(i=>i.draft.includes('Reported 0%')&&i.draft.includes('Only 2024')&&i.draft.includes(i.reference)));
 assert.deepEqual(accountEvidenceReview(context,{...ref,state:'OH'}),[]);
});

test('account preparation distinguishes historical sites, current operations and billing links',()=>{
 const ref:ProviderRef={source:'registry',state:'OH',id:'usfa:OH:12345'};
 const observation=(groupId:string,scope:SourceObservation['scope'],id:string):SourceObservation=>({
  groupId,scope,kind:'observation',category:'operations',subject:groupId,identityBasis:'native',
  observationId:id,sourceRecordId:id,associationId:id,revisionId:id,
  fields:[{field:'source.label',path:'source.label',value:'USFA NFIRS Public Data Release Lite · FDID OH:12345'},
   {field:'source.url',path:'source.url',value:'https://www.arcgis.com/home/item.html?id=ae24acbfd250480b9ae36377218229d8'},
   {field:'label',path:'label',value:'NFIRS rescue and EMS incident reports'},{field:'value',path:'value',value:0}],
  detail:'Reported 0',question:'Who operates here?',limitation:'Historical only',
  source:{label:'Archive',date:'2022',url:'https://example.org/archive'}
 });
 const site=observation('historical-station-details','station','site');
 const activity=observation('operations','provider','activity');
 const observations:SourceObservation[]=[site,activity,observation('billing-link','billing-organization','link'),
  {...site,identityBasis:'content',observationId:'unsupported'}, {...site,scope:'provider',observationId:'operator'},
  {...activity,fields:[],observationId:'incomplete'}, {...activity,scope:'station',observationId:'wrong'},
  observation('billing-link','provider','billing'),observation('historical-station-details','unresolved','held')];
 const context={provider:{ref},observations} as SourceContext;
 const items=accountEvidenceReview(context,ref);
 assert.deepEqual(items.map(i=>i.label),['Historical station','Incident activity','Billing relationship']);
 assert.match(items[0].draft,/archive date/);
 assert.match(items[1].draft,/Reported 0/);
 assert.deepEqual(accountEvidenceReview(context,{...ref,id:'usfa:OH:54321'}),[]);
});

test('row checks preserve zero, distinguish approval from purchase and keep cohorts separate',()=>{
 const make=(groupId:string,values:Record<string,string|number>)=>({
  kind:'observation',scope:'provider',groupId,
  fields:Object.entries(values).map(([field,value])=>({field,path:field,value}))
 } as SourceObservation);
 const metric={'clinicalObservation.kind':'outcome',format:'percent','clinicalObservation.cohort':'Eligible cases',
  reportingPeriod:'2024','clinicalObservation.numerator':0,'clinicalObservation.denominator':12};
 assert.deepEqual(reviewGaps(make('quality',metric)),[]);
 assert.deepEqual(reviewGaps(make('quality',{...metric,'clinicalObservation.denominator':0})),['positive denominator']);
 assert.deepEqual(reviewGaps(make('quality',{...metric,'clinicalObservation.numerator':13})),['case counts and denominator do not agree']);
 assert.deepEqual(reviewGaps(make('quality',{reportingPeriod:'2024',format:'minutes'})),[]);
 const fields={quantity:0,model:'Reported model',approvedOn:'2024',deployment:'Reserve',serviceEnds:'2026'};
 assert.deepEqual(reviewGaps(make('equipment',fields)),['purchase or acquisition date']);
 assert.deepEqual(reviewGaps(make('equipment-document-references',fields)),[]);
});

test('grant descriptions inform discovery without assigning installed devices',()=>{
 const ref:ProviderRef={state:'VA',source:'neris',id:'FD51001020'};
 const grant=(text:string,role='grant-recipient')=>({
  groupId:'retained-awards',category:'funding',scope:'provider',kind:'observation',
  observationId:text,sourceRecordId:text,detail:text,question:'Who received it?',limitation:'Award only',
  source:{label:'Schedule',url:'https://example.org',date:'2026'},
  fields:[{field:'equipmentSource.text',value:text,path:'purpose'},{field:'equipmentSource.role',value:role,path:'role'}]
 } as SourceObservation);
 const observations=[grant('Stryker Power Load'),grant('Type III Ambulance'),grant('CPR Anytime Kits'),grant('Stryker stretchers','contract-recipient')];
 const items=accountEvidenceReview({provider:{ref},observations} as SourceContext,ref);
 assert.deepEqual(items.map(i=>i.label),['Stryker grant reference','Vehicle and transport equipment funding','CPR training funding','Funding']);
 assert.match(items[0].draft,/installed inventory/);
});

test('agency alerts, case counts and response times retain their individual review questions',()=>{
 const ref:ProviderRef={state:'FL',source:'registry',id:'usfa:FL:12345'};
 const metric=(label:string,scope:SourceObservation['scope']='provider')=>({
  groupId:'quality',category:'quality',scope,kind:'observation',observationId:label,sourceRecordId:label,
  source:{label:'Annual report',date:'2025',url:'https://example.org'},detail:label,
  limitation:'As reported',question:'Which period?',fields:[{field:'label',path:'label',value:label}]
 } as SourceObservation);
 const observations=[metric('Stroke alerts'),metric('Cardiac arrests'),metric('Urban first-unit response'),metric('STEMI alerts','geography')];
 const reviews=accountEvidenceReview({provider:{ref},observations} as SourceContext,ref);
 assert.deepEqual(reviews.map(r=>r.label),['Clinical alerts','Cardiac arrest volume','Response timing']);
 assert.match(reviews[1].draft,/denominator/);
});

test('question-only billing links require a matching provider and successful data load',()=>{
 const ref:ProviderRef={source:'registry',state:'FL',id:'usfa:FL:12345'};
 const link={scope:'billing-organization',kind:'metadata',groupId:'payment-identity',fields:[
  {field:'npi',value:'1234567890'},{field:'hasRetainedYears',value:false}
 ]} as unknown as SourceObservation;
 const c={provider:{ref},observations:[link,link],unavailable:[]} as unknown as SourceContext;
 assert.equal(missingPaymentHistory(c,ref).length,1);
 assert.deepEqual(missingPaymentHistory(c,{...ref,state:'OH'}),[]);
 assert.deepEqual(missingPaymentHistory({...c,unavailable:['Medicaid payments']},ref),[]);
 assert.deepEqual(missingPaymentHistory({...c,observations:[link,{...link,groupId:'medicaid',kind:'observation'}]},ref),[]);
});
