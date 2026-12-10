import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {NationalAmbulanceReference} from './NationalAmbulanceReference';
import {getNationalRsnatReference} from '../services/nationalAmbulanceReference';
test('national RSNAT reference conserves original counts and remains separate from local claims',()=>{
 const metric=getNationalRsnatReference();
 assert.equal(metric.outcomeClaimLines,721767+31031);
 assert.equal(metric.ratePct,31031/(721767+31031)*100);
 const html=renderToStaticMarkup(<NationalAmbulanceReference/>);
 assert.match(html,/31,031/);assert.match(html,/752,798/);assert.match(html,/4\.12%/);
 assert.match(html,/not a state, county, or provider rate/);
 assert.match(html,/not unique claims/);
 assert.match(html,/pre-claim-review-program-statistics-document-fy-24\.pdf/);
});
