import assert from 'node:assert/strict';
import test from 'node:test';
import type {ProviderEquipmentEvidence} from '../data/providerProfileEvidence';
import {deviceHistory,reviewGroups} from './visitEvidence';
import {accountNotes} from './accountResearch';
import studies from './accountResearch/studies.json';
import crm from './accountResearch/crm.json';
import notes from './accountResearch/notes.json';

test('each routed review has one topic and the city series stays separate',()=>{
  const keys=new Set([...studies,...notes,...crm].filter(r=>r[0]).map(r=>r[0]+'|'+r[1]));
  const all=Array.from(keys).flatMap(key=>{
    const [route,name]=key.split('|');
    assert.equal(accountNotes(route,'unrelated provider').length,0);
    return accountNotes(route,name);
  });
  const grouped=new Map(reviewGroups(all));
  assert.equal(all.length,198);
  assert.equal(grouped.has('Review source'),false);
  assert.equal(grouped.get('City series · agency unspecified')?.length,1);
  assert.equal(grouped.get('Historical study · separate cohorts')?.length,15);
  const pediatric=grouped.get('Pediatric study · under 18')!;
  assert.equal(pediatric.length,12);
  assert.ok(pediatric.every(n=>n.account==='Columbus Division of Fire'));
  assert.ok(pediatric.some(n=>n.detail.includes('proxy') && n.detail.includes('8 of 38')));
  assert.ok(pediatric.some(n=>n.detail.includes('Survived to discharge')&&n.detail.includes('2 of 38')));
  assert.equal(grouped.get('CRM equipment · verify current assignment')?.length,98);
});

test('receipt, assignment, installation and planned project dates have independent scope',()=>{
  const row:ProviderEquipmentEvidence={
    source:{url:'https://example.org',label:'Fixture',date:'2025'},category:'monitor',status:'Purchase documented',
    details:'Fixture',quantity:3,assetContext:{scope:'response-fleet',quantityBasis:'purchase',
      events:[{kind:'received',date:'2025',note:'Warehouse'}],
      capitalProject:{projectId:'one',sourceRecordId:'A',relationship:'exact-project',stage:'received',
        eventOn:'2025',plannedProjectEndsOn:'2026-10-01',packageAmount:32000}}};
  const history=deviceHistory(row,'Monitor');
  assert.deepEqual(history.deployment,[]);
  assert.match(history.purchasing.join(' '),/received · 2025 · Warehouse/);
  assert.match(history.purchasing.join(' '),/Purchase quantity/);
  assert.match(history.dates.join(' '),/Planned end 2026-10-01/);
  assert.doesNotMatch(history.dates.join(' '),/due|replacement date/i);
  row.assetContext!.capitalProject!.relationship='program-context';
  row.assetContext!.events!.push({kind:'installed',date:'2026',note:'Medic 2'});
  const later=deviceHistory(row,'Monitor');
  assert.deepEqual(later.dates,[]);
  assert.match(later.deployment.join(' '),/installed · 2026 · Medic 2/);
  assert.doesNotMatch(later.purchasing.join(' '),/32,000/);
});
