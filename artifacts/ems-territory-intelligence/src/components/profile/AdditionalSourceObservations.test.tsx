import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import test from 'node:test';
import assert from 'node:assert/strict';
import type {SourceObservation} from '../../services/providerSourceContextCore';
import {AdditionalSourceObservations,additionalProviderObservations} from './AdditionalSourceObservations';

const row=(category:string,scope:SourceObservation['scope']='provider',kind:SourceObservation['kind']='observation'):SourceObservation=>({
 groupId:category,category,subject:category,scope,kind,sourceRecordId:category,associationId:category,observationId:category,revisionId:category,identityBasis:'native',
 source:{label:'Fixture source',date:'2025',url:'https://example.test/record'},fields:[{field:'value',path:'native.value',value:0},{field:'flag',path:'native.flag',value:false}],detail:'Retained '+category,limitation:'Source-reported only',question:'Discuss source evidence',
});
test('additional account and coaching records include every associated category, not just commercial evidence',()=>{
 const shown=row('equipment');
 const observations=[shown,row('funding'),row('procurement'),row('operations'),row('quality','physician'),row('stations','station'),row('claims','billing-organization'),row('people'),row('service'),row('held','unresolved'),row('edition','source-edition'),row('summary','provider','summary')];
 const extra=additionalProviderObservations(observations,[shown]);
 assert.deepEqual(extra.map(r=>r.category),['funding','procurement','operations','quality','stations','claims','people','service']);
 const html=renderToStaticMarkup(<AdditionalSourceObservations observations={observations} shown={[shown]}/>);
 assert.match(html,/Additional source observations \(8\)/);
 for(const c of extra)assert.ok(html.includes('data-additional-observation="'+c.observationId+'"'));
 assert.match(html,/>0<\/dd>/);assert.match(html,/>false<\/dd>/);
 assert.doesNotMatch(html,/Retained held|Retained edition|Retained summary|Retained equipment/);
});
