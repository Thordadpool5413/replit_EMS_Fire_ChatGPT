import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import {once} from 'node:events';
import {leasedProbe, makeReadinessHandler, needsConnection} from './releaseReadiness';

test('readiness is bounded, coalesced, no-store and does not disclose database errors',async()=>{
 let release:()=>void=()=>{},calls=0;
 const app=express();
 app.get('/ready',makeReadinessHandler(()=>{calls++;return new Promise<void>(resolve=>{release=resolve;});},100));
 app.get('/failure',makeReadinessHandler(async()=>{throw Error('private database detail');}));
 app.get('/healthy',makeReadinessHandler(async()=>{}));
 const server=app.listen(0,'127.0.0.1');
 try{
  await once(server,'listening');const addr=server.address();assert(addr&&typeof addr!=='string');const base='http://127.0.0.1:'+addr.port;
  const slow=await fetch(base+'/ready');assert.equal(slow.status,503);assert.deepEqual(await slow.json(),{status:'unavailable'});
  const concurrent=await fetch(base+'/ready');assert.equal(concurrent.status,503);assert.equal(calls,1);
  release();
  const fail=await fetch(base+'/failure');assert.equal(fail.status,503);assert.equal(fail.headers.get('cache-control'),'no-store');assert.deepEqual(await fail.json(),{status:'unavailable'});
  const ok=await fetch(base+'/healthy');assert.equal(ok.status,200);assert.deepEqual(await ok.json(),{status:'ready'});
 }finally{release();await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
});

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
async function call(handler: ReturnType<typeof makeReadinessHandler>) {
  let status = 0, body: unknown, cache = '';
  const response = {
    set(key: string, value: string) { if (key === 'Cache-Control') cache = value; return this; },
    status(code: number) { status = code; return this; },
    json(data: unknown) { body = data; return this; },
  };
  await handler({} as never, response as never, () => {});
  assert.equal(cache, 'no-store');
  assert.deepEqual(body, {status: status === 200 ? 'ready' : 'unavailable'});
  return status;
}

test('an empty pool can finish a slow handshake within its bounded allowance', async () => {
  const logged: unknown[] = [];
  let calls = 0, released = 0;
  const probe = leasedProbe(async () => {
    calls++;
    await wait(70);
    return { release() { released++; } };
  }, async () => {});
  const handler = makeReadinessHandler(probe, 35, {
    cold: () => true, coldTimeoutMs: 500, observe: s => logged.push(s),
  });
  assert.deepEqual(await Promise.all([call(handler),call(handler)]), [200,200]);
  assert.equal(calls, 1);
  assert.equal(released, 1);
  assert.equal(logged.length, 1);
});

test('a stalled query cannot consume the entire cold allowance or return cached success', async () => {
  const releases: boolean[] = [], events: string[] = [];
  let finish!: () => void, calls=0;
  const probe = leasedProbe(async () => ({release(destroy=false){ releases.push(destroy); }}),
    async () => { if (++calls === 1) await new Promise<void>(resolve => { finish = resolve; }); });
  const handler = makeReadinessHandler(probe, 40, {
    cold: () => true, coldTimeoutMs: 500, observe: s => events.push(s.stage+' '+s.outcome),
  });
  assert.equal(await call(handler),503);
  assert.deepEqual(events,['query timeout']);
  assert.deepEqual(releases,[true]);
  await wait(55);
  assert.equal(await call(handler),200);
  finish();
  await wait(0);
  assert.deepEqual(releases,[true,false]);
});

test('late pool acquisition runs no SQL and is released exactly once', async () => {
  let provide!: (client: {release(): void}) => void, sqlCalls=0, releases=0;
  const logs: string[] = [];
  const probe = leasedProbe(() => new Promise<{release(): void}>(resolve => { provide = resolve; }),
    async () => { sqlCalls++; });
  const handler=makeReadinessHandler(probe,30,{observe: s => logs.push(s.stage+' '+s.outcome)});
  assert.equal(await call(handler),503);
  provide({release(){releases++;}});
  await wait(0);
  assert.deepEqual(logs,['connect timeout']);
  assert.equal(releases,1);
  assert.equal(sqlCalls,0);
});

test('a schema error remains unavailable, sanitizes diagnostics and permits an immediate retry', async () => {
  let count = 0;
  const events: unknown[]=[];
  const probe=leasedProbe(async () => ({release(){}}),async () => {
    if (++count === 1) throw Error('private database detail');
  });
  const handler=makeReadinessHandler(probe,3000,{observe:s=>events.push(s)});
  assert.equal(await call(handler),503);
  assert.equal(await call(handler),200);
  assert.equal(events.length,1);
  assert.doesNotMatch(JSON.stringify(events),/private database detail/);
});

test('overlapping readiness routes both allow a new connection when none is idle', async () => {
  const pool = {totalCount: 0, idleCount: 0};
  const options = {cold: () => needsConnection(pool), coldTimeoutMs: 1000};
  let acquired = 0;
  const independentRoute = () => makeReadinessHandler(leasedProbe(async () => {
    acquired++;
    pool.totalCount++;
    await wait(75);
    return {release() { pool.idleCount++; }};
  }, async () => {}), 40, options);
  const required = independentRoute(), workspace = independentRoute();
  const first = call(required);
  await Promise.resolve();
  assert.equal(pool.totalCount, 1);
  assert.equal(needsConnection(pool), true);
  assert.deepEqual(await Promise.all([first, call(workspace), call(workspace)]), [200, 200, 200]);
  assert.equal(acquired, 2);
  assert.equal(needsConnection(pool), false);
});

test('a single fresh read recovers a stale socket and drops the failed client', async () => {
  const releases: boolean[] = [], logs: unknown[] = [];
  let calls = 0;
  const handler = makeReadinessHandler(leasedProbe(
    async () => ({release(drop = false) { releases.push(drop); }}),
    async () => {
      if (++calls === 1) throw Object.assign(new Error('private detail'), {code: 'ECONNRESET'});
    }), 1000, {retryTransient: true, observe: s => logs.push(s)});
  assert.deepEqual(await Promise.all(Array.from({length: 12}, () => call(handler))), Array(12).fill(200));
  assert.deepEqual(releases, [true, false]);
  assert.equal(logs.length, 1);
  assert.match(JSON.stringify(logs), /"recoveredFrom":"query"/);
  assert.doesNotMatch(JSON.stringify(logs), /private detail|ECONNRESET/);
  assert.equal(await call(handler), 200);
  assert.equal(calls, 3);
});

test('transient acquisition failures retry once, schema and access errors never retry', async () => {
  for (const [code, expected] of [['08006', 2], ['EPIPE', 2], ['42P01', 1], ['42501', 1],
      ['28P01', 1], ['57014', 1], ['53300', 1]] as const) {
    let calls = 0;
    const handler = makeReadinessHandler(async () => {
      calls++;
      throw {code};
    }, 1000, {retryTransient: true});
    assert.equal(await call(handler), 503);
    assert.equal(calls, expected);
  }
});

test('a retry shares the deadline and releases a late client without a second query', async () => {
  let calls = 0, queries = 0;
  const dropped: boolean[] = [], budgets: number[] = [];
  let late!: () => void;
  const handler = makeReadinessHandler(leasedProbe(async () => {
    if (++calls === 2) await new Promise<void>(resolve => { late = resolve; });
    return {release(drop=false) { dropped.push(drop); }};
  }, async () => {
    queries++;
    throw new Error('Connection terminated unexpectedly');
  }), 65, {retryTransient: true, observe: event => budgets.push(event.budgetMs)});
  assert.equal(await call(handler), 503);
  assert.deepEqual(budgets, [65]);
  assert.equal(calls, 2);
  late();
  await wait(0);
  assert.equal(queries, 1);
  assert.deepEqual(dropped, [true, false]);
});

test('a connection restarted during startup can recover but a failed second query stays unavailable', async () => {
  for (const schemaFault of [false, true]) {
    let connects = 0, queries = 0;
    const handler = makeReadinessHandler(leasedProbe(async () => {
      if (++connects === 1) throw {code: '57P03'};
      return {release() {}};
    }, async () => {
      queries++;
      if (schemaFault) throw {code: '42703'};
    }), 500, {retryTransient: true});
    assert.equal(await call(handler), schemaFault ? 503 : 200);
    assert.equal(connects, 2);
    assert.equal(queries, 1);
  }
});
