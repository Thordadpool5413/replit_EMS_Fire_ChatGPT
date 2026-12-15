import test from 'node:test';
import assert from 'node:assert/strict';
import type { Agency, AgencyFactEvidence } from '../types';
import { deriveProcurementOpportunitiesFromAgencies, deriveFleetTelemetryFromAgencies } from './procurementAndTelemetryData';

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
