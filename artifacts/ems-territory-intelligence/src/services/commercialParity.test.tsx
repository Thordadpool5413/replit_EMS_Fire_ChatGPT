import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {Agency} from '../types';
import {QualifiedAmounts} from '../components/QualifiedAmounts';
import {calculateScore,evaluatePulseIqFactors} from '../utils/pulseIqScoring';
import {availableTerritoryScore} from '../utils/territoryCommercialValues';
import {rankAgenciesByPulseIqScore} from '../utils/pulseIqRanking';
import {replacementCapitalScenario,claimsRecoveryScenario} from './financialScenarioCalculations';
import {advanceDeal,EMPTY_DEAL,buildWorkingPipeline,type DealStage} from './workingPipeline';
import {buildLeadershipReview,type DeviceRead} from './leadershipReview';
import {buildTerritoryAnalytics} from './territoryAnalytics';
import {sharedAgencyKey} from './sharedEvidence';
import {commercialActionsForQualifications} from './commercialTerritoryPlanning';
import type {Qualification} from './opportunityQualification';
const date='2026-12-20',now=Date.parse(date+'T12:00:00Z');
const doc={sourceKind:'link',reviewed:true,sourceName:'Fixture',sourceRecordId:'1',sourceUrl:'https://example.org/grant'};
const grantOnly={fleetAgeWeight:0,cardiacVolumeWeight:0,grantAwardWeight:100,softwareWhitespaceWeight:0,cmsDenialWeight:0};
test('PulseIQ distinguishes absent grant status from two explicit negative reports',()=>{
 for(const afgAwarded of [undefined,false,true])for(const saferGrantActive of [undefined,false,true]){
  const r={id:'fixture',grantStatus:{afgAwarded,saferGrantActive},factEvidence:{federalGrant:doc}} as Agency;
  const expected=afgAwarded?99:saferGrantActive?60:afgAwarded===false&&saferGrantActive===false?25:null;
  assert.equal(availableTerritoryScore(r,grantOnly),expected);
  assert.equal(calculateScore(r,grantOnly),expected??0);
  if(expected===null)assert.match(evaluatePulseIqFactors(r,grantOnly)[2].inputs[0].valueUsed,/not reported/);
  assert.equal(availableTerritoryScore({...r,factEvidence:{}},grantOnly),null);
 }
});
test('rank and scores agree with integer half-up reference including ties and disabled factors',()=>{
 const population:Agency[]=[];
 const points:number[][]=[];
 for(const [age,fleet] of [[4,40],[5,65],[6,65],[7,85],[8,85],[9,100]])
 for(const [calls,clinical] of [[499,50],[500,70],[999,70],[1000,85],[1799,85],[1800,100]])
 for(const [product,software] of [['ZOLL',35],['Other',95]] as const){
  population.push({id:String(points.length),annualCardiacArrestCalls:calls,installedFleet:{defibAgeYears:age,defibBrand:'Stryker',billingSoftware:product,epcrCadSoftware:'Other'},factEvidence:{federalGrant:doc},grantStatus:{afgAwarded:false,saferGrantActive:true}} as Agency);
  points.push([fleet,clinical,60,software]);
 }
 for(const weights of [[40,27,20,13],[0,0,0,0],[2,9,7,0],[1,1,1,1],[99,0,3,5]]){
  const [fleetAgeWeight,cardiacVolumeWeight,grantAwardWeight,softwareWhitespaceWeight]=weights;
  const calibration={fleetAgeWeight,cardiacVolumeWeight,grantAwardWeight,softwareWhitespaceWeight,cmsDenialWeight:99};
  const sum=weights.reduce((a,b)=>a+b);
  const values=points.map(row=>{
   const n=row.reduce((total,x,i)=>total+x*weights[i],0);
   return sum?Math.min(99,Number(BigInt(2*n+sum)/BigInt(2*sum))):0;
  });
  assert.deepEqual(population.map(a=>calculateScore(a,calibration)),values);
  const order=values.map((v,i)=>({v,i})).sort((a,b)=>b.v-a.v||a.i-b.i).map(r=>String(r.i));
  assert.deepEqual(rankAgenciesByPulseIqScore(population,calibration).map(a=>a.id),order);
 }
});
test('financial scenarios reconcile to integer cents, capped credit and one final dollar rounding',()=>{
 for(const cents of [0,1,49,50,99,100,1250,1999,90511,10000099]){
  for(const basisPoints of [0,1,100,2500,5000,9975,10000]){
   const expected=Number((BigInt(cents)*BigInt(basisPoints)+500000n)/1000000n);
   assert.equal(claimsRecoveryScenario(cents/100,basisPoints/100),expected);
  }
  for(const credit of [0,1,100,10000])for(const count of [0,1,3,7]){
   const r=replacementCapitalScenario(3,count,cents/100,credit/100)!;
   assert.equal(r.net,Math.min(count,3)*Math.max(0,cents-credit)/100);
   assert.equal(r.gross,Math.min(count,3)*cents/100);
  }
 }
 assert.equal(claimsRecoveryScenario(undefined,50),null);
 assert.equal(replacementCapitalScenario(1,1,0.001,0),null);
});
test('shared subtotals agree across pipeline, leadership and analytics without disclosing unavailable values',()=>{
 const stage:DealStage[]=['qualified','evaluation','procurement','research','won','closed','qualified','qualified'];
 const agencies=stage.map((_,i)=>{
  const id=String(10000+i),name='Fixture '+i;
  return {id,name,stateCode:'FL',registryIdentity:{sourceName:'USFA NFDR',identifier:id,stateCode:'FL',name,sourceUrl:'https://apps.usfa.fema.gov/registry/search',retrievedAt:'2026-11-20'}} as Agency;
 });
 const ids=agencies.map(a=>a.id);
 const reads:DeviceRead[]=agencies.map((a,i)=>{
  const identityKey=sharedAgencyKey(a)!;
  const record=advanceDeal({...EMPTY_DEAL,stage:stage[i],milestone:'Reviewed',authority:'Owner',need:'Equipment',reference:'Fixture',nextAction:'Recheck',dueDate:'2026-12-21',
   commercialValue:i===6?null:{amount:['19.99','0','0.01'][i]??'9999',currency:i===1?'CAD':'USD',asOf:date,reference:'Confirmed amount'}},a.id,identityKey,undefined,true,now);
  return {agencyId:a.id,identityKey,status:i===7?'unavailable':'read',record};
 });
 const resolve=()=>({location:undefined,match:undefined});
 const leadership=buildLeadershipReview(agencies,ids,[],reads,resolve,date,30,now,now);
 const analytics=buildTerritoryAnalytics(agencies,ids,[],reads,resolve,date,30,now,now);
 const pipeline=buildWorkingPipeline(agencies,ids,[],reads.slice(0,7).map(r=>r.record!),now,date,now);
 const expected={active:4,reported:3,unreported:1,totals:[{currency:'USD',reported:2,cents:2000},{currency:'CAD',reported:1,cents:0}]};
 for(const r of [pipeline,analytics,leadership])assert.deepEqual(r.commercial,expected);
 assert.equal(analytics.deviceReadable,7);
 const markup=renderToStaticMarkup(<QualifiedAmounts commercial={analytics.commercial} unavailable={1}/>);
 assert.match(markup,/20\.00/);assert.match(markup,/CAD[^0]+0\.00/);assert.match(markup,/Subtotal only/);assert.doesNotMatch(markup,/9999/);
 const mismatched=[{...reads[0],record:reads[7].record},reads[7]];
 const withheld=buildLeadershipReview(agencies,[ids[0],ids[7]],[],mismatched,resolve,date,30,now,now);
 assert.equal(withheld.commercial.reported,0);
 assert.equal(withheld.deviceReadable,0);
 for(const denied of [[reads[0],reads[0]],[{...reads[0],identityKey:'wrong'}],[{...reads[0],status:'unavailable' as const}]]){
  const r=buildLeadershipReview(agencies,[ids[0]],[],denied,resolve,date,30,now,now);
  assert.equal(r.commercial.reported,0);
  assert.ok(r.commercial.totals.every(t=>t.cents===null));
 }
});
test('commercial ordering, expired notices and unknown incumbents stay separate from buying intent',()=>{
 const base:Qualification={key:'A',category:'monitor',stage:'open-competitive-notice',outcome:'active-competitive',asOf:date,freshness:'checked-today',checkedOn:date,deadline:'2026-12-21',reason:'Fixture',nextAction:'Read terms',sources:[],limitations:[]};
 const rows:Qualification[]=[{...base,key:'C',outcome:'restricted-purchasing'},{...base,key:'B',outcome:'future-capital'},base,{...base,key:'D',outcome:'completed-cancelled'},{...base,key:'E',outcome:'replacement-research'},{...base,key:'F',asOf:'2027-01-01'}];
 const actions=commercialActionsForQualifications(rows,date,now);
 assert.deepEqual(actions.map(a=>a.q.key),['A','B','E','C','D']);
 assert.deepEqual(actions.map(a=>a.band),['respond','develop','verify','monitor','closed']);
 assert.ok(actions.every(a=>!a.readiness.responseReady&&['none','unknown'].includes(a.motion)));
 const later=commercialActionsForQualifications(rows,'2026-12-22',now+172800000);
 assert.ok(later.every(a=>!a.deadline&&!a.readiness.responseReady&&a.band!=='respond'&&a.band!=='develop'));
});

test('decimal calibrations preserve half points and ranking at every scale',()=>{
 const a={id:'account',annualCardiacArrestCalls:500,installedFleet:{defibAgeYears:4,defibBrand:'Stryker'}} as Agency;
 const score=(fleet:number,clinical:number)=>calculateScore(a,{...grantOnly,grantAwardWeight:0,fleetAgeWeight:fleet,cardiacVolumeWeight:clinical});
 assert.equal(score(0.1,1.1),68);
 assert.equal(score(1e-8,1.1e-7),68);
 assert.equal(score(0.100000000000001,1.1),67);
 for(let f=1;f<=40;f++)for(let c=1;c<=40;c++){
  const exact=Math.floor(((40*f+70*c)*2+f+c)/(2*(f+c)));
  assert.equal(score(f/10,c/10),exact);
 }
});
test('replacement and recovery reject subcent amounts instead of silently rounding them',()=>{
 for(const price of [0.0000001,1.0000001,1.9999999,10000.001]){
  assert.equal(replacementCapitalScenario(2,2,price,0),null);
  assert.equal(claimsRecoveryScenario(price,50),null);
 }
 assert.equal(replacementCapitalScenario(3,3,10.01,0.01)?.net,30);
 assert.equal(claimsRecoveryScenario(0.5,100),1);
});
