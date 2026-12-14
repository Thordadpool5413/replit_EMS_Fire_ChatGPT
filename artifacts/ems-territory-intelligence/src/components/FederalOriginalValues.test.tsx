import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {federalOriginalValues} from '../services/federalOriginalValues';
import {FederalOriginalValueRows} from './FederalOriginalValues';
import {federalGeographicDetails} from '../services/retainedFederalAwardDetail';
import {selectFederalGrantArchive} from '../services/retainedFederalGrantArchive';
test('original federal value renderer preserves zeros, signs, missing values and native nested positions',()=>{
 const record={id:'CONT_AWD_example',fields:{totalObligation:0,totalOutlay:null,description:'<Original> & retained',unknown:'do not render'},transactionHistory:{rows:[{obligation:-25,description:''},{obligation:10,description:'Second action'}]}};
 const p=federalOriginalValues('federalAwardDetail',record);
 assert.equal(p.withheld['federalAwardDetail.fields.unknown'],1);
 assert.deepEqual(p.rows.filter(r=>r.field.endsWith('.obligation')).map(r=>[r.path,r.value]),[['federalAwardDetail.transactionHistory.rows[1].obligation',-25],['federalAwardDetail.transactionHistory.rows[2].obligation',10]]);
 const html=renderToStaticMarkup(<FederalOriginalValueRows rows={p.rows}/>);
 for(const v of ['>0</dd>','>-25</dd>','Not reported (null)','Empty source string','&lt;Original&gt; &amp; retained','data-federal-original-kind="null"'])assert.ok(html.includes(v),v);
 assert.ok(!html.includes('do not render'));
});
test('federal geographic selectors reject invalid mixed county and state requests',()=>{
 const contracts={records:[{id:'example',fields:{recipientState:'FL',recipientCountyFips:'12009',performanceState:'GA',performanceCountyFips:'13001'}}]} as Parameters<typeof federalGeographicDetails>[0];
 assert.deepEqual(federalGeographicDetails(contracts,'all','12009'),[]);
 assert.deepEqual(federalGeographicDetails(contracts,'GA','12009'),[]);
 assert.equal(federalGeographicDetails(contracts,'FL','12009').length,1);
 assert.equal(federalGeographicDetails(contracts,'GA','13001').length,1);
 const archive={records:[{femaSourceUrl:'example',rows:[{nativeObservationKey:'a',recipientState:'FL',recipientCountyFips:'12009',performanceState:'GA',performanceCountyFips:'13001'},{nativeObservationKey:'b',recipientState:'FL',recipientCountyFips:'12011',performanceState:null,performanceCountyFips:null}]}]} as Parameters<typeof selectFederalGrantArchive>[0];
 assert.deepEqual(selectFederalGrantArchive(archive,'all','12009'),[]);
 assert.deepEqual(selectFederalGrantArchive(archive,'FL','12009')[0].rows.map(r=>r.nativeObservationKey),['a']);
 assert.deepEqual(selectFederalGrantArchive(archive,'GA','13001')[0].rows.map(r=>r.nativeObservationKey),['a']);
 assert.equal(selectFederalGrantArchive(archive,'all')[0].rows.length,2);
});
