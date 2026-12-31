import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {loadPublicProviderProfile,type PublicProviderProfile} from './publicProviderProfile';
import {stateEmsDepth} from './stateEmsDepth';

// Exercise the real profile loaders, using only the checked-in source editions.
async function fixture(state:'OH'|'MA'|'FL',id:string) {
  const ref={state,id,source:'state-ems' as const};
  const original=globalThis.fetch;
  globalThis.fetch=async input=>{
    const path=String(input).replace(/^\//,'');
    assert.match(path,/^registry\/[\w./-]+$/);
    assert.ok(!path.includes('..'));
    return new Response(readFileSync(new URL('../../public/'+path,import.meta.url)));
  };
  try{
    const row=await loadPublicProviderProfile(ref);
    assert.ok(row?.identity);
    return {ref,row};
  }finally{
    globalThis.fetch=original;
  }
}

test('Ohio headquarters are only localities. Blank levels and marked cities stay unresolved',async()=>{
  const {ref,row}=await fixture('OH','70-M179');
  const before=structuredClone(row);
  const {facts,checks}=stateEmsDepth(ref,[row]);
  assert.deepEqual(facts.map(f=>f.key),['organization.relationship']);
  assert.match(facts[0].value,/headquarters locality · Mansfield/);
  assert.match(facts[0].scope,/STATE-EMS:OH:agency-code:70-M179/);
  assert.equal(checks[0].source.date,'2026-05-05');
  assert.match(checks[0].question,/2026-05-05.*70-M179.*service level, if any/);
  assert.doesNotMatch(checks[0].value,/ALS|BLS|nontransport|non-transport/i);
  assert.deepEqual(row,before);
  const marked=await fixture('OH','08-E008');
  const check=stateEmsDepth(marked.ref,[marked.row]);
  assert.deepEqual(check.facts,[]);
  assert.match(check.checks[0].value,/\*RIPLEY/);
  assert.match(check.checks[0].question,/original city/);
  const emt=await fixture('OH','25-E201');
  assert.match(stateEmsDepth(emt.ref,[emt.row]).checks[0].value,/Listed level EMT/);
  assert.deepEqual(stateEmsDepth(ref,[{...row,withholdGeography:true}]).facts,[]);
  const merged=await fixture('OH','18-092');
  assert.deepEqual(stateEmsDepth(merged.ref,[merged.row]),{facts:[],checks:[]});
});

test('Massachusetts preserves organization address, ownership category and credential dates without transferring them to the operator',async()=>{
  const {ref,row}=await fixture('MA','AMB-3067');
  const {facts,checks}=stateEmsDepth(ref,[row]);
  assert.deepEqual(facts.map(f=>f.key),['organization.relationship']);
  assert.match(facts[0].value,/Abington Fire Rescue.*Municipal/);
  assert.equal(facts[0].source.date,'2026-11-28');
  assert.ok(facts[0].scope.includes(row.identity!.licenseIssuedAt!));
  assert.ok(checks[0].value.includes(row.identity!.licenseExpiresAt!));
  assert.match(checks[0].question,/AMB-3067.*2026-11-28/);
  const missingCategory={...row,registryFields:row.registryFields?.filter(f=>f.label!=='Service ownership type')};
  assert.deepEqual(stateEmsDepth(ref,[missingCategory]).facts,[]);
  const mail=await fixture('MA','AMB-3651');
  const result=stateEmsDepth(mail.ref,[mail.row]);
  assert.match(result.facts[0].scope,/P.O. Box 119.*Registration only/);
  assert.match(result.checks[0].question,/mailing address/);
  for(const id of ['AMB-3443','AMB-3933']){
    const stale=await fixture('MA',id);
    const review=stateEmsDepth(stale.ref,[stale.row]);
    assert.equal(review.facts[0].key,'organization.relationship');assert.match(review.checks[0].question,/operational at the export date/);
    assert.match(review.checks[0].question,/“Current” after the listed expiration/);
    assert.ok(review.checks[0].value.includes(stale.row.identity!.licenseExpiresAt!));
  }
});

test('Florida reports the original DBA and AKA spelling. Postal boxes and conflicting geography supply no operating relationship',async()=>{
  for(const id of ['4301','4411','3802']){
    const {ref,row}=await fixture('FL',id);
    const {facts,checks}=stateEmsDepth(ref,[row]);
    assert.deepEqual(facts.map(f=>f.key),['organization.relationship']);
    assert.equal(facts[0].value,row.registryFields?.find(f=>f.label==='License name as reported')?.value);
    assert.match(facts[0].value,/ Dba | Aka /);
    assert.match(checks[0].question,/2026-11-24.*postal address/);
    assert.equal(checks[0].source.date,'2026-11-24');
  }
  const mail=await fixture('FL','10066');
  assert.deepEqual(stateEmsDepth(mail.ref,[mail.row]).facts,[]);
  const conflict=await fixture('FL','10095');
  const review=stateEmsDepth(conflict.ref,[conflict.row]);
  assert.deepEqual(review.facts,[]);
  assert.match(review.checks[0].value,/License county Manatee · Street match Sarasota County/);
  assert.match(review.checks[0].question,/before routing/);
});

test('fail closed for mismatched keys, organizations, source editions, dates and ambiguous rows',async()=>{
  for(const sample of [await fixture('OH','25-E201'),await fixture('MA','AMB-3067'),await fixture('FL','4411')]){
    const {ref,row}=sample;
    const id=row.identity!;
    const empty={facts:[],checks:[]};
    const changes:Partial<PublicProviderProfile>[]=[
      {registryKey:row.registryKey+'1'}, {identifier:row.identifier+'1'}, {identity:undefined},
      {name:'Other agency'},{city:'Other place'},{stateCode:'VT'},
      {source:{...row.source,date:'2028-01-01'}},{source:{...row.source,url:'https://other.invalid'}},
      {identity:{...id,sourceAuthority:'Unknown'}},{identity:{...id,identifier:'other'}},
      {identity:{...id,licenseIssuedAt:'2026-02-30'}},{identity:{...id,licenseExpiresAt:'1900-01-01'}},
      {identity:{...id,retrievedAt:'2025-01-01'}},{identity:{...id,stateCode:'ME'}},
    ];
    for(const change of changes)assert.deepEqual(stateEmsDepth(ref,[{...row,...change}]),empty);
    assert.deepEqual(stateEmsDepth(ref,[row,row]),empty);
    assert.deepEqual(stateEmsDepth({...ref,source:'registry'},[row]),empty);
  }
});
