import test from 'node:test';
import assert from 'node:assert/strict';
import type { Agency, AgencyFactEvidence } from '../types';
import { computeNationwideStateAggregations, gatewayAmount, deriveProcurementOpportunitiesFromAgencies, deriveFleetTelemetryFromAgencies } from './procurementAndTelemetryData';

const a = (fields: Partial<Agency> = {}) => ({id:'a',name:'A',stateCode:'FL',...fields} as Agency);
const source: AgencyFactEvidence = {reviewed:true,sourceKind:'link',sourceName:'Fleet report',sourceRecordId:'R1',sourceUrl:'https://example.gov/report'};
test('gateway does not create procurement, fleet, grant or savings evidence from unsupported numbers',()=>{
 const row=a({installedFleet:{defibBrand:'Stryker',defibAgeYears:7,defibUnitsCount:4,defibWarrantyStatus:'Expired'} as Agency['installedFleet'], competitorContract:{contractEndDate:'2026-09-30'} as Agency['competitorContract'],grantStatus:{afgAwarded:true,afgAwardAmount:100000} as Agency['grantStatus'],zollOpportunity:{projectedPipelineValue:120000} as Agency['zollOpportunity']});
 assert.deepEqual(deriveProcurementOpportunitiesFromAgencies([row],'2026-12-15'),[]);
 const [fleet]=deriveFleetTelemetryFromAgencies([row,row],'2026-12-15');
 assert.equal(fleet.incumbentModel,'Not reported');assert.equal(fleet.unitCount,null);assert.equal(fleet.fleetAgeYears,null);assert.equal(fleet.warrantyStatus,null);assert.equal(fleet.contractEndDate,null);assert.equal(fleet.estimatedFiveYearTcoSavings,null);
});
test('mapped zero fleet and historical contract remain distinct research observations',()=>{
 const row=a({installedFleet:{defibBrand:'ZOLL',defibAgeYears:0,defibUnitsCount:0} as Agency['installedFleet'],competitorContract:{contractEndDate:'2025-07-30'} as Agency['competitorContract'],factEvidence:{defibrillatorBiomedicalFleet:source,maintenanceContracts:{...source,sourceName:'Contract',sourceRecordId:'C1'}}});
 const [research]=deriveProcurementOpportunitiesFromAgencies([row,row],'2026-12-15');
 assert.deepEqual(research.researchSignals,['Monitor fleet research','Contract research']);
 assert.equal(research.unitCount,0);assert.equal(research.fleetAgeYears,0);assert.equal(research.contractEndDate,'2025-07-30');assert.ok(research.contractDays!<0);assert.equal(research.documentedPlanningValue,null);assert.equal(research.afgAwardAmount,null);
 const [fleet]=deriveFleetTelemetryFromAgencies([row],'2026-12-15');assert.equal(fleet.unitCount,0);assert.equal(fleet.estimatedFiveYearTcoSavings,null);
});

test('gateway counts accounts once, distinguishes zero from missing and keeps invalid values out of totals',()=>{
 const first=a({cmsData:{medicareClaimsVolume:0,medicareBilledAnnual:12.25,estimatedRecoverableRevenue:0} as Agency['cmsData'],
  grantStatus:{afgAwarded:true,afgAwardAmount:1250} as Agency['grantStatus'],factEvidence:{federalGrant:source}});
 const invalid=a({id:'b',cmsData:{medicareClaimsVolume:1.5,medicareBilledAnnual:-2,estimatedRecoverableRevenue:NaN} as Agency['cmsData']});
 const rows=computeNationwideStateAggregations([first,first,invalid,a({id:'c',stateCode:''})]);
 const fl=rows.find(r=>r.stateCode==='FL')!;
 assert.equal(fl.totalAgencies,2);
 assert.equal(fl.medicareClaimsDataCount,1);
 assert.equal(fl.totalMedicareClaims,0);
 assert.equal(gatewayAmount(fl.totalBilledVolumeDollars,fl.billedVolumeDataCount),'$12.25');
 assert.equal(gatewayAmount(fl.totalRecoverableDollars,fl.recoverableRevenueDataCount),'$0');
 assert.equal(gatewayAmount(fl.totalAfgDollars,fl.afgAwardAmountDataCount),'$1,250');
 assert.equal(fl.afgGrantRecipients,1);
 const unknown=rows.find(r=>r.region==='Unassigned')!;
 assert.equal(gatewayAmount(unknown.totalAfgDollars,unknown.afgAwardAmountDataCount),'Not reported');
});
test('denial rollups require complete comparable counts with distinct billing identities',()=>{
 const make=(id:string,npiNumber:string,denied:number,total:number,definition='initial')=>a({
  id,npiNumber,cmsData:{medicareDeniedClaimCount:denied,medicareAdjudicatedClaimCount:total,
   medicareDenialClaimScope:'ambulance',medicareDenialDefinition:definition,medicareDenialReportingPeriod:'2025',
   medicareDenialSource:'Fixture',medicareDenialSourceUrl:'https://example.gov/counts'} as Agency['cmsData']});
 const x=make('x','1234567893',1,10),y=make('y','1234567802',27,90);
 const rate=(rows:Agency[])=>computeNationwideStateAggregations(rows,{completeStateCoverageCodes:new Set(['FL'])})[0].weightedClaimDenialRatePct;
 assert.equal(rate([x,y]),28);
 assert.equal(computeNationwideStateAggregations([x,y])[0].weightedClaimDenialRatePct,null);
 assert.equal(rate([x,make('z','1234567893',27,90)]),null);
 assert.equal(rate([x,make('z','1234567802',27,90,'final')]),null);
});
test('procurement uses whole calendar days across leap days and rejects rollover dates',()=>{
 const row=a({competitorContract:{contractEndDate:'2028-03-01'} as Agency['competitorContract'],factEvidence:{maintenanceContracts:source}});
 const days=(date:string)=>deriveProcurementOpportunitiesFromAgencies([row],date)[0]?.contractDays;
 assert.equal(days('2028-02-28'),2);
 assert.equal(days('2028-03-01'),0);
 assert.equal(days('2028-03-02'),-1);
 assert.equal(days('2028-02-30'),undefined);
});
