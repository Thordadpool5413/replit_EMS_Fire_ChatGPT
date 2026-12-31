import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareVisitCheck} from './visitCheck.ts';

const plan = {
  name:'Example "Fire", EMS', route:'OH/state-ems/12-113',
  topics:['Clinical performance','Installed equipment','Replacement timing','Purchasing history']
    .map(label=>({label,ask:'Question',status:'Ask',records:[]})),
};
function prepare(fields:Record<string,string>={}) {
  const data = new FormData();
  const sample = {topic:'Service identity', status:'Needs verification',detail:'Check scope',nextStep:'Ask agency',nextDate:'2027-01-04'};
  for (const [k,v] of Object.entries({...sample,...fields})) data.set(k,v);
  return prepareVisitCheck(plan,data,'2026-12-30');
}

test('check stays linked to one profile and never treats a document as independent verification',()=>{
  assert.ok(prepare({status:'Document supplied'}).error);
  assert.ok(prepare({status:'Document supplied',source:'Minutes'}).error);
  assert.ok(prepare({status:'Verified'}).error);
  assert.ok(prepare({detail:'  '}).error);
  const output=prepare({status:'Document supplied',source:'Minutes',sourceDate:'2026-05-11'});
  assert.match(output.text!,/Pending independent review/);
  assert.match(output.csv!,/OH\/state-ems\/12-113/);
});
test('aggregate counts need a defined cohort, positive denominator and valid age and period',()=>{
  const fields={topic:'Clinical performance',numerator:'0',denominator:'16',period:'2025',cohort:'Discharges',age:'Under 18'};
  assert.match(prepare(fields).text!,/Numerator — 0/);
  for(const numerator of ['-1','2.5','1e1','17','']) assert.ok(prepare({...fields,numerator}).error);
  for(const key of ['age','period','cohort','denominator']) assert.ok(prepare({...fields,[key]:''}).error);
  assert.ok(prepare({...fields,denominator:'0'}).error);
});
test('preserves independent device dates and rejects unsupported replacement windows and stale fields',()=>{
  const fields={topic:'Replacement timing',model:'Example monitor',deploymentDate:'2026-02-15',replacementWindow:'FY 2029'};
  assert.ok(prepare(fields).error);
  const output=prepare({...fields,replacementSource:'Capital plan p. 17'});
  assert.match(output.text!,/Deployment date — 2026-02-15/);
  assert.doesNotMatch(output.text!,/Delivery date|Purchase date/);
  assert.doesNotMatch(prepare({...fields,topic:'Service identity'}).csv!,/Example monitor|FY 2029/);
  assert.ok(prepare({...fields,topic:'Purchasing history',deliveryDate:'2026-02-29'}).error);
  assert.ok(prepare({...fields,topic:'Installed equipment',deploymentDate:'2027-01-02'}).error);
});
test('spreadsheet export escapes quotes, newlines, formula prefixes and rejects common contact details',()=>{
  const output=prepare({detail:' \t=2+2\r\ntext',source:'\u200b@ref'});
  assert.equal(output.csv!.split('\n').length,2);
  assert.ok(output.csv!.includes('"Example ""Fire"", EMS"'));
  assert.ok(output.csv!.includes("'=2+2 text") && output.csv!.includes("'@ref"));
  assert.ok(prepare({detail:'Contact office@example.org'}).error);
  assert.ok(prepare({detail:'(614) 555-0123'}).error);
  assert.ok(prepare({detail:'MRN confidential'}).error);
});
