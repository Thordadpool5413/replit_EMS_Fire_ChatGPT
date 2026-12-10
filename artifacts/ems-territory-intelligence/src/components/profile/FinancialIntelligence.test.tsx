import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FinancialIntelligence, matchBenchmarkModelId, type FinancialIntelligenceProps } from './FinancialIntelligence';
import { calculateAgencyFleetTco, calculateAgencyHcpcsBreakdown, getAgencyClinicalProtocolAlignment } from '../../data/clinicalAndCompetitiveIntelligence';
import { COMPREHENSIVE_NATIONWIDE_AGENCIES } from '../../data/nationalAgenciesData';
import type { Agency } from '../../types';
const real = COMPREHENSIVE_NATIONWIDE_AGENCIES.find(a=>a.id==='zoll-agency-oh-cleveland')!;
const agency=(model:string,units=4):Agency=>({...real,installedFleet:{...real.installedFleet,defibBrand:model,defibUnitsCount:units}});
const noop=()=>{};
const props=(a:Agency):FinancialIntelligenceProps=>({
  agency:a,mode:'ems',tcoModel:null,benchmarkMatched:false,selectedBenchmarkId:null,onSelectBenchmark:noop,includedUnits:a.installedFleet.defibUnitsCount,onIncludedUnits:noop,
  unitMsrp:38500,tradeInPerUnit:4000,capturePct:65,onUnitMsrp:noop,onTradeIn:noop,onCapturePct:noop,recoveryPool:null,
});
const render=(p:FinancialIntelligenceProps)=>renderToStaticMarkup(<FinancialIntelligence {...p}/>);
test('monitor matching requires a model rather than manufacturer identity',()=>{
  assert.equal(matchBenchmarkModelId(agency('Stryker')),null);
  assert.equal(matchBenchmarkModelId(agency('Philips')),null);
  assert.equal(matchBenchmarkModelId(agency('Unknown monitor')),null);
  assert.equal(matchBenchmarkModelId(agency('Stryker LIFEPAK 15')),'lp15-intel');
  assert.equal(matchBenchmarkModelId(agency('LIFEPAK 35')),'lp35-intel');
  assert.equal(matchBenchmarkModelId(agency('HeartStart MRx')),'philips-mrx-tempus');
});
test('operating comparison renders reconciled operating totals without applying credit',()=>{
  const a=agency('LIFEPAK 15');
  const model=calculateAgencyFleetTco(a,5,4,'lp15-intel');
  const total=model.zollServiceTotal+model.zollBatteryTotal+model.zollConsumablesTotal;
  const difference=model.incumbentOperatingTotal-total;
  const html=render({...props(a),tcoModel:model,benchmarkMatched:true,selectedBenchmarkId:'lp15-intel'});
  assert.match(html,new RegExp(`\\$${total.toLocaleString()}`));
  assert.match(html,new RegExp(`\\$${difference.toLocaleString()}`));
  assert.match(html,/Trade-in credit is not included here/);
});
test('capital credit is explicitly capped and cannot produce a negative capital total',()=>{
  const html=render({...props(agency('Unknown monitor',2)),unitMsrp:100,tradeInPerUnit:200,includedUnits:2});
  assert.match(html,/capped/);
  assert.match(html,/Illustrative net replacement capital/);
  assert.match(html,/<td>Net capital<\/td><td colSpan="3">\$0<\/td>/);
  assert.doesNotMatch(html,/eligible-quantity confirmation/i);
});
test('payer discrepancies retain raw values and do not normalize displayed percentages',()=>{
  const a=agency('Unknown');a.cmsData={...a.cmsData,medicarePayerPct:120,medicaidPayerPct:0,commercialPayerMixPct:0,selfPayPayerPct:0};
  const html=render(props(a));
  assert.match(html,/120%/);assert.match(html,/outside 0–100%/);assert.match(html,/>0%<\/dd>/);
});
test('fire-only financial view omits ambulance payer metrics and recovery results',()=>{
  const html=render({...props(agency('Unknown')),mode:'fire'});
  assert.match(html,/without recorded ambulance transport/);
  assert.doesNotMatch(html,/Reported payer &amp; billing data|Illustrative annual claims recovery/);
});
test('zero and fractional reported quantities do not become missing or partial devices',()=>{
  const zero=render(props(agency('LIFEPAK 15',0)));
  assert.match(zero,/Reported monitor count is 0/);
  assert.doesNotMatch(zero,/unit count is missing/);
  const fractional=render(props(agency('LIFEPAK 15',2.5)));
  assert.match(fractional,/not a positive whole number/);
  assert.doesNotMatch(fractional,/Illustrative net replacement capital/);
});

test('operating benchmark independently reconciles line items and keeps capital credit separate',()=>{
 const model=calculateAgencyFleetTco(agency('LIFEPAK 15'),5,4,'lp15-intel');
 // Independent arithmetic from the retained LP15 scenario rates, not observed invoices.
 assert.equal(model.incumbentServiceTotal,43000);
 assert.equal(model.zollServiceTotal,29600);
 assert.equal(model.incumbentBatteryTotal,10560);
 assert.equal(model.zollBatteryTotal,6080);
 assert.equal(model.incumbentConsumablesTotal,37000);
 assert.equal(model.zollConsumablesTotal,27800);
 assert.equal(model.incumbentOperatingTotal,90560);
 assert.equal(model.zollNetOperatingTotal,63480);
 assert.equal(model.fiveYearOperatingSavings,27080);
 assert.equal(model.totalTradeInCredit,16000);
 assert.equal(model.totalSavingsIncludingTradeIn,43080);
 assert.equal(calculateAgencyFleetTco(agency('Unknown monitor'),5).unitCount,0);
 assert.equal(calculateAgencyFleetTco(agency('LIFEPAK 15 / LIFEPAK 35'),5).unitCount,0);
 assert.equal(calculateAgencyFleetTco(agency('LIFEPAK 15',2.5),5).unitCount,0);
});
test('billing scenario conserves transports, preserves missing versus zero and never asserts CMS compliance',()=>{
 const a=agency('LIFEPAK 15');
 const withInputs=(n:number,pct:number)=>({...a,annual911Transports:n,cmsData:{...a.cmsData,medicarePayerPct:pct}});
 const model=calculateAgencyHcpcsBreakdown(withInputs(3,50))!;
 assert.ok(model);
 assert.deepEqual(model.procedures.map(p=>p.estimatedAnnualClaims),[2,1,0,23]);
 assert.equal(model.totalGrossMedicareAndAlsBilling,1684);
 assert.equal(model.gadcs.estimatedMedicareAnnualRevenue,842);
 assert.equal(model.gadcs.gadcs10PctPenaltyExposure,84);
 assert.equal(model.gadcs.cohortWave,'Not verified');
 assert.equal(model.gadcs.reportingReadinessStatus,'Not verified');
 assert.equal(model.totalAnnualDenialLoss,null);
 for(let n=0;n<=100;n++){
  const m=calculateAgencyHcpcsBreakdown(withInputs(n,50))!;
  assert.equal(m.procedures.slice(0,3).reduce((sum,p)=>sum+p.estimatedAnnualClaims,0),n);
 }
 assert.equal(calculateAgencyHcpcsBreakdown(withInputs(0,0))?.totalGrossMedicareAndAlsBilling,0);
 for(const [n,pct] of [[-1,50],[1.5,50],[1,101],[1,-1],[1,NaN]])assert.equal(calculateAgencyHcpcsBreakdown(withInputs(n,pct)),null);
});
test('equipment brands do not establish provider clinical protocol alignment or workflow',()=>{
 for(const brand of ['ZOLL X Series','LIFEPAK 15','Unknown']){
  const result=getAgencyClinicalProtocolAlignment(agency(brand));
  assert.equal(result.cathLabTransmissionStandard,'Provider workflow not verified');
  assert.equal(result.stemiDoorToBalloonTarget,'Local target not verified');
  assert.ok(result.protocols.every(p=>p.agencyComplianceStatus==='Not verified'));
 }
});

test('invalid externally supplied financial assumptions do not render misleading capital totals',()=>{
 const html=render({...props(agency('Unknown monitor',2)),unitMsrp:-100,tradeInPerUnit:20});
 assert.match(html,/Confirm valid nonnegative pricing/);
 assert.doesNotMatch(html,/Illustrative net replacement capital/);
});
