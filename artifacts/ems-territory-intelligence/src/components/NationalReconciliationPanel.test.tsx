import React from 'react';
import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {AfgSourceFields,PaSourceFields,PhysicianOriginalSourceFields,ClinicalFactSourceFields,StateEmsSourceFields,OtherFundingSourceFields,PracticeSourceFields,OfficialEligibilitySourceFields,ArchivedContactSourceFields,WaRateOriginalSourceFields,IndependentGeographyCounts,independentRowScope,retainedRowInDestination} from './NationalReconciliationPanel';
import {selectEquipmentDocumentGaps,equipmentDocumentDisposition,CommercialEquipmentGapQueue} from './NationalReconciliationPanel';
import {recoverEquipmentReferences} from '../services/equipmentSourceRecovery';
import {afgSourceObservation} from '../services/openFemaAfgAwards';
test('retained award values render without a provider association and preserve zero vs missing',()=>{
 const row={id:'source-123',awardNumber:'EMW-2024-001',vendorState:'FL',vendorName:'Unresolved recipient',awardAmount:0,fiscalYear:2024,programName:'Assistance to Firefighters Grants'};
 const obs=afgSourceObservation(row,'2026-12-01');
 const html=renderToStaticMarkup(<AfgSourceFields observation={obs}/>);
 assert.match(html,/EMW-2024-001/);
 assert.match(html,/2024/);
 assert.match(html,/\$0\.00/);
 assert.match(html,/Original FEMA source record/);
 assert.match(html,/not confirmed net expenditure/);
 const missing=renderToStaticMarkup(<AfgSourceFields observation={afgSourceObservation({...row,awardAmount:null},'2026-12-01')}/>);
 assert.match(missing,/Not reported/);
 assert.doesNotMatch(missing,/\$0\.00/);
});

test('geographic delivery never converts a source-only county into a provider association',()=>{
 const a={sourceScopeStates:['GA'],sourceCounty:'13121',verifiedRouteCounties:['12009','12095'],routes:[{state:'FL',route:'registry/usfa:FL:1'}]};
 assert.equal(independentRowScope(a),'both');
 assert.equal(independentRowScope(a,'GA'),'sourceOnly');
 assert.equal(independentRowScope(a,'FL'),'routeOnly');
 assert.equal(independentRowScope(a,'GA','13121'),'sourceOnly');
 assert.equal(independentRowScope(a,'FL','12009'),'routeOnly');
 assert.equal(independentRowScope({...a,sourceCounty:'12009'},'FL','12009'),'both');
 assert.equal(independentRowScope({sourceScopeStates:[],verifiedRouteCounties:[]}),'neither');
 assert.equal(independentRowScope({sourceCounty:'13121'}),undefined);
 const html=renderToStaticMarkup(<IndependentGeographyCounts datasets={{test:{label:'Original source',grain:'observation',source:'fixture'}}} counts={{test:{sourceOnly:7,routeOnly:3,both:1,neither:0}}}/>);
 assert.match(html,/Independent geographic evidence delivery/);
 assert.match(html,/Source geography only/);
 assert.match(html,/Verified provider association only/);
 assert.match(html,/<td>7<\/td><td>3<\/td><td>1<\/td><td>0<\/td>/);
 assert.match(html,/not unique providers/);
});

import {practiceSourceObservation} from '../services/nppesMonthlySecondary';
test('retained NPPES address renders independently of a provider association, without promoting review evidence',()=>{
 const row=practiceSourceObservation({sourceKey:'NPI:1234567890:secondary:fixture',parentNpi:'1234567890',parentName:'Source organization',parentState:'FL',parentSourceDate:'2026-11-09 monthly release',parentMappingStatus:'unresolved',sourceRow:2,address:{street:'100 Main St',city:'Example',state:'GA',zip:'12345'},addressLine1AsReported:'100 MAIN ST',addressLine2AsReported:null,postalCodeAsReported:'12345',crossState:true,sharedAddressAcrossNpis:false,stationIdentityEstablished:false,publicationEligible:false,endUserValidationRequired:true});
 const html=renderToStaticMarkup(<PracticeSourceFields observation={row}/>);
 assert.match(html,/100 Main St, Example, GA 12345/);assert.match(html,/100 MAIN ST/);assert.match(html,/Not reported/);assert.match(html,/Not retained/);assert.match(html,/Review-only source address/);assert.match(html,/not eligible for verified location publication/);assert.match(html,/End user validation required/);
});

import {paSourceObservation,type FemaPublicAssistanceRow} from '../services/femaPublicAssistance';
test('FEMA PA original values render for held source projects, preserving version, signed amount and missing values',()=>{
 const row:FemaPublicAssistanceRow={id:'edition-row',applicantId:'001-00001-00',applicantName:'Unresolved public applicant',stateAbbreviation:'FL',county:'Brevard County',projectTitle:'Building repair',damageCategoryCode:'E - Buildings and Equipment',disasterNumber:100,pwNumber:4,versionNumber:0,dateObligated:'2026-01-01T00:00:00Z',federalShareObligated:-250.5,fundingStatus:'O',eligibilityStatus:'E',paCloseoutStatus:'O'};
 const edition={retrievedAt:'2026-11-30T00:00:00Z',datasetFieldsLastRefresh:'2026-07-21'};
 const obs=paSourceObservation(row,edition);
 assert.deepEqual({...obs,sourceUrl:undefined,retrievedAt:undefined,datasetFieldsLastRefresh:undefined},{...row,sourceUrl:undefined,retrievedAt:undefined,datasetFieldsLastRefresh:undefined});
 const html=renderToStaticMarkup(<PaSourceFields observation={obs}/>);
 assert.match(html,/Unresolved public applicant/);assert.match(html,/Brevard County/);
 assert.match(html,/Project version as reported<\/dt><dd>0<\/dd>/);
 assert.match(html,/-\$250\.50/);assert.match(html,/versions are not cumulative totals/);assert.match(html,/not a provider service area/);
 const missing=renderToStaticMarkup(<PaSourceFields observation={paSourceObservation({...row,versionNumber:null,federalShareObligated:null,projectTitle:null},edition)}/>);
 assert.match(missing,/Project version as reported<\/dt><dd>Not reported<\/dd>/);
 assert.match(missing,/Federal share obligated for this version<\/dt><dd>Not reported<\/dd>/);
 const zero=renderToStaticMarkup(<PaSourceFields observation={paSourceObservation({...row,federalShareObligated:0},edition)}/>);
 assert.match(zero,/\$0\.00/);
});

import {federalContractObservation,texasGrantObservation,stateEmsSourceObservation,retainedFederalRecipientCounty} from '../services/retainedFundingSource';
import type {StateEmsAward} from '../data/stateEmsAwardTypes';
test('held state EMS award conserves source fields, zero, missing and revision semantics',()=>{
 const r:StateEmsAward={recordId:'source-id',documentId:'document-id',rowId:'row-3',page:2,state:'FL',program:'Matching grant',cycle:'FY2026',recipient:'Held source recipient',reportedCounty:'Brevard',awardCode:null,purpose:'Monitors',status:'Awarded',fundingStatus:'Partial',reportedAward:0,stateAward:0,localMatch:null,projectTotal:100,matchText:'As reported',amountBasis:'Grant authorization',publishedOn:null,awardedOn:null,observedOn:'2026-12-01',sourceUrl:'https://example.org/grants.pdf',excerpt:'Source excerpt',supersedes:'prior-id'};
 const o=stateEmsSourceObservation(r);assert.deepEqual(JSON.parse(JSON.stringify(o)),r);
 const html=renderToStaticMarkup(<StateEmsSourceFields observation={o}/>);
 for(const v of ['Held source recipient','Monitors','Brevard','prior-id','Source excerpt','not additive'])assert.ok(html.includes(v),v);
 assert.match(html,/Reported award<\/dt><dd>\$0\.00<\/dd>/);assert.match(html,/Local match<\/dt><dd>Not reported<\/dd>/);
});
test('federal county is recipient-only, requires an exact same-state known FIPS, and preserves original values',()=>{
 const r={id:'award-1',recipient:'Example vendor',description:'AED contract',startDate:'2026-01-01',awardAmount:0,county:'12009'};
 const edition={throughDate:'2026-11-27',fromYear:2024};
 const o=federalContractObservation('FL',r,edition,'partial'),c=new Map([['12009','FL'],['13121','GA']]),n={'12009':'Brevard','13121':'Fulton'};
 assert.equal(retainedFederalRecipientCounty(o,'FL',c,n),'12009');
 assert.equal(retainedFederalRecipientCounty(o,'GA',c,n),undefined);
 assert.equal(retainedFederalRecipientCounty(o,'FL',c,{}),undefined);
 assert.equal(retainedFederalRecipientCounty(federalContractObservation('FL',{...r,county:'13121'},edition,'partial'),'FL',c,n),undefined);
 const html=renderToStaticMarkup(<OtherFundingSourceFields observation={o}/>);
 for(const v of ['Example vendor','AED contract','12009','partial','not the purchasing agency'])assert.ok(html.includes(v),v);
 assert.match(html,/Federal award amount<\/dt><dd>\$0\.00<\/dd>/);
 const missing=renderToStaticMarkup(<OtherFundingSourceFields observation={federalContractObservation('FL',{...r,awardAmount:null},edition,'partial')}/>);
 assert.match(missing,/Federal award amount<\/dt><dd>Not reported<\/dd>/);
 const grantRow={index:1,page:3,recipient:'Example fire',county:'Travis',purpose:'Training',amount:2500};
 const g=texasGrantObservation(grantRow,{date:'2026-01-01',url:'https://example.org/texas.pdf'});
 assert.equal(retainedFederalRecipientCounty(g,'TX',c,n),undefined);
 const tx=renderToStaticMarkup(<OtherFundingSourceFields observation={g}/>);
 assert.match(tx,/Award date \(final approvals\)<\/dt><dd>Not reported<\/dd>/);
 const verified=texasGrantObservation(grantRow,{date:'2026-02-13',url:'https://tfsweb.tamu.edu/wp-content/uploads/2026/02/FY26-Equipment-Round-3-February-13-2026-Funding-Summary-1.pdf'});
 const verifiedHtml=renderToStaticMarkup(<OtherFundingSourceFields observation={verified}/>);
 assert.match(verifiedHtml,/Award date \(final approvals\)<\/dt><dd>2026-02-13<\/dd>/);
 assert.match(tx,/Travis/);assert.match(tx,/Training/);assert.match(tx,/\$2,500\.00/);assert.match(tx,/grant authorization only/);
});

import {physicianSourceState,type PhysicianSourceRow} from '../services/providerPhysicianRelationships';
test('original physician fields preserve native strings and independent source state without agency attribution',()=>{
 const row:PhysicianSourceRow={sourceId:'1003175233/annual/1',npi:'1003175233',kind:'annual',sourceRow:1,reportingYear:2024,dataset:'fixture',sourceUrl:'https://data.cms.gov/example',sourceSha256:'fixture-hash',values:{Rndrng_Prvdr_State_Abrvtn:'WI',Tot_Srvcs:'0',Tot_Mdcr_Pymt_Amt:'12.3400',Tot_Benes:''}};
 assert.equal(physicianSourceState(row,new Set(['WI','FL'])),'WI');
 assert.equal(physicianSourceState(row,new Set(['FL'])),undefined);
 assert.equal(physicianSourceState({...row,values:{}},new Set(['FL'])),undefined);
 const html=renderToStaticMarkup(<PhysicianOriginalSourceFields observation={row}/>);
 assert.match(html,/data-physician-native-field="Tot_Srvcs">0<\/dd>/);
 assert.match(html,/data-physician-native-field="Tot_Mdcr_Pymt_Amt">12\.3400<\/dd>/);
 assert.match(html,/data-physician-native-field="Tot_Benes">Not reported<\/dd>/);
 assert.match(html,/not agency claims/);assert.match(html,/not provider headquarters/);
 const mips=renderToStaticMarkup(<PhysicianOriginalSourceFields observation={{...row,kind:'scores',values:{source:'group',Org_PAC_ID:'123',final_MIPS_score:'0'}}}/>);
 assert.match(mips,/not an EMS provider outcome/);assert.match(mips,/data-physician-native-field="final_MIPS_score">0<\/dd>/);
});

test('provider quality source values do not depend on a physician NPI',()=>{
 const html=renderToStaticMarkup(<ClinicalFactSourceFields observation={{kind:'quality',metrics:[{label:'ROSC',value:0,format:'percent',reportingPeriod:'2025',clinicalObservation:{measureId:'test',scope:'provider',kind:'outcome',reporter:'Example EMS',cohort:'Reported cohort',numerator:0,denominator:10},source:{label:'Official agency report',date:'2025',url:'https://example.org/report'}}]}}/>);
 assert.match(html,/Original numeric value: 0/);assert.match(html,/Numerator: 0/);assert.match(html,/Denominator: 10/);assert.doesNotMatch(html,/Physician NPI/);
});

import {enrollmentSourceObservation,type OfficialEligibilityObservation} from '../services/officialEligibilityEvidence';
test('retained enrollment preserves original identifiers and explicit negative multiple-NPI flag without an operating claim',()=>{
 const o=enrollmentSourceObservation({npi:'1234567893',enrollmentId:'0000123',pacId:'0000042',organization:'Example ambulance supplier',enrollmentState:'PR',multipleNpi:false},{extractDate:'2026-09-29',sourceCsvUrl:'https://data.cms.gov/example.csv'});
 assert.deepEqual(o.values,{NPI:'1234567893',ENRLMT_ID:'0000123',PECOS_ASCT_CNTL_ID:'0000042',ORG_NAME:'Example ambulance supplier',MULTIPLE_NPI_FLAG:'N'});
 const html=renderToStaticMarkup(<OfficialEligibilitySourceFields observation={o}/>);
 for(const v of ['0000123','0000042','2026-09-29','not a state operating license','Original official source'])assert.ok(html.includes(v),v);
 assert.match(html,/MULTIPLE_NPI_FLAG<\/dt><dd>N<\/dd>/);
});
test('held state credential preserves omitted fields, native zeros and independent address scope',()=>{
 const o:OfficialEligibilityObservation={kind:'credential',scope:'air',observedOn:'2026-12-02',sourceUrl:'https://data.mo.gov/resource/example.json',identifierField:'certification_number',values:{certification_number:'0000',service_name:'Held operator',service_classification:'Air Ambulance',service_state:'IL',service_county:'St Clair',service_street_1:''}};
 const html=renderToStaticMarkup(<OfficialEligibilitySourceFields observation={o}/>);
 assert.match(html,/certification_number<\/dt><dd>0000<\/dd>/);
 assert.match(html,/service_street_1<\/dt><dd>Not reported<\/dd>/);
 assert.match(html,/service_city<\/dt><dd>Not retained<\/dd>/);
 assert.match(html,/service_state<\/dt><dd>IL<\/dd>/);
 assert.match(html,/Air operator\/base identity remains held/);
 assert.match(html,/active status and expiration are not reported/);
 assert.match(html,/not a provider service area/);
});

import {archivedContactObservation} from '../services/departmentBrief';
test('unlinked organization directory contact retains dated public source fields without an operating identity',()=>{
 const observation=archivedContactObservation('NPI:1234567893',{agency:'Example Ambulance Organization',state:'FL',label:'CMS NPPES business practice record',date:'2026-11-26',phone:'3215551212',licenses:['000012 · FL'],reportedOtherName:'Example alternate',reportedOtherNameTypeCode:'6',reportedTaxonomyCodes:['341600000X'],registryLastUpdated:'11/01/2025'});
 const html=renderToStaticMarkup(<ArchivedContactSourceFields observation={observation}/>);
 for(const value of ['Example alternate','Other-name type code','341600000X','11/01/2025'])assert.ok(html.includes(value),value);
 for(const value of ['1234567893','Example Ambulance Organization','2026-11-26','3215551212','000012 · FL','billing organization rather than an operating department','not establish current phone availability'])assert.ok(html.includes(value),value);
 assert.match(html,/Public directory fax<\/dt><dd>Not reported<\/dd>/);
 assert.throws(()=>archivedContactObservation('NPI:invalid',observation.contact),/Unexpected public organization contact source/);
});

test('Washington rate source values and independent multi-county scope remain visible without a provider link',()=>{
 const observation={role:'contractor' as const,observedOn:'2026-12-02',sourceUrl:'https://data.wa.gov/d/r9b2-b8ff',row:{sourceRow:1,gaso_name:'Example rate-setting agency',gaso_npi:'1234567890',rate_type:'contract1' as const,effective_date:'2025-01-01T00:00:00.000',recorded_date:'2024-12-01T00:00:00.000',service_counties:'King, Snohomish',service_zips:'98011',contracted_ambulance_provider_name:'Example contractor',a0425_mileage:'0',a0429_bls_e:'1105.26'}};
 const html=renderToStaticMarkup(<WaRateOriginalSourceFields observation={observation}/>);
 assert.match(html,/Reported contractor relationship \(not own rates\)/);assert.match(html,/King, Snohomish/);assert.match(html,/Example contractor/);
 assert.match(html,/<dd>0<\/dd>/);assert.match(html,/<dd>1105.26<\/dd>/);assert.match(html,/Not reported/);assert.match(html,/not actual paid claims/);
 const row={sourceScopeStates:['WA'],sourceCounties:['53033','53061'],verifiedRouteCounties:[]};
 assert.equal(independentRowScope(row,'WA','53033'),'sourceOnly');assert.equal(independentRowScope(row,'WA','53061'),'sourceOnly');assert.equal(independentRowScope(row,'WA','53053'),'neither');
});


test('source inspector membership follows native scope, never a candidate or unrelated provider',()=>{
 const route='registry/usfa:FL:1';
 const row={sourceScopeStates:['GA'],sourceCounty:'13121',counties:['13121','12009'],verifiedRouteCounties:['12009'],routes:[{state:'FL',route}]};
 assert.equal(retainedRowInDestination(row,'all'),true);
 assert.equal(retainedRowInDestination(row,'GA'),true);
 assert.equal(retainedRowInDestination(row,'GA','13121'),true);
 assert.equal(retainedRowInDestination(row,'FL','12009',route),true);
 assert.equal(retainedRowInDestination(row,'GA','13121',route),false);
 const held={sourceScopeStates:['GA'],sourceCounty:'13121',counties:['13121'],verifiedRouteCounties:[],routes:[]};
 assert.equal(retainedRowInDestination(held,'GA','13121'),true);
 assert.equal(retainedRowInDestination(held,'FL'),false);
 assert.equal(retainedRowInDestination(held,'GA',undefined,route),false);
 assert.equal(retainedRowInDestination({sourceScopeStates:[],counties:[],routes:[]},'all'),true);
});

test('unlinked equipment document queue is national, state and source-county scoped without promoting candidate routes',()=>{
 const base={status:'identity_unresolved' as const,reason:'Original identity held',sourceScopeStates:['VA'],sourceCounty:'51157',counties:['51157'],verifiedRouteCounties:[],equipmentReferences:recoverEquipmentReferences('purpose','2 LIFEPAK 15'),candidates:[{state:'VA',route:'registry/usfa:VA:15703'}]};
 const held={...base,id:'held'}, linked={...base,id:'linked',status:'linked' as const,routes:[{state:'VA',route:'registry/usfa:VA:15703'}]},foreign={...base,id:'foreign',sourceScopeStates:['FL'],sourceCounty:'12009',counties:['12009']},excluded={...base,id:'excluded',status:'excluded' as const},unknown={...base,id:'unknown',sourceScopeStates:[],sourceCounty:undefined,counties:[]};
 const noEquipment={...base,id:'none',equipmentReferences:undefined};
 const rows=[linked,foreign,held,excluded,unknown,noEquipment];
 assert.deepEqual(selectEquipmentDocumentGaps(rows,'all').map(r=>r.id),['foreign','held','unknown','excluded']);
 assert.deepEqual(selectEquipmentDocumentGaps(rows,'VA','51157','monitor','LIFEPAK 15').map(r=>r.id),['held','excluded']);
 assert.equal(selectEquipmentDocumentGaps(rows,'VA',undefined,'aed').length,0);
 assert.equal(selectEquipmentDocumentGaps(rows,'VA','12009').length,0);
 assert.equal(equipmentDocumentDisposition(excluded),'excluded');assert.equal(equipmentDocumentDisposition(held),'identity-review');
 const html=renderToStaticMarkup(<CommercialEquipmentGapQueue state="VA" county="51157" category="monitor"/>);
 assert.match(html,/data-testid="commercial-equipment-gap-queue"/);assert.match(html,/Unlinked equipment document research/);
});

test('native contract action evidence enters existing geographic research without creating provider or purchase relationships',()=>{
 const text='Replace 2 LIFEPAK 35 monitors';
 const entry={key:'CONT_TX_fixture:description',recordId:'CONT_TX_fixture',role:'contract-recipient',title:'Original federal action',status:'Retained contract action',source:{label:'Federal action',date:'2026-12-01',url:'https://example.gov/actions'},reference:recoverEquipmentReferences('federalAwardDetail.transactionHistory.rows[].description',text)!,originalText:text};
 const held={id:'held-contract',status:'identity_unresolved' as const,reason:'Legal contractor only',sourceScopeStates:['FL'],sourceCounty:'12009',counties:['12009'],verifiedRouteCounties:[],equipmentNarratives:[entry],otherFundingObservation:federalContractObservation('FL',{id:'fixture',recipient:'Example supplier',description:'Service contract',startDate:'2026-12-01',awardAmount:0,county:'12009'},{throughDate:'2026-12-01',fromYear:2026},'partial')};
 const linked={...held,id:'linked',status:'linked' as const,routes:[{state:'FL',route:'registry/usfa:FL:1'}]};
 assert.deepEqual(selectEquipmentDocumentGaps([held,linked],'FL','12009','monitor','LIFEPAK 35').map(r=>r.id),['held-contract']);
 assert.equal(selectEquipmentDocumentGaps([held],'GA').length,0);
 assert.equal(selectEquipmentDocumentGaps([held],'FL','12095').length,0);
 assert.equal(selectEquipmentDocumentGaps([held],'FL','12009','aed').length,0);
 assert.equal(equipmentDocumentDisposition(held),'contract-recipient');
});
