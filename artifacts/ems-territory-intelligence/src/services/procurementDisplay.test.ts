import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { procurementEvidenceCycle } from '../data/procurementEvidenceCycle';
import { procurementMetadata } from './procurementDisplay';
import mapping from '../../../../DATA_DISPLAY_MAPPING.json';
import { findProviderEvidenceByConfirmedKeys, type ProviderFundingEvidence } from '../data/providerProfileEvidence';
import { ProviderGrants } from '../components/profile/ProviderPublicSources';

test('every procurement field is registered, typed and publicly attributable', () => {
  const contract = mapping.categories.procurement;
  assert.deepEqual(contract.fieldDefinitions.map(row => row.id), contract.fields);
  for (const provider of procurementEvidenceCycle) for (const row of provider.procurement!) {
    assert.match(row.source.url, /^https:\/\//);
    assert.ok(row.source.excerpt && row.source.date && row.retrievedOn);
    for (const field of contract.fieldDefinitions) {
      const value = row[field.path as keyof typeof row];
      if (field.required) assert.notEqual(value, undefined, field.id);
      if (value === undefined) continue;
      assert.equal(typeof value, field.type === 'currency' ? 'number' : 'string', field.id);
      if (field.type === 'date') assert.match(String(value), /^\d{4}-\d{2}-\d{2}$/);
      if ('values' in field) assert.ok(field.values?.includes(String(value)), field.id);
    }
    const registered = new Set(contract.fieldDefinitions.map(field => field.path));
    for (const key of Object.keys(row).filter(key => key !== 'source')) assert.ok(registered.has(key), 'Unmapped field ' + key);
    const metadata = procurementMetadata(row);
    assert.ok(metadata.some(([label, value]) => label === 'Transaction reference' && value === row.transactionId));
  }
});
test('shared public and workspace paths retain the same complete procurement observations', () => {
  for (const row of procurementEvidenceCycle) {
    const evidence = findProviderEvidenceByConfirmedKeys([row.registryKey]);
    assert.deepEqual(evidence?.procurement, row.procurement);
    const values = procurementMetadata(evidence!.procurement![0]);
    const markup = renderToStaticMarkup(React.createElement('dl', null, ...values.filter(([, value]) => value !== undefined)
      .map(([label, value]) => React.createElement('div', { key: label }, label, ': ', value))));
    assert.match(markup, /Transaction reference/);
    assert.doesNotMatch(markup, /undefined|null/);
  }
  const root = new URL('../components/', import.meta.url);
  assert.match(readFileSync(new URL('FocusedProviderProfile.tsx', root), 'utf8'), /activeSection === 'purchasing'.*ProviderProcurementEvidence/);
  assert.match(readFileSync(new URL('profile/ProviderRecord.tsx', root), 'utf8'), /ProviderEquipmentFunding evidence=\{evidence\}/);
});

test('Chicago payment summaries are linked to the award without claiming delivery', () => {
  const chicago = findProviderEvidenceByConfirmedKeys(['FDID:IL:CS931'])!;
  const linked = chicago.funding!.filter(row => row.transactionId === chicago.procurement?.[0].transactionId);
  const payments = linked.filter(row => row.status === 'Reported expenditure');
  assert.equal(linked.filter(row => row.status === 'Awarded' && row.amount === 10000000).length, 1);
  assert.equal(linked.length, 4);
  assert.equal(payments.length, 3);
  assert.ok(payments.every(row => row.status === 'Reported expenditure' && row.amount !== undefined && row.source.url.includes('/payments')));
  assert.equal(payments.reduce((sum, row) => sum + (row.amount ?? 0), 0), 9399198.4);
  const component = readFileSync(new URL('../components/profile/ProviderEquipmentFunding.tsx', import.meta.url), 'utf8');
  assert.match(component, /\['Transaction reference', entry\.transactionId\]/);
  assert.match(component, /Approval, award, payment, order and delivery are separate events/);
  assert.match(component, /not added to an authorization or contract ceiling/);
  assert.match(component, /No delivery is implied/);
});

test('Grant history renders reviewed state awards and FEMA funding revisions under their actual scopes', () => {
  Object.assign(globalThis, { React });
  const provider = findProviderEvidenceByConfirmedKeys(['FDID:FL:52021'])!;
  const reviewed = provider.funding?.find(row => row.identityReview && row.status === 'Awarded');
  assert.ok(reviewed);
  const funding: ProviderFundingEvidence[] = [
    { ...reviewed, title: 'Reviewed Florida award fixture' },
    { title: 'FEMA Assistance to Firefighters fixture', evidenceType: 'fema-afg', evidenceId: 'afg-fixture', status: 'Awarded', basis: 'Reported agency recipient', source: reviewed.source },
    { title: 'FEMA Public Assistance revision fixture', evidenceType: 'fema-public-assistance', evidenceId: 'pa-fixture', status: 'De-obligation', amount: -300, basis: 'Worksheet version', source: reviewed.source },
    { title: 'Other documented award fixture', status: 'Awarded', basis: 'Retained award', source: reviewed.source },
  ];
  const markup = renderToStaticMarkup(React.createElement(QueryClientProvider, { client: new QueryClient() },
    React.createElement(ProviderGrants, { state: 'FL', name: provider.registryName, evidence: { ...provider, funding } })));
  const stateAwards = markup.split('<h3>Reviewed public state EMS awards</h3>')[1]?.split('</ol>')[0] ?? '';
  const federalAwards = markup.split('<h3>FEMA funding records linked to this provider</h3>')[1]?.split('</ol>')[0] ?? '';
  assert.match(stateAwards, /Reviewed Florida award fixture/);
  assert.doesNotMatch(stateAwards, /FEMA/);
  assert.match(federalAwards, /FEMA Assistance to Firefighters fixture/);
  assert.match(federalAwards, /FEMA Public Assistance revision fixture/);
  assert.match(federalAwards, /De-obligation/);
  assert.match(markup, /<h3>Other linked awards<\/h3>.*Other documented award fixture/);
});
