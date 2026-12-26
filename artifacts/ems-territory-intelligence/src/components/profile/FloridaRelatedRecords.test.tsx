import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {FloridaRelatedRecords} from './FloridaRelatedRecords';

const row = {
  name: 'Example Fire', npi: '0000000000', license: '000', date: '2026-01-01',
  keys: ['STATE-EMS:FL:license:000', 'NPI:0000000000', 'FDID:FL:X000'],
  reason: 'Keep the accounts separate.',
};
const render = (keys: string[], state = 'FL', rows = [row]) =>
  renderToStaticMarkup(<FloridaRelatedRecords keys={keys} state={state} rows={rows} />);
test('the same review is visible from each exact key and adds no route or write action', () => {
  for (const key of row.keys) {
    const text = render([key]);
    assert.match(text,/Fire ID X000/);
    assert.match(text,/Example Fire/);
    assert.doesNotMatch(text,/href=|<button|<input|<form|google\.com/);
  }
});
test('ambiguous, unrelated, missing and out-of-state claims have no related listing', () => {
  const keys = [row.keys[0]];
  assert.equal(render(keys,'GA'),'');
  assert.equal(render(keys,'FL',[row,row]),'');
  assert.equal(render([]),'');
  assert.equal(render([...keys,'NPI:unrelated']),'');
});
