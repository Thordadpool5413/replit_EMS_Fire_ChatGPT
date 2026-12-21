import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {UsfaGeographicOperations} from './UsfaGeographicOperations';
import {summarizeUsfaGeographicOperations} from '../services/usfaGeographicOperations';
test('geographic display communicates reporting scope, zero, missing and unavailable states',()=>{
 const summary=summarizeUsfaGeographicOperations([{registryKey:'FDID:FL:01001',retrievedAt:'2026-11-26',counts:[0,12,null,null,0,null]}]);
 const html=renderToStaticMarkup(<UsfaGeographicOperations summary={summary} population={3}/>);
 assert.match(html,/1 of 3 associated directory profiles/);
 assert.match(html,/Fire stations<\/th><td>0<\/td><td>1/);
 assert.match(html,/Volunteer firefighters<\/th><td>Not reported<\/td><td>0/);
 assert.match(html,/2026-11-26/);
 assert.match(html,/not a count of assets physically located/);
 assert.match(renderToStaticMarkup(<UsfaGeographicOperations population={3}/>),/unavailable in this edition/);
});
