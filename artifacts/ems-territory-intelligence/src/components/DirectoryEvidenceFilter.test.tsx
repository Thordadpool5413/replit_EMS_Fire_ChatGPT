import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import test from 'node:test';
import assert from 'node:assert/strict';
import {DirectoryEvidenceFilter} from './DirectoryEvidenceFilter';
import {emptyCoverage,evidenceCategories} from '../services/departmentCoverage';

test('the shared geographic and territory search selector exposes every retained evidence category',()=>{
  const counts=emptyCoverage();
  counts.monitorReference=3;
  const html=renderToStaticMarkup(<DirectoryEvidenceFilter value="monitorReference" counts={counts} onChange={()=>{}}/>);
  for(const category of evidenceCategories)assert.ok(html.includes('value="'+category+'"'),category);
  assert.match(html,/Monitor documentary reference \(3\)/);
  assert.match(html,/AED documentary reference \(0\)/);
  assert.match(html,/value="monitorReference" selected=""/);
});
