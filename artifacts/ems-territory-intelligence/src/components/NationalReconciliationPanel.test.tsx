import React from 'react';
import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {AfgSourceFields} from './NationalReconciliationPanel';
import {afgSourceObservation} from '../services/openFemaAfgAwards';
test('retained award values render without a provider association and preserve zero vs missing',()=>{
 const row={id:'source-123',awardNumber:'EMW-2024-001',vendorState:'FL',vendorName:'Unresolved recipient',awardAmount:0,fiscalYear:2024,programName:'Assistance to Firefighters Grants'};
 const obs=afgSourceObservation(row,'2026-12-01');
 const html=renderToStaticMarkup(<AfgSourceFields observation={obs}/>);
 assert.match(html,/EMW-2024-001/);
 assert.match(html,/2024/);
 assert.match(html,/\$0\.00/);
 assert.match(html,/Original FEMA source record/);
 assert.match(html,/not confirmed net expenditure/);
 const missing=renderToStaticMarkup(<AfgSourceFields observation={afgSourceObservation({...row,awardAmount:null},'2026-12-01')}/>);
 assert.match(missing,/Not reported/);
 assert.doesNotMatch(missing,/\$0\.00/);
});
