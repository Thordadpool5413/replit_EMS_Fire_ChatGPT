import React from 'react';
import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {ProviderMetrics,partitionProviderMetrics} from './ProviderMetrics';
import type {DepartmentMetric} from '../../data/providerProfileEvidence';
import {formatProviderMetric} from '../../services/providerCardIntelligence';

const source={label:'Agency report',date:'2025-12-31',url:'https://example.gov/report'};
const metric=(value:number,extras:Partial<DepartmentMetric>={}):DepartmentMetric=>({label:'Reported calls',value,source,...extras});
function assertConservation(rows:DepartmentMetric[]){
 const p=partitionProviderMetrics(rows);
 const indices=[...p.featured,...p.apparatus,...p.trends.flatMap(t=>t.rows)].map(r=>r.index).sort((a,b)=>a-b);
 assert.deepEqual(indices,rows.map((_,i)=>i));
 const html=renderToStaticMarkup(<ProviderMetrics metrics={rows}/>);
 const rendered=[...html.matchAll(/data-metric-ordinal="(\d+)"/g)].map(m=>Number(m[1])).sort((a,b)=>a-b);
 assert.deepEqual(rendered,indices);
 return {p,html};
}
test('undated, differently sourced, bounded and incompatible metrics never disappear into trend grouping',()=>{
 const rows=[metric(11,{reportingPeriod:'2023'}),metric(12,{reportingPeriod:'2024'}),metric(0),metric(90,{reportingPeriod:'2025',source:{...source,url:'https://example.gov/different'}}),metric(50,{reportingPeriod:'2022',reportedComparison:'>'}),metric(80,{reportingPeriod:'2021',format:'percent'})];
 const {p,html}=assertConservation(rows);
 assert.deepEqual(p.trends[0].rows.map(r=>r.index),[0,1]);
 assert.deepEqual(p.featured.map(r=>r.index),[2,3,4,5]);
 assert.match(html,/Comparable published reporting periods/);
 assert.match(html,/&gt;50/);
 assert.match(html,/https:\/\/example.gov\/different/);
});
test('clinical cohorts and distinct measure identities are not treated as comparable',()=>{
 const c={measureId:'rosc',scope:'provider' as const,kind:'outcome' as const,reporter:'Agency',cohort:'Adult OHCA',numerator:1,denominator:10};
 const rows=[metric(10,{format:'percent',reportingPeriod:'2023',clinicalObservation:c}),metric(20,{format:'percent',reportingPeriod:'2024',clinicalObservation:{...c,cohort:'All arrests'}}),metric(30,{format:'percent',reportingPeriod:'2025',clinicalObservation:{...c,measureId:'different'}})];
 const {p}=assertConservation(rows);assert.equal(p.trends.length,0);
});
test('apparatus groups and duplicate observations conserve every original metric exactly once',()=>{
 const rows=[metric(3,{label:'Engines',comparison:'apparatus'}),metric(0,{label:'Ladders',comparison:'apparatus'}),metric(9,{reportingPeriod:'2023'}),metric(8,{reportingPeriod:'2023'})];
 const {p}=assertConservation(rows);
 assert.deepEqual(p.apparatus.map(r=>r.index),[0,1]);assert.equal(p.trends.length,0);
 assertConservation([...rows,metric(4,{label:'Engines',comparison:'apparatus'})]);
});
test('currency and duration preserve reported bounds',()=>{
 assert.match(formatProviderMetric(metric(200,{format:'currency',reportedComparison:'>'})),/^>/);
 assert.equal(formatProviderMetric(metric(120,{format:'duration',reportedComparison:'<='})),'<=2m 0s');
});

test('clinical rows preserve incomplete counts without calculating a missing rate',()=>{
 const clinicalObservation={measureId:'arrests',scope:'provider' as const,kind:'outcome' as const,reporter:'Agency',cohort:'Treated arrests',numerator:0,denominator:null};
 const display=(n:number|null,d:number|null)=>renderToStaticMarkup(<ProviderMetrics metrics={[metric(0,{clinicalObservation:{...clinicalObservation,numerator:n,denominator:d}})]}/>);
 assert.match(display(0,null),/Reported count 0 · Denominator unavailable/);
 assert.match(display(null,18),/Denominator 18 · Numerator unavailable/);
 assert.match(display(0,0),/Denominator 0 · Rate unavailable/);
 assert.match(display(0,18),/0 of 18/);
});
