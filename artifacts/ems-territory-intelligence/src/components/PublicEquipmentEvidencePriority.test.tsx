import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ProviderEquipmentEvidence } from '../data/providerProfileEvidence';
import {findProviderEvidenceByConfirmedKeys} from '../data/providerProfileEvidence';
import {discoveryFacts} from '../services/discoveryEvidence';
import {commercialProviderPlan} from '../services/commercialTerritoryPlanning';
import {buildProviderSourceContext,formatSourceContext} from '../services/providerSourceContext';
import type {PublicBrief} from '../services/publicFieldLineage';
import { buildPortfolioEquipmentPriority } from '../services/portfolioEquipmentPriority';
import { qualifyProviderOpportunities } from '../services/opportunityQualification';
import { PublicEquipmentEvidencePriority,PortfolioDocumentReferences,PortfolioDocumentaryPurchasingRecords } from './PublicEquipmentEvidencePriority';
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


test('actual Mesa procurement remains restricted through profile, Discovery, TPS and coaching context',()=>{
 const provider=findProviderEvidenceByConfirmedKeys(['FDID:AZ:08183']);
 assert.ok(provider);
 const equipment=provider.equipment??[];
 const project='mesa-council-26-0725';
 const item=equipment.find(r=>r.assetContext?.capitalProject?.projectId===project);
 assert.ok(item);assert.equal(item.model,'LUCAS 3');assert.equal(item.quantity,undefined);
 const plan=commercialProviderPlan(equipment,'2026-12-08');
 const action=plan.find(a=>a.q.projectId===project);
 assert.ok(action);assert.equal(action.outcome,'restricted-purchasing');assert.equal(action.band,'monitor');
 assert.equal(action.motion,'none');assert.equal(action.q.funding,undefined);assert.equal(action.q.remaining,undefined);
 assert.equal(action.q.deadline,undefined);
 const facts=discoveryFacts(provider);
 const evidence=facts.find(f=>f.topic==='Capital planning'&&f.detail.includes(project)&&f.detail.includes('Restricted purchasing opportunity'));
 assert.ok(evidence);assert.equal(evidence.source.url,item.source.url);
 const ref={state:'AZ',source:'registry',id:'usfa:AZ:08183'} as const;
 // Use the real provider's source data, not a synthetic commercial event.
 const context=buildProviderSourceContext(ref,{evidence:provider,evidenceRegistryKey:provider.registryKey,facts:[],records:[]} as unknown as PublicBrief,undefined);
 const q=context.commercialQualification?.find(q=>q.projectId===project);
 assert.ok(q);assert.equal(q.outcome,'restricted-purchasing');
 const preparation=formatSourceContext(context);
 for(const expected of [project,'Monitor committed or restricted purchase','Available funding',item.source.url])assert.ok(preparation.toLowerCase().includes(expected.toLowerCase()),expected);
 const html=renderToStaticMarkup(<CommercialOpportunitySummary items={[q]} projectRecords={equipment}/>);
 assert.match(html,/data-outcome="restricted-purchasing"/);
 assert.match(html,/LUCAS 3|876,500/);
 assert.doesNotMatch(html,/data-outcome="active-competitive"/);
});

test('reference-only providers have their own actionable queue and exact equipment route',()=>{
 const snapshot=buildPortfolioEquipmentPriority([{
   ref:{state:'OR',source:'registry',id:'usfa:OR:12345'},name:'Document Only Oregon Provider',city:'Example',countyFips:'41051',kind:'fire',equipment:[],documentReferenceFamilies:['aed','ventilator']
 }]);
 const html=renderToStaticMarkup(<PublicEquipmentEvidencePriority initialSnapshot={snapshot}/>);
 assert.match(html,/data-testid="documentary-equipment-research-queue"/);
 assert.match(html,/1 provider profiles · 2 reference-only product categories/);
 assert.match(html,/Document Only Oregon Provider/);
 assert.match(html,/Research only/);
 assert.match(html,/#equipment/);
 assert.match(html,/not installed inventory, an incumbent, or a qualified opportunity/);
 assert.match(html,/Current verified active notice<\/dt><dd[^>]*>0\s*\/\s*1/);
});

test('active equipment view displays vendor counts against the full canonical denominator',()=>{
 const snapshot=buildPortfolioEquipmentPriority([
 {ref:{state:'FL',source:'registry',id:'usfa:FL:12345'},name:'Reported inventory',city:'Example',kind:'fire',equipment:[{...row('monitor','ZOLL'),status:'In service reported'}]},
 {ref:{state:'FL',source:'registry',id:'usfa:FL:12346'},name:'Unknown inventory',city:'Example',kind:'fire',equipment:[]}
 ]);
 const html=renderToStaticMarkup(<PublicEquipmentEvidencePriority initialSnapshot={snapshot}/>);
 assert.match(html,/data-testid="vendor-penetration-monitor"/);
 assert.match(html,/ZOLL: 1 reported profiles · 50\.00% of directory · 100\.00% of recognized-maker profiles/);
 assert.match(html,/Neither measures total market share or a live installed-base census/);
 assert.match(html,/In-service status reported \(all dates and asset scopes\)/);
});

import {providerEquipmentReferenceRows} from '../services/equipmentSourceRecovery';
test('geographic report renders original procurement document values, separate from device ownership',()=>{
 const refs=providerEquipmentReferenceRows({registryKey:'FDID:FL:1',registryName:'Test',procurement:[{evidenceId:'contract-1',transactionId:'p-1',title:'Medical procurement',details:'2 LIFEPAK 35',status:'Awarded',amount:40000,amountBasis:'Contract ceiling',eventDate:'2025-01-01',startsOn:'2025-01-02',endsOn:'2028-01-02',retrievedOn:'2025-02-03',source:{label:'City purchasing record',date:'2025-01-01',url:'https://example.gov/p-1'}}]});
 const html=renderToStaticMarkup(<PortfolioDocumentReferences references={refs}/>);
 for(const value of ['contract-1','2 LIFEPAK 35','Literal count in source text: 2','2025-01-02','2028-01-02','not a device warranty or acquisition date','https://example.gov/p-1'])assert.ok(html.includes(value),value);
 const snapshot=buildPortfolioEquipmentPriority([{ref:{state:'FL',source:'registry',id:'usfa:FL:12345'},name:'Test provider',city:'Example',kind:'fire',countyFips:'12009',equipment:[],documentReferenceFamilies:['monitor'],documentReferences:refs}]);
 const report=renderToStaticMarkup(<PublicEquipmentEvidencePriority initialSnapshot={snapshot}/>);
 assert.match(report,/data-testid="portfolio-equipment-original-documents"/);
 assert.match(report,/contract-1/);
 assert.equal(snapshot.equipmentRecordCount,0);
});

import {portfolioDocumentaryPurchasingRecords} from '../services/portfolioEquipmentPriority';
test('document-linked grant and procurement amounts render with native status and original revision values',()=>{
 const source={label:'Original public document',date:'2025-02-01',url:'https://example.gov/award'};
 const evidence={registryKey:'FDID:FL:1',registryName:'Example',funding:[{title:'AED grant',evidenceId:'grant-123',status:'Awarded' as const,amount:23500,stateAward:15000,localMatch:8500,projectTotal:23500,recipient:'Example FD',basis:'Original award',source,previousReports:[{amount:22000,localMatch:7000,projectTotal:29000,note:'Earlier report',source}]}],procurement:[{evidenceId:'contract-987',transactionId:'proc-987',title:'AED procurement',details:'Two AEDs',status:'Awarded' as const,amount:48000,amountBasis:'Contract ceiling' as const,eventDate:'2025-02-01',startsOn:'2025-02-02',endsOn:'2028-02-02',retrievedOn:'2025-02-02',source}]};
 const refs=providerEquipmentReferenceRows(evidence),records=portfolioDocumentaryPurchasingRecords(evidence);
 const html=renderToStaticMarkup(<PortfolioDocumentaryPurchasingRecords records={records}/>);
 for(const value of ['$23,500.00','$15,000.00','Example FD','$22,000.00','$7,000.00','$29,000.00','Contract ceiling','48,000','2028-02-02','not installed inventory','not expenditure'])assert.ok(html.includes(value),value);
 const snapshot=buildPortfolioEquipmentPriority([{ref:{state:'FL',source:'registry',id:'usfa:FL:12345'},name:'Example',city:'Example',kind:'fire',countyFips:'12009',equipment:[],documentReferenceFamilies:['aed'],documentReferences:refs,documentaryPurchasingRecords:records}]);
 const report=renderToStaticMarkup(<PublicEquipmentEvidencePriority initialSnapshot={snapshot}/>);
 assert.match(report,/data-testid="portfolio-original-purchasing-records"/);
 assert.match(report,/23,500/);
 assert.equal(snapshot.equipmentRecordCount,0);
});
