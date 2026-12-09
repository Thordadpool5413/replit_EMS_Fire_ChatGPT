import React from 'react';
import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {EvidenceGroupSelect,FieldGroupRows} from './ProviderFieldLineage';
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
