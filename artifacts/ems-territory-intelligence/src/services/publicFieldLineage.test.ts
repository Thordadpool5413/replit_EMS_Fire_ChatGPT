import test from 'node:test';
import assert from 'node:assert/strict';
import {projectPublicFields,publicFieldGroups,safeLineageLink,type PublicBrief} from './publicFieldLineage';

test('field groups are unique and include every fact category',()=>{
 assert.equal(new Set(publicFieldGroups.map(g=>g.id)).size,publicFieldGroups.length);
 for(const g of publicFieldGroups)assert.equal(new Set(g.fields).size,g.fields.length,g.id);
 assert.equal(new Set(publicFieldGroups.map(g=>g.category)).size,12);
});
test('keep false, zero, nested source context and source grain; withhold unknown values',()=>{
 const brief={payments:[{npi:'1234567890',years:{2024:[0,125]}}],facts:[{kind:'quality',label:'measure',value:'0',source:'report'}],evidence:{equipment:[{category:'aed',quantity:0,source:{label:'report',date:'2024',url:'https://example.org',secret:'not public'}}],quality:[{value:0,clinicalObservation:{denominator:null,numerator:0}}]},records:[{withholdGeography:false,identity:{privateUnknown:'hidden'}}]} as unknown as PublicBrief;
 const result=projectPublicFields(brief);
 assert.equal(result.counts.mapped['equipment:quantity'],1);
 assert.equal(result.counts.mapped['registry-records:withholdGeography'],1);
 assert.equal(result.counts.mapped['quality:clinicalObservation.numerator'],1);
 assert.equal(result.counts.mapped['quality:clinicalObservation.denominator'],undefined);
 assert.equal(result.counts.mapped['medicaid:claimLines'],1);
 assert.equal(result.counts.unmapped['equipment:source.secret'],1);
 assert.equal(result.counts.unmapped['registry-records:identity.privateUnknown'],1);
 assert.equal(result.counts.mapped['fact-quality:value'],1);
 assert.equal(JSON.stringify(result.groups).includes('not public'),false);
 assert.equal(JSON.stringify(result.groups).includes('hidden'),false);
});
test('links are restricted to HTTP(S) without credentials',()=>{
 assert.equal(safeLineageLink('javascript:alert(1)'),undefined);
 assert.equal(safeLineageLink('https://user:password@example.org'),undefined);
 assert.equal(safeLineageLink('https://example.org/a'),'https://example.org/a');
});

test('retained Medicare response edition metadata is mapped, not an unresolved source field',()=>{
 const result=projectPublicFields({payments:[],facts:[],medicare:[{schemaVersion:1}]} as unknown as PublicBrief);
 assert.equal(result.counts.mapped['medicare:schemaVersion'],1);
 assert.equal(result.counts.unmapped['medicare:schemaVersion'],undefined);
});
