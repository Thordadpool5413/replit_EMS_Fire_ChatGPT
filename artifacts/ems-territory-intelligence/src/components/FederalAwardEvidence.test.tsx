import React from 'react';
import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {FederalAwardCandidateEvidence,FederalAwardEvidenceLookup} from './FederalAwardEvidence';
import {federalDetailKeys,validateFederalPage,type FederalAwardDetails,type FederalCandidate} from '../services/federalDiscoveryContract';
import {federalResearch} from '../services/nationalCompetitiveResearch';
const details={...Object.fromEntries(federalDetailKeys.map(k=>[k,null])),recipientUei:'ABC123DEF456',recipientDuns:'012345678',recipientCounty:'Brevard',recipientCountyCode:'009',performanceCountry:'USA',performanceState:'GA',performanceCounty:'Appling',performanceCountyCode:'001',totalOutlays:0} as FederalAwardDetails;
const candidate:FederalCandidate={id:'ASST_NON_fixture',awardNumber:'EMW-2025-FG-001',recipient:'City Test',state:'FL',city:'Test',kind:'grant',awardingAgency:'DHS',description:null,startDate:'2025-01-01',endDate:'2026-01-01',awardAmount:123,sourceUrl:'https://www.usaspending.gov/award/ASST_NON_fixture',details};
test('native federal award metadata survives commercial projection and renders separate geographic scopes',()=>{
 const result=federalResearch({schemaVersion:1,source:'usaspending',query:{state:'FL',fromYear:2025,topic:'grants',page:1},throughDate:'2026-12-07',fetchedAt:'2026-12-07T12:00:00Z',sourceRows:1,withheld:0,duplicates:0,warnings:0,nextPage:null,scopeCapped:false,candidates:[candidate]});
 assert.deepEqual(result.candidates[0].federalDetails,details);
 assert.equal(result.candidates[0].role,'grant-recipient');
 const markup=renderToStaticMarkup(<FederalAwardCandidateEvidence candidate={candidate} sourceState="GA" sourceRecipient="Historical recipient"/>);
 for(const expected of ['ABC123DEF456','012345678','Brevard','Appling','009','001','$0.00','Recipient state differs','Historical recipient','No verified operating-provider relationship'])assert.ok(markup.includes(expected),expected);
});
test('lookup is explicitly initiated and rejects arbitrary input',()=>{
 assert.ok(renderToStaticMarkup(<FederalAwardEvidenceLookup awardNumber={candidate.awardNumber}/>).includes('Check exact federal award'));
 assert.equal(renderToStaticMarkup(<FederalAwardEvidenceLookup awardNumber={'" invalid *'}/>),'');
});

test('validated native API candidate reaches exact award consumer with original identity, city, amounts and detail values',()=>{
 const now=Date.parse('2026-12-07T12:01:00Z'), query={state:'FL',fromYear:2025,topic:'grants' as const,page:1};
 const raw={schemaVersion:1,source:'usaspending',query,throughDate:'2026-12-07',fetchedAt:'2026-12-07T12:00:00Z',sourceRows:1,withheld:0,duplicates:0,warnings:0,nextPage:null,scopeCapped:false,candidates:[{...candidate,awardAmount:-123.45,description:'Native documentary description'}]};
 const validated=validateFederalPage(raw,query,now);
 const markup=renderToStaticMarkup(<FederalAwardCandidateEvidence candidate={validated.candidates[0]}/>);
 for(const value of ['City Test','Test, FL','Federal assistance award','ASST_NON_fixture','EMW-2025-FG-001','-$123.45','Native documentary description','ABC123DEF456','Appling','$0.00','2025-01-01','2026-01-01'])assert.ok(markup.includes(value),value);
 assert.equal(validated.candidates[0].details?.totalOutlays,0);
});

test('retained geographic consumers expose original transaction codes, identities and reviewed purchase values',async()=>{
 const {RetainedFederalAwardFields}=await import('./RetainedFederalAwardDetail');
 const {FederalGrantDetailFields}=await import('./RetainedFederalGrantDetail');
 const {federalAwardDetailEdition}=await import('../../build/federalAwardDetails');
 const {federalGrantDetailEdition}=await import('../../build/departmentAwards');
 const contract=federalAwardDetailEdition.records.find(r=>r.transactionHistory?.rows.some(t=>t.contractType&&t.actionType))!;
 assert.ok(contract);
 const markup=renderToStaticMarkup(<RetainedFederalAwardFields record={contract}/>);
 for(const label of ['Retained source ID','Native action code','contract type','Latest reported action','Transaction payload SHA-256'])assert.ok(markup.includes(label),label);
 assert.ok(markup.includes(contract.transactionHistory!.payloadSha256));
 const annual=federalAwardDetailEdition.records.find(r=>r.annualObservations?.length)!;
 assert.ok(renderToStaticMarkup(<RetainedFederalAwardFields record={annual}/>).includes('recipient context'));
 const grant=federalGrantDetailEdition.records.find(r=>r.reviewedPurchase)!;
 const grantMarkup=renderToStaticMarkup(<FederalGrantDetailFields record={grant}/>);
 for(const label of ['Recipient state','Assistance listing','Requested quantity:','Recommended agreement ceiling:','exclude-grant-from-medical-pipeline','Retained payload SHA-256'])assert.ok(grantMarkup.includes(label),label);
 assert.ok(grantMarkup.includes(grant.payloadSha256));
});
