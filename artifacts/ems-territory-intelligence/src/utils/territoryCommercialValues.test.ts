import test from 'node:test';
import assert from 'node:assert/strict';
import type { Agency } from '../types';
import { summarizeKnownNumbers, averageKnownNumbers, documentedPlanningEstimate, reportedMonitorFleet, selectedTerritoryAccounts, reportedContractDays, availableTerritoryScore } from './territoryCommercialValues';

const make = (id:string, fields:Partial<Agency> = {}) => ({id,name:id,stateCode:'FL',county:'',...fields} as Agency);
test('unknown, nonfinite and negative amounts are not zero or fabricated totals',()=>{
  assert.deepEqual(summarizeKnownNumbers([null,undefined,NaN,-1]),{value:null,knownCount:0,totalCount:4});
  assert.deepEqual(summarizeKnownNumbers([0,null,25]),{value:25,knownCount:2,totalCount:3});
  assert.equal(summarizeKnownNumbers([0]).value,0);
  assert.equal(averageKnownNumbers([0,null,10]),5);
  assert.equal(summarizeKnownNumbers([]).value,null);
});
test('empty and small selected populations never acquire substitute accounts',()=>{
  assert.deepEqual(selectedTerritoryAccounts([]),[]);
  const rows=Array.from({length:50},(_,i)=>make(String(i)));
  for(const n of [1,2,49,50])assert.deepEqual(selectedTerritoryAccounts(rows.slice(0,n)),rows.slice(0,n));
  assert.deepEqual(selectedTerritoryAccounts([rows[0],rows[0]]),[rows[0]]);
});
test('bare projected values and unreported fleet are not evidence',()=>{
  const a=make('x',{zollOpportunity:{projectedPipelineValue:120000} as Agency['zollOpportunity'],installedFleet:{defibBrand:'Stryker',defibAgeYears:7,defibUnitsCount:8} as Agency['installedFleet']});
  assert.equal(documentedPlanningEstimate(a),null);
  assert.deepEqual(reportedMonitorFleet(a),{brand:null,vendor:null,units:null,age:null});
  assert.equal(reportedContractDays(a),null);
  assert.equal(availableTerritoryScore(make('blank')),null);
});
test('a reproducible documented model preserves zero and does not accept a mismatch',()=>{
 const planningValueModel={modelId:'national_provider_population_proxy_v1',populationInput:0,populationBasis:'provider_population_proxy',populationPerModeledUnit:1000,minimumModeledUnits:0,dollarsPerModeledUnit:100,period:null} as const;
 const a=make('model',{planningValueModel,zollOpportunity:{projectedPipelineValue:0} as Agency['zollOpportunity']});
 assert.equal(documentedPlanningEstimate(a),0);
 assert.equal(documentedPlanningEstimate({...a,zollOpportunity:{...a.zollOpportunity,projectedPipelineValue:120000}}),null);
});
