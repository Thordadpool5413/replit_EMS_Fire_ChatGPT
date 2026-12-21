import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {Agency} from '../types';
import {FinancialIntelligence} from '../components/profile/FinancialIntelligence';
import {calculateAgencyFleetTco,COMPETITOR_HARDWARE_INTEL} from '../data/clinicalAndCompetitiveIntelligence';
import test from 'node:test';import assert from 'node:assert/strict';
import {replacementCapitalScenario,claimsRecoveryScenario} from './financialScenarioCalculations';
test('capital assumptions conserve exact cents, bound units and cap trade-in once',()=>{
 assert.deepEqual(replacementCapitalScenario(4,3,100.15,20.05),{units:3,gross:300.45,credit:60.15,net:240.3,tradeInClamped:false});
 assert.deepEqual(replacementCapitalScenario(2,4,100,200),{units:2,gross:200,credit:200,net:0,tradeInClamped:true});
 assert.equal(replacementCapitalScenario(4,0,100,20)?.net,0);
 for(const args of [[2,-1,100,20],[2,1.5,100,20],[2,1,-100,20],[2,1,100,-20],[2,1,Infinity,20],[Number.MAX_SAFE_INTEGER,null,200000,0]]){
  assert.equal(replacementCapitalScenario(args[0],args[1],args[2],args[3]),null);
 }
});
test('claims recovery preserves zero, rounds the final dollar only and rejects invalid assumptions',()=>{
 assert.equal(claimsRecoveryScenario(1234.56,65),802);
 assert.equal(claimsRecoveryScenario(0,100),0);
 assert.equal(claimsRecoveryScenario(100,0),0);
 for(const [p,c] of [[-100,10],[100,101],[100,-1],[null,50],[100,NaN],[Infinity,50]])assert.equal(claimsRecoveryScenario(p,c),null);
});

test('fractional capture percentages round exact half-dollar amounts correctly',()=>{
 assert.equal(claimsRecoveryScenario(5000,8.03),402);
 assert.equal(claimsRecoveryScenario(100,0.5),1);
 assert.equal(claimsRecoveryScenario(1,49.99999999999999),0);
 assert.equal(claimsRecoveryScenario(100,5e-20),0);
});

test('capital display reconciles cents with the reported inventory and assumed credit',()=>{
 const agency={installedFleet:{defibUnitsCount:4}} as Agency;
 const noop=()=>{};
 const markup=renderToStaticMarkup(React.createElement(FinancialIntelligence,{
  agency,mode:'ems',tcoModel:null,benchmarkMatched:false,selectedBenchmarkId:null,onSelectBenchmark:noop,
  includedUnits:3,onIncludedUnits:noop,unitMsrp:100.15,tradeInPerUnit:20.05,capturePct:0,
  onUnitMsrp:noop,onTradeIn:noop,onCapturePct:noop,recoveryPool:null,
 }));
 for(const expected of ['$300.45','-$60.15','$240.30'])assert.ok(markup.includes(expected),expected);
});
test('all five-year benchmarks reconcile service, batteries and consumables independently of capital credit',()=>{
 assert.ok(COMPETITOR_HARDWARE_INTEL.length>0);
 for(const row of COMPETITOR_HARDWARE_INTEL)for(const units of [0,1,7,20]){
  const model=calculateAgencyFleetTco({} as Agency,5,units,row.id);
  const incumbent=units*(5*(row.incumbentAnnualServicePerUnit+row.incumbentConsumableAnnualPerUnit)+row.incumbentBattery5YrCostPerUnit);
  const alternative=units*(5*(row.zollAnnualServicePerUnit+row.zollConsumableAnnualPerUnit)+row.zollBattery5YrCostPerUnit);
  assert.equal(model.incumbentOperatingTotal,incumbent);
  assert.equal(model.zollNetOperatingTotal,alternative);
  assert.equal(model.fiveYearOperatingSavings,incumbent-alternative);
  assert.equal(model.totalSavingsIncludingTradeIn,incumbent-alternative+units*row.zollTradeInCreditPerUnit);
 }
});
