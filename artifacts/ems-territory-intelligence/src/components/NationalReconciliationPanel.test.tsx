import React from 'react';
import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {AfgSourceFields,PaSourceFields,PracticeSourceFields,IndependentGeographyCounts,independentRowScope} from './NationalReconciliationPanel';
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
