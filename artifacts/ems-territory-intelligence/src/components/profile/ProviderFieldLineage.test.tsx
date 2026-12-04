import React from 'react';
import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {FieldGroupRows} from './ProviderFieldLineage';
import {projectSupplementalFields} from '../../services/publicFieldLineage';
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
