import React from 'react';
import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { discoveryLibrary } from '../../data/discoveryLibrary';
import { DiscoveryPractice, practiceRoles } from './DiscoveryPractice';

test('each guest scenario offers local practice without a sign-in or remote send action',()=>{
  for (const scenario of discoveryLibrary) {
    const markup=renderToStaticMarkup(<DiscoveryPractice role="Chief" scenario={scenario}/>);
    assert.ok(markup.includes(scenario[2]));
    assert.match(markup,/Fictional reply from the chief/);
    assert.match(markup,/Your reply/);
    assert.match(markup,/type="button"[^>]*aria-expanded="false"[^>]*>Compare sample replies/);
    assert.doesNotMatch(markup,/sign[ -]?in|log[ -]?in|OpenAI|\bAI\b|<form|>Send<|\/api\/|You selected/i);
  }
});

test('the selected public source stays separate from the fictional stakeholder',()=>{
  for (const role of practiceRoles) {
    const markup=renderToStaticMarkup(<DiscoveryPractice role={role} scenario={discoveryLibrary[0]}
      source={{label:'Example & District',date:'2025-01-01'}}/>);
    assert.ok(markup.includes('Fictional reply from the '+role.toLowerCase()));
    assert.match(markup,/Example &amp; District · 2025-01-01/);
    assert.match(markup,/whether it still applies here/);
  }
});
