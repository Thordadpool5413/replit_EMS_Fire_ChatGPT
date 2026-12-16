import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateOperatingRelationship, queryOfficialNppesByNpi, computeCmsNpiCheckDigit, type NpiRegistryEntity } from './npiVerificationService';
import { hasAgencyFactData, hasMappedAfgAward } from '../data/agencyFactEvidence';
import type { Agency } from '../types';
test('name equality or containment is only a candidate operating relationship',()=>{
 const entity={legalEntityName:'County EMS',enumerationType:'NPI-2',isOrganization:true,isIndividual:false,practiceLocationAddress:{state:'FL'}} as NpiRegistryEntity;
 assert.equal(evaluateOperatingRelationship(entity,'County EMS','Town','FL').relationship,'POSSIBLE_RELATED_ENTITY');
 assert.equal(evaluateOperatingRelationship(entity,'County EMS Authority','Town','FL').relationship,'POSSIBLE_RELATED_ENTITY');
 assert.equal(evaluateOperatingRelationship(entity,'County EMS','Town','TX').relationship,'UNRELATED_ENTITY');
});
test('individual NPI lookups use backend and distinguish errors from empty records',async()=>{
 const original=globalThis.fetch; const npi='123456789'+computeCmsNpiCheckDigit('123456789');
 try {
 globalThis.fetch=async(input)=>{assert.equal(input,`/api/ems-registry/npi/${npi}`);return new Response(JSON.stringify({Errors:[{description:'bad request'}]}));};
 assert.equal((await queryOfficialNppesByNpi(npi)).status,'SOURCE_UNAVAILABLE');
 globalThis.fetch=async()=>new Response(JSON.stringify({result_count:0,results:[]}));
 assert.equal((await queryOfficialNppesByNpi(npi)).status,'NOT_FOUND');
 }finally{globalThis.fetch=original;}
});
test('generated equipment is not promoted to fact data by mere presence',()=>{
 const agency={verificationSource:'Geographic prospect generator',installedFleet:{defibBrand:'Illustrative',defibUnitsCount:7},factEvidence:{}} as Agency;
 assert.equal(hasAgencyFactData(agency,'defibrillatorBiomedicalFleet'),false);
});

test('AFG award flags require a mapped non-model grant source',()=>{
 const base={grantStatus:{afgAwarded:true,afgAwardAmount:125000,afgFiscalYear:2025}};
 const unlinked={...base,registryIdentity:{identifier:'FDID:FL:12345'},factEvidence:{}} as unknown as Agency;
 assert.equal(hasMappedAfgAward(unlinked),false);
 const mapped={...unlinked,factEvidence:{federalGrant:{sourceKind:'link',sourceName:'FEMA AFG',sourceRecordId:'award-1',sourceUrl:'https://www.fema.gov/award-1'}}} as unknown as Agency;
 assert.equal(hasMappedAfgAward(mapped),true);
 const modeled={...unlinked,factEvidence:{federalGrant:{sourceKind:'logic',sourceName:'Estimated grant',sourceRecordId:'estimate-1',note:'Model output'}}} as unknown as Agency;
 assert.equal(hasMappedAfgAward(modeled),false);
});

test('unreferenced generated numbers cannot create a high-priority score',async()=>{
 const {calculateScore,evaluatePulseIqFactors}=await import('../utils/pulseIqScoring');
 const agency={verificationSource:'Geographic prospect generator',installedFleet:{defibBrand:'Competitor',defibAgeYears:15,epcrCadSoftware:'Competitor',billingSoftware:'Competitor'},annualCardiacArrestCalls:5000,grantStatus:{afgAwarded:true,saferGrantActive:true},factEvidence:{}} as unknown as Agency;
 const factors=evaluatePulseIqFactors(agency);
 assert.equal(calculateScore(agency),0);assert.ok(factors.every(f=>f.inputs.every(i=>i.usedDefault)));
 const grant=factors.find(f=>f.key==='grant');assert.equal(grant?.baseScore,0);assert.equal(grant?.inputs[0]?.valueUsed,'Agency-specific source required');
});
