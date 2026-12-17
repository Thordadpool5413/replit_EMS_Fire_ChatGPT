import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {publicDepartmentLeadership} from '../../data/providerLeadership';
import {findProviderEvidenceByConfirmedKeys,type ProviderContact} from '../../data/providerProfileEvidence';
import {projectPublicFields,type PublicBrief} from '../../services/publicFieldLineage';
import {makeContext,routeKey,type ProviderRef} from '../../services/providerSourceContextCore';
import {functionalGroups} from '../../services/functionalSourceDestinations';
import {discoveryFacts} from '../../services/discoveryEvidence';
import {ProviderPeople} from './ProviderPublicSources';
import {FieldGroupRows} from './ProviderFieldLineage';

test('retained leadership limitations and corroboration reach real contact, functional and Discovery consumers',()=>{
 let authority=0,validation=0,corroboration=0;
 for(const row of publicDepartmentLeadership){
  const evidence=findProviderEvidenceByConfirmedKeys([row.registryKey]);
  assert.ok(evidence,row.registryKey);
  for(const c of row.contacts??[]){
   const exact:ProviderContact[]=evidence.contacts?.filter((x:ProviderContact)=>x.role===c.role&&x.name===c.name&&x.source.url===c.source.url&&x.phone===c.phone)??[];
   assert.equal(exact.length,1,row.registryKey);
   assert.deepEqual(exact[0],c);
  }
  const projection=projectPublicFields({payments:[],facts:[],evidence} as unknown as PublicBrief);
  const [,state,fdid]=row.registryKey.split(':');
  const ref:ProviderRef={state,source:'registry',id:'usfa:'+state+':'+fdid};
  const context=makeContext(ref,'?profile='+encodeURIComponent(routeKey(ref)),[projection]);
  const group=projection.groups.find(g=>g.id==='people')!;
  for(const field of ['authority','endUserValidationRequired','corroborationUrl']){
   assert.equal(projection.counts.unmapped['people:'+field],undefined);
   const expected=(row.contacts??[]).filter(c=>c[field as keyof typeof c]!==undefined).length;
   const observed=group.rows.filter(fields=>fields.some(f=>f.field===field)).length;
   assert.equal(observed,expected,row.registryKey+':'+field);
   if(field==='authority')authority+=observed;
   else if(field==='endUserValidationRequired')validation+=observed;
   else corroboration+=observed;
  }
  for(const mode of ['public','saved'] as const){
   const delivered=functionalGroups(context,mode,mode==='public'?'people':'decision_makers');
   assert.ok(delivered.some(g=>g.id==='people'));
   const html=renderToStaticMarkup(<FieldGroupRows group={group} limit={100} observations={context.observations.filter(o=>o.groupId==='people')} showScope/>);
   assert.match(html,/data-source-field="authority"/);
   assert.match(html,/data-source-field="endUserValidationRequired"/);
   assert.match(html,/not-established/);
  }
  const people=renderToStaticMarkup(<ProviderPeople evidence={row}/>);
  assert.match(people,/Purchasing authority not established/);
  assert.match(people,/Confirm current role and contact details/);
  const facts=discoveryFacts(evidence).filter(f=>f.topic==='People');
  for(const person of row.contacts?.filter(c=>c.name)??[]){
   const fact=facts.find(f=>f.detail.includes(person.name!)&&f.source.url===person.source.url);
   assert.ok(fact);
   assert.match(fact.detail,/Purchasing authority not established/);
   if(person.corroborationUrl){
    assert.ok(people.includes(person.corroborationUrl));
    assert.ok(fact.detail.includes(person.corroborationUrl));
   }
  }
 }
 assert.deepEqual({authority,validation,corroboration},{authority:28,validation:28,corroboration:1});
});
