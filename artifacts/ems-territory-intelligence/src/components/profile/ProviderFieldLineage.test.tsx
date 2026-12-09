import React from 'react';
import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {EvidenceGroupSelect,FieldGroupRows,FunctionalFieldEvidenceView} from './ProviderFieldLineage';
import {functionalDestinations,functionalGroups,functionalDestinationCounts,hasFunctionalDestination} from '../../services/functionalSourceDestinations';
import {publicFieldGroups} from '../../services/publicFieldLineage';
import {projectSupplementalFields} from '../../services/publicFieldLineage';
import {makeContext,routeKey,type ProviderRef} from '../../services/providerSourceContextCore';
test('source-native retained fields reach actual shared provider renderer without unknown data',()=>{
 const projection=projectSupplementalFields({stations:[{sourceId:12,name:'Station Alpha',figures:{Trucks:0},sourceUrl:'https://example.org/12',unreviewed:'hidden-value'}]});
 const group=projection.groups.find(g=>g.id==='historical-station-details')!;
 const html=renderToStaticMarkup(<FieldGroupRows group={group} limit={25}/>);
 assert.match(html,/data-field-group="historical-station-details"/);
 assert.match(html,/data-source-field="sourceId"/);
 assert.match(html,/Station Alpha/);assert.match(html,/data-source-field="figures.Trucks"/);
 assert.match(html,/>0<\/dd>/);assert.match(html,/href="https:\/\/example.org\/12"/);
 assert.equal(html.includes('hidden-value'),false);
 assert.equal(projection.counts.unmapped['historical-station-details:unreviewed'],1);
});

test('shared renderer exposes original practice relationship and missing source county on every row',()=>{
 const ref:ProviderRef={state:'FL',source:'registry',id:'nppes:1234567893'};
 const rows=[{sourceKey:'first',relationship:'linked_operating_identity',parentSourceDate:'2026-11-09 monthly release',address:{state:'GA'},sourceUrl:'https://example.gov/nppes.zip'},
 {sourceKey:'second',relationship:'linked_billing_identity',county:'13001',parentSourceDate:'2026-11-09 monthly release',address:{state:'GA'},sourceUrl:'https://example.gov/nppes.zip'}];
 const p=projectSupplementalFields({practices:rows});
 const c=makeContext(ref,'?profile='+encodeURIComponent(routeKey(ref)),[p]);
 const g=p.groups.find(x=>x.id==='secondary-practice-details')!;
 const html=renderToStaticMarkup(<FieldGroupRows group={g} limit={25} observations={c.observations.filter(o=>o.groupId===g.id)}/>);
 assert.match(html,/data-source-scope="geography"/);assert.match(html,/data-source-scope="billing-organization"/);
 assert.match(html,/Source address county unresolved/);assert.match(html,/FIPS 13001 recorded in reconciliation/);
 assert.match(html,/2026-11-09 monthly release/);assert.match(html,/Not a verified station/);
 assert.equal((html.match(/data-practice-scope="true"/g)||[]).length,2);
});

test('native evidence group has a dedicated accessible selector independent of product filters',()=>{
 const projection=projectSupplementalFields({stations:[{sourceId:12,name:'Station Alpha',figures:{Trucks:0},sourceUrl:'https://example.org/12'}]});
 const groups=projection.groups;
 assert.ok(groups.length>0);
 const html=renderToStaticMarkup(<><select aria-label="Product family"><option value="monitor">Monitor</option></select><EvidenceGroupSelect groups={groups} selected="historical-station-details" onSelect={()=>{}}/></>);
 assert.equal((html.match(/data-testid="provider-evidence-group"/g)||[]).length,1);
 assert.match(html,/aria-label="Evidence group"/);
 assert.match(html,/value="historical-station-details" selected=""/);
 assert.match(html,/aria-label="Product family"/);
});

test('every registered source group and its fields has one explicit destination in both public and saved views',()=>{
 const ids=functionalDestinations.flatMap(d=>d.groups);
 assert.equal(new Set(ids).size,ids.length);
 assert.deepEqual(ids.slice().sort(),publicFieldGroups.map(g=>g.id).sort());
 const groupList=publicFieldGroups.map(g=>({id:g.id,category:g.category,subject:g.subject,storage:g.storage,rows:[g.fields.map(field=>({field,path:field,value:0}))]}));
 const context={groups:groupList};
 for(const mode of ['public','saved'] as const){
  const sections=[...new Set(functionalDestinations.map(d=>mode==='public'?d.publicSection:d.savedSection))];
  const delivered=sections.flatMap(section=>functionalGroups(context,mode,section));
  assert.deepEqual(delivered.map(g=>g.id).sort(),ids.slice().sort());
  assert.equal(delivered.flatMap(g=>g.rows.flat()).length,publicFieldGroups.reduce((n,g)=>n+g.fields.length,0));
 }
 assert.equal(hasFunctionalDestination('public','discovery'),false);
 assert.equal(hasFunctionalDestination('saved','evidence'),false);
 assert.throws(()=>functionalDestinationCounts([{id:'unregistered',category:'operations',subject:'test',storage:'test',rows:[]}]),/No functional destination/);
});
test('original procurement values are delivered to public equipment and saved purchasing independently of failed supplemental source',()=>{
 const ref:ProviderRef={state:'FL',source:'registry',id:'usfa:FL:19182'};
 const fields=[{field:'evidenceId',path:'evidenceId',value:'doc-1'},{field:'amount',path:'amount',value:0},{field:'source.url',path:'source.url',value:'https://example.gov/procurement'},{field:'source.date',path:'source.date',value:'2025-05-20'}];
 const projection={groups:[{id:'procurement',category:'procurement',subject:'Procurement event',storage:'Fixture',rows:[fields]},{id:'quality',category:'quality',subject:'Clinical metric',storage:'Fixture',rows:[[{field:'label',path:'label',value:'Quality only'}]]}],counts:{mapped:{},unmapped:{}}};
 const c=makeContext(ref,'?profile='+encodeURIComponent(routeKey(ref)),[projection],['Historical station records']);
 const publicHtml=renderToStaticMarkup(<FunctionalFieldEvidenceView context={c} mode="public" section="equipment"/>);
 const savedHtml=renderToStaticMarkup(<FunctionalFieldEvidenceView context={c} mode="saved" section="purchasing"/>);
 assert.equal(publicHtml,savedHtml);
 assert.match(publicHtml,/data-rows="1" data-fields="4"/);
 assert.match(publicHtml,/>0<\/dd>/);
 assert.match(publicHtml,/Partial source coverage: Historical station records/);
 assert.match(publicHtml,/data-source-record-id="src:/);
 assert.match(publicHtml,/data-revision-id="rev:/);
 assert.match(publicHtml,/Source-reported event or status only/);
 assert.doesNotMatch(publicHtml,/Quality only/);
 const clinical=renderToStaticMarkup(<FunctionalFieldEvidenceView context={c} mode="saved" section="operations"/>);
 assert.match(clinical,/Quality only/);assert.doesNotMatch(clinical,/doc-1/);
});
test('functional evidence preserves billing and practice scopes and does not report unavailable as no evidence',()=>{
 const ref:ProviderRef={state:'WA',source:'registry',id:'usfa:WA:12345'};
 const projection=projectSupplementalFields({rates:[{sourceRow:1,gaso_name:'Rate authority',gaso_npi:'1234567893',rate_type:'resident',a0427_als1_e:'0',observedOn:'2026-12-02',sourceUrl:'https://data.wa.gov/d/r9b2-b8ff'}],practices:[{sourceKey:'practice-1',relationship:'linked_billing_identity',parentSourceDate:'2026-11-09',address:{state:'OR'},sourceUrl:'https://example.gov/nppes.zip'}]});
 const c=makeContext(ref,'?profile='+encodeURIComponent(routeKey(ref)),[projection]);
 const claims=renderToStaticMarkup(<FunctionalFieldEvidenceView context={c} mode="public" section="claims"/>);
 assert.match(claims,/wa-rate-owner/);assert.match(claims,/data-source-scope="billing-organization"/);assert.match(claims,/not actual payment/);assert.doesNotMatch(claims,/practice-1/);
 const stations=renderToStaticMarkup(<FunctionalFieldEvidenceView context={c} mode="saved" section="operations"/>);
 assert.match(stations,/practice-1/);assert.match(stations,/Not a verified station/);
 assert.match(renderToStaticMarkup(<FunctionalFieldEvidenceView mode="public" section="claims" error/>),/Section records unavailable/);
});
