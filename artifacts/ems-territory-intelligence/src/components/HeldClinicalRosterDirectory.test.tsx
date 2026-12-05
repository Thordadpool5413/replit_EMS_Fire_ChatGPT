import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {HeldClinicalRosterFields} from './HeldClinicalRosterDirectory';
import {scopedHeldClinicalRoster,type HeldClinicalRosterRecord} from '../services/clinicalRosterEvidence';
const row:HeldClinicalRosterRecord={id:'source-row',state:'MO',agency:'Example ambulance district',person:'Source-named physician',role:'Medical Director',sourceUrl:'https://data.mo.gov/resource/example.json',observedOn:'2026-12-02',disposition:'hold_no_unique_name_city_zip_street_match',credential:'00123',rosterScope:'ground',classification:'Ground Ambulance',city:'Example',reportedState:'MO',reportedCounty:'Adair',sourceCounty:'29001'};
test('held roster has geographic delivery independent of a provider or NPI',()=>{
 assert.deepEqual(scopedHeldClinicalRoster([row],'all'),[row]);
 assert.deepEqual(scopedHeldClinicalRoster([row],'MO','29001'),[row]);
 assert.deepEqual(scopedHeldClinicalRoster([row],'OH'),[]);
 assert.deepEqual(scopedHeldClinicalRoster([row],'MO','29003'),[]);
 assert.deepEqual(scopedHeldClinicalRoster([{...row,sourceCounty:undefined}],'MO','29001'),[]);
 const html=renderToStaticMarkup(<HeldClinicalRosterFields row={row}/>);
 assert.match(html,/Source-named physician/);
 assert.match(html,/00123/);
 assert.match(html,/29001/);
 assert.match(html,/not verified by this record/);
 assert.match(html,/Original medical direction roster/);
 assert.doesNotMatch(html,/\?profile=/);
});
test('no inferred source address state, unsafe source link or county assignment',()=>{
 const html=renderToStaticMarkup(<HeldClinicalRosterFields row={{...row,reportedState:'KS',sourceCounty:undefined,sourceUrl:'javascript:alert(1)'}}/>);
 assert.match(html,/Example, KS/);
 assert.match(html,/County association unresolved/);
 assert.doesNotMatch(html,/href=/);
});
