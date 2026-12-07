import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ProviderEquipmentEvidence } from '../data/providerProfileEvidence';
import { buildPortfolioEquipmentPriority } from '../services/portfolioEquipmentPriority';
import { PublicEquipmentEvidencePriority } from './PublicEquipmentEvidencePriority';

const row = (category: ProviderEquipmentEvidence['category'], manufacturer: string): ProviderEquipmentEvidence => ({
  category,
  manufacturer,
  model: category === 'aed' ? 'HeartStart FR3' : 'LIFEPAK 15',
  quantity: 4,
  status: 'Purchase documented',
  details: 'The public record describes a completed procurement action.',
  ...(category === 'aed' ? { approvedOn: '2025-05-01', deployment: 'Four units assigned to field vehicles' } : {}),
  source: { label: 'City council record', date: '2026-01-15', url: 'https://example.gov/records/1' },
});

test('equipment priority view includes competitors, source details, and exact provider routes', () => {
  const snapshot = buildPortfolioEquipmentPriority([{
    ref: { state: 'WA', source: 'registry', id: 'usfa:WA:17M04' },
    name: 'City of Bothell Fire Department',
    city: 'Bothell',
    countyFips: '53033',
    countyName: 'King',
    associatedCounties:[{fips:'53061',name:'Snohomish'}],
    kind: 'fire',
    equipment: [row('aed', 'Philips'), row('monitor', 'Stryker / Physio-Control')],
  }]);
  const html = renderToStaticMarkup(<PublicEquipmentEvidencePriority initialSnapshot={snapshot} />);
  for (const value of [
    'Portfolio-relevant equipment evidence',
    'Includes every manufacturer',
    'City of Bothell Fire Department',
    'Philips HeartStart FR3',
    'Stryker / Physio-Control LIFEPAK 15',
    'City council record',
    'King',
    'Snohomish',
    'not a service-area claim',
    'select-equipment-evidence-county',
    'Reported dates:',
    'Approved: 2025-05-01',
    'Four units assigned to field vehicles',
    '?profile=WA%2Fregistry%2Fusfa%3AWA%3A17M04',
  ]) assert.ok(html.includes(value), value);
});

test('equipment queue is explicit that historical and planned records do not prove installed stock', () => {
  const snapshot = buildPortfolioEquipmentPriority([{
    ref: { state: 'TX', source: 'registry', id: 'usfa:TX:DZ704' },
    name: 'Odessa Fire Department',
    city: 'Odessa',
    kind: 'fire',
    equipment: [{
      ...row('aed', 'ZOLL'),
      manufacturer: undefined,
      model: undefined,
      quantity: undefined,
      supplier: undefined,
      status: 'Purchase approved',
    }],
  }]);
  const html = renderToStaticMarkup(<PublicEquipmentEvidencePriority initialSnapshot={snapshot} />);
  assert.match(html, /not a complete inventory/i);
  assert.match(html, /not proof of current installed equipment/i);
  assert.match(html, /Not named in this source/);
  assert.match(html, /Not stated in this source/);
});

test('equipment coverage renders all four families even for a provider without evidence',()=>{
 const snapshot=buildPortfolioEquipmentPriority([{
   ref:{state:'FL',source:'registry',id:'usfa:FL:12345'},name:'Unknown Equipment Department',city:'Example',countyFips:'12009',countyName:'Brevard',kind:'fire',equipment:[]
 }]);
 const html=renderToStaticMarkup(<PublicEquipmentEvidencePriority initialSnapshot={snapshot}/>);
 assert.match(html,/1 unique directory profiles/);
 assert.match(html,/4 provider and primary equipment category combinations/);
 for(const category of ['aed','monitor','cpr','ventilator'])assert.ok(html.includes('data-testid="equipment-coverage-'+category+'"'));
 assert.match(html,/No structured equipment record/);
 assert.match(html,/Document references only \(research\)/);
 assert.match(html,/Neither evidence type/);
 assert.match(html,/not complete owned inventory/);
 assert.match(html,/Inspect missing evidence/);
});
