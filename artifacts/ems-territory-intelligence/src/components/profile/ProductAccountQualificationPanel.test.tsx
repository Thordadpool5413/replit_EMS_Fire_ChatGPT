import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {makeContext,type ProviderRef} from '../../services/providerSourceContextCore';
import {collectProductAccountEvidence} from '../../services/productAccountQualification';
import {ProductAccountQualificationPanel} from './ProductAccountQualificationPanel';
test('product account preparation is functional on an empty canonical account and does not assert absence',()=>{
 const ref:ProviderRef={state:'OR',source:'registry',id:'usfa:OR:12345'};
 const c=makeContext(ref,'?profile='+encodeURIComponent('OR/registry/usfa:OR:12345'),[]);
 const html=renderToStaticMarkup(<ProductAccountQualificationPanel context={{...c,productAccountEvidence:collectProductAccountEvidence(c.observations)}} focus="ventilator"/>);
 assert.match(html,/data-testid="product-account-qualification"/);
 assert.match(html,/data-product-family="ventilator"/);
 assert.match(html,/data-product-basis="exploratory"/);
 assert.match(html,/No product-specific equipment or purchasing requirement is established in the loaded evidence/);
 assert.match(html,/Roles to confirm/);assert.match(html,/Next appropriate action/);
 assert.match(html,/not a sales forecast/);
 assert.equal(renderToStaticMarkup(<ProductAccountQualificationPanel/>),'');
});
