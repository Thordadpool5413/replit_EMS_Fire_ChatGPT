import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {DealDiscoveryWorkspace} from './DealDiscoveryWorkspace';
import {CoachingSourceContext} from '../FieldCoachingPanel';
import {reviewedProviderGeography} from '../../services/reviewedProviderGeography';
import {buildProviderSourceContext} from '../../services/providerSourceContext';
import type {PublicBrief} from '../../services/publicFieldLineage';
import type {Agency} from '../../types';
import type {ProviderProfileRef} from '../../navigation/providerProfileUrl';

test('TPS and coaching render the same source observation and limitation from the shared cache',()=>{
 const ref:ProviderProfileRef={state:'IA',source:'registry',id:'usfa:IA:85010'};
 const brief={geographyCandidates:reviewedProviderGeography(ref),unavailable:[]} as unknown as PublicBrief;
 const context=buildProviderSourceContext(ref,brief,undefined);
 const observation=context.observations.find(o=>o.groupId==='reviewed-provider-geography')!;
 const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
 client.setQueryData(['provider-source-context',ref.state,ref.source,ref.id],context);
 const agency={id:'fixture-85010',name:'Nevada Fire Department',stateCode:'IA'} as Agency;
 const render=(element:React.ReactNode)=>renderToStaticMarkup(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
 for(const html of [render(<DealDiscoveryWorkspace agency={agency} sourceRecord={ref}/>),render(<CoachingSourceContext record={ref}/>)]) {
  assert.ok(html.includes(observation.observationId));
  assert.ok(html.includes(observation.revisionId));
  assert.ok(html.includes('Not an assigned provider county'));
  assert.ok(html.includes('19169'));
  assert.ok(html.includes('#sources'));
 }
 const withheld=render(<CoachingSourceContext/>);
 assert.match(withheld,/No unique provider source identity/);
 assert.ok(!withheld.includes(observation.observationId));
 const unresolved=render(<DealDiscoveryWorkspace agency={agency}/>);
 assert.match(unresolved,/No unique verified provider identity/);
 assert.ok(!unresolved.includes(observation.observationId));
 client.clear();
});
