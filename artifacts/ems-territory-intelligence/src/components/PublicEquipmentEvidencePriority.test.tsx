import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ProviderEquipmentEvidence } from '../data/providerProfileEvidence';
import { buildPortfolioEquipmentPriority } from '../services/portfolioEquipmentPriority';
import { qualifyProviderOpportunities } from '../services/opportunityQualification';
import { PublicEquipmentEvidencePriority } from './PublicEquipmentEvidencePriority';
import { CommercialOpportunitySummary } from './profile/CommercialOpportunitySummary';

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

test('commercial coverage and cached provider summaries agree at the exact notice cutoff',t=>{
 const day='2026-12-06',deadlineAt=day+'T21:00:00Z',deadline=Date.parse(deadlineAt);
 let now=deadline-1;
 t.mock.method(Date,'now',()=>now);
 const equipment:ProviderEquipmentEvidence={
  ...row('monitor','Stryker'),
  status:'Proposed purchase',
  source:{label:'Original notice',date:day,url:'https://example.gov/notice'},
  assetContext:{scope:'department-allocation',quantityBasis:'requested',capitalProject:{
   projectId:'project-1',sourceRecordId:'notice-1',relationship:'exact-project',scopeId:'line-1',stage:'solicitation-open',eventOn:day,
   noticeId:'bid-1',noticeStatus:'open',procurementMethod:'competitive',officialStatusCheckedOn:day,addendaCheckedOn:day,
   noticeStatusSourceUrl:'https://example.gov/notice',noticeAddendaSourceUrl:'https://example.gov/addenda',noticeAddendaBasis:'Published addenda verified.',
   noticeDeadline:day,noticeDeadlineAt:deadlineAt,noticeTimeZone:'America/New_York',
  }},
 };
 const snapshot=buildPortfolioEquipmentPriority([{
  ref:{state:'FL',source:'registry',id:'usfa:FL:12345'},name:'Fixture provider',city:'Example',kind:'fire',equipment:[equipment],
 }]);
 const cached=qualifyProviderOpportunities([equipment],day,now);
 const queue=()=>renderToStaticMarkup(<PublicEquipmentEvidencePriority initialSnapshot={snapshot}/>);
 const summary=()=>renderToStaticMarkup(<CommercialOpportunitySummary items={cached}/>);
 assert.match(queue(),/Current verified active notice<\/dt><dd[^>]*>1\s*\/\s*1/);
 assert.match(summary(),/data-outcome="active-competitive"/);
 now=deadline;
 assert.match(queue(),/Current verified active notice<\/dt><dd[^>]*>0\s*\/\s*1/);
 assert.match(summary(),/data-outcome="replacement-research"/);
 assert.match(summary(),/Recheck official notice status/);
});
