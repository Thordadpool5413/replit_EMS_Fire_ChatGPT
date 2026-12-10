import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRetainedMedicaidYears,retainedMedicaidRows,medicaidDiscoveryFacts,loadRetainedMedicaidYears} from './retainedOrganizationBilling';
test('exact annual retained values and consecutive positive denominators are preserved',()=>{
 const history={'2019':[1,100],'2020':[0,-100],'2021':[5,0],'2023':[10,1200],'2024':[0,0]};
 const rows=retainedMedicaidRows(parseRetainedMedicaidYears(history));
 assert.deepEqual(rows.map(r=>[r.year,r.claimLines,r.paidCents]),[['2024',0,0],['2023',10,1200],['2021',5,0],['2020',0,-100],['2019',1,100]]);
 assert.equal(rows[0].lineChange,-1);assert.equal(rows[0].paymentChange,-1);
 assert.equal(rows[1].lineChange,undefined);assert.equal(rows[2].lineChange,undefined);assert.equal(rows[2].paymentChange,undefined);
 assert.equal(rows[3].paymentChange,-2);
 const facts=medicaidDiscoveryFacts('1649261744',history as Record<string,[number,number]>);
 assert.equal(facts.length,rows.length);assert.deepEqual(facts.map(f=>f.source.date),rows.map(r=>r.year));
 assert.match(facts[0].detail,/0 published.*\$0\.00 paid/);
 assert.match(facts[3].detail,/-\$1\.00 paid/);
 assert.ok(facts.every(f=>f.detail.includes('Billing NPI 1649261744')&&f.detail.includes('not operating-provider revenue')));
});
test('malformed annual values fail instead of disappearing from claims and Discovery',()=>{
 for(const invalid of [null,[],{'2024':[1.5,100]},{'2024':[1,100,2]},{'2024':[1,NaN]},{'2024':[1,Number.MAX_SAFE_INTEGER+1]},{'bad':[1,100]},{'2024':['1',100]}])assert.throws(()=>parseRetainedMedicaidYears(invalid));
 assert.deepEqual(parseRetainedMedicaidYears({}),{});
});
test('canonical retained NPI loader validates selected history and preserves other identities separately',async t=>{
 const fetch=t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({'1649261744':{'2024':[0,-100]},'1649261745':{'2024':[1.5,100]}})));
 assert.deepEqual(await loadRetainedMedicaidYears('1649261744'),{'2024':[0,-100]});
 assert.equal(fetch.mock.calls.length,1);
 assert.match(String(fetch.mock.calls[0].arguments[0]),/data\/medicaid\/16\.json$/);
});
