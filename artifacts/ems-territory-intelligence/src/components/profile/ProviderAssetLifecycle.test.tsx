import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {findProviderEvidenceByConfirmedKeys} from '../../data/providerProfileEvidence';
import {ProviderAssetLifecycle,ProviderAssetAllocations} from './ProviderAssetLifecycle';
test('public provider equipment and station views render the same retained apparatus relationships and no fabricated station',()=>{
 const evidence=findProviderEvidenceByConfirmedKeys(['FDID:ME:C0260']);
 const html=renderToStaticMarkup(<ProviderAssetLifecycle evidence={evidence}/>);
 for(const value of ['Asset lifecycle and deployment evidence','Engine 3','Ladder 4','Reported allocation: 1','No verified station assignment','Dated reported inventory','Requested quantity'])assert.ok(html.includes(value),value);
 const locations=renderToStaticMarkup(<ProviderAssetAllocations evidence={evidence}/>);
 assert.match(locations,/Engine 3/);assert.match(locations,/Ladder 4/);assert.match(locations,/No verified station assignment/);
});
