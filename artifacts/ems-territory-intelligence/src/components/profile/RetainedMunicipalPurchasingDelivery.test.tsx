import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import retained from '../../../../../research/financial-intelligence/municipal-monitor-purchasing-observations-2026-12-02.json' with { type: 'json' };
import {findProviderEvidenceByConfirmedKeys,type ProviderEvidence} from '../../data/providerProfileEvidence';
import {retainedMunicipalPurchasingRows,retainedMunicipalPurchasingSearchText} from '../../services/retainedMunicipalPurchasing';
import {projectPublicFields,type PublicBrief} from '../../services/publicFieldLineage';
import {makeContext,routeKey,assertProjectionDelivery,type ProviderRef} from '../../services/providerSourceContextCore';
import {functionalGroups} from '../../services/functionalSourceDestinations';
import {discoveryFacts} from '../../services/discoveryEvidence';
import {buildPortfolioEquipmentPriority,portfolioEquipmentCoverage,portfolioPurchasingContext,portfolioPurchasingEvidence} from '../../services/portfolioEquipmentPriority';
import {RetainedMunicipalPurchasingEvidence} from './RetainedMunicipalPurchasingEvidence';
import {FieldGroupRows} from './ProviderFieldLineage';

test('all original municipal records reach canonical, geographic, functional and preparation consumers without new purchases',()=>{
 for(const original of retained.observations){
  const evidence:ProviderEvidence|undefined=findProviderEvidenceByConfirmedKeys([original.registryKey]);
  assert.ok(evidence,original.registryKey);
  const before=[evidence.equipment?.length,evidence.funding?.length,evidence.procurement?.length];
  const rows=retainedMunicipalPurchasingRows(evidence);
  assert.equal(rows.length,1,original.registryKey);
  const row=rows[0];
  assert.deepEqual(Object.fromEntries(Object.keys(original).map(key=>[key,row[key as keyof typeof row]])),original);
  assert.equal(row.observedOn,retained.observedOn);
  assert.equal(row.limitations,retained.limitations);
  const [,state,fdid]=original.registryKey.split(':');
  const ref:ProviderRef={state,source:'registry',id:'usfa:'+state+':'+fdid};
  const projection=projectPublicFields({payments:[],facts:[],evidence} as unknown as PublicBrief);
  const group=projection.groups.find(g=>g.id==='municipal-purchasing-source');
  assert.ok(group);
  assert.equal(group.rows.length,1);
  assert.equal(Object.keys(projection.counts.unmapped).filter(key=>key.startsWith('municipal-purchasing-source:')).length,0);
  const values=group.rows[0];
  assert.equal(values.find(x=>x.field==='amount')?.value,original.amount);
  assert.equal(values.find(x=>x.field==='quantity')?.value,original.quantity);
  assert.equal(values.find(x=>x.field==='transactionId')?.value,original.transactionId);
  assert.equal(values.find(x=>x.field==='linkedProjectId')?.value,row.linkedProjectId);
  const context=makeContext(ref,'?profile='+encodeURIComponent(routeKey(ref)),[projection]);
  assertProjectionDelivery(context,[projection]);
  const observation=context.observations.find(o=>o.groupId==='municipal-purchasing-source');
  assert.ok(observation);
  assert.equal(observation.source.url,original.sources[0].url);
  assert.equal(observation.source.date,original.sources[0].date);
  assert.equal(observation.identityBasis,'native');
  assert.match(observation.limitation,/not count this contextual row as a second event/);
  assert.ok(context.preparation.some(o=>o.groupId==='municipal-purchasing-source'));
  for(const mode of ['public','saved'] as const){
   assert.ok(functionalGroups(context,mode,mode==='public'?'equipment':'purchasing').some(g=>g.id===group.id));
   const html=renderToStaticMarkup(<FieldGroupRows group={group} limit={10} observations={[observation]} showScope/>);
   assert.ok(html.includes(original.transactionId));assert.ok(html.includes('data-source-field="amount"'));
  }
  const snapshot=buildPortfolioEquipmentPriority([{ref,name:original.registryName,city:original.city,countyFips:original.countyFips,kind:'fire',
   equipment:evidence.equipment??[],purchasingEvidence:portfolioPurchasingEvidence(evidence)}]);
  assert.equal(portfolioEquipmentCoverage(snapshot,'all')?.providerCount,1);
  assert.equal(portfolioEquipmentCoverage(snapshot,state,state+'/'+original.countyFips)?.providerCount,1);
  const portfolioContext=portfolioPurchasingContext(snapshot.providers[0],snapshot.providers[0].equipment);
  assert.deepEqual(retainedMunicipalPurchasingRows(portfolioContext),rows);
  assert.ok(retainedMunicipalPurchasingSearchText(portfolioContext).includes(original.transactionId));
  const rendered=renderToStaticMarkup(<RetainedMunicipalPurchasingEvidence rows={retainedMunicipalPurchasingRows(portfolioContext)}/>);
  assert.ok(rendered.includes(original.transactionId));
  assert.ok(rendered.includes(original.amountBasis));
  assert.ok(rendered.includes(original.sources[0].url));
  assert.match(rendered,/not a second purchase/);
  assert.ok(discoveryFacts(evidence).some(x=>x.topic==='Original purchasing source context'&&x.detail.includes(original.transactionId)&&x.source.url===original.sources[0].url));
  assert.deepEqual([evidence.equipment?.length,evidence.funding?.length,evidence.procurement?.length],before);
 }
});
