import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { checkProblem, publicRoute } from '../../../shared/publicVisit.mjs';

const today = '2025-03-01';
const fields = {
  topic: 'Clinical performance',
  status: 'Document supplied',
  detail: 'Review aggregate performance.',
  source: 'Fixture annual report',
  sourceDate: '2025-02-28',
  nextStep: 'Confirm reporting period',
  nextDate: '2026-01-15',
  cohort: 'Eligible calls',
  age: 'Under 18',
  period: '2024',
  numerator: '0',
  denominator: '16',
};
const record = {
  id: 'f1a1c835-7c7e-4661-b506-4893d3532968',
  route: 'OH/state-ems/21-111',
  name: 'Fixture EMS',
  fields,
};
const submission = { ...record, publish: true };
const stored = { ...record, recorded: today, cursor: '42' };

test('clinical checks accept a measured zero and reject incomplete or impossible rates', () => {
  assert.equal(checkProblem(fields, today), '');
  for (const patch of [
    { numerator: '16.5' },
    { numerator: '-1' },
    { denominator: '0' },
    { numerator: '17' },
    { denominator: '9007199254740992' },
    { numerator: '' },
    { denominator: '' },
    { age: '' },
    { period: '' },
    { cohort: '' },
  ])
    assert.ok(checkProblem({ ...fields, ...patch }, today), JSON.stringify(patch));
});

test('public checks reject contact data, arbitrary keys, missing evidence and invalid dates', () => {
  for (const patch of [
    { topic: 'Unknown' },
    { status: 'Verified' },
    { detail: '' },
    { nextStep: '' },
    { nextDate: '' },
    { source: '' },
    { sourceDate: '' },
    { sourceDate: '2025-02-29' },
    { sourceDate: '2025-03-02' },
    { owner: 'Wrong topic' },
    { note: 'Unexpected field' },
    { nextStep: 'test@example.invalid' },
    { detail: '(212) 555-0100' },
    { detail: 'MRN 123456' },
    { source: '<b>text</b>' },
    { detail: 'x'.repeat(1201) },
    { detail: ['object'] },
  ])
    assert.ok(checkProblem({ ...fields, ...patch }, today), JSON.stringify(patch));
  for (const route of ['OH/registry/usfa:MI:123', 'oh/state-ems/abc', 'OH/other/1', 'OH/neris/../1']) {
    assert.equal(publicRoute(route), false);
  }
  assert.equal(publicRoute('OH/registry/usfa:OH:123'), true);
});

test('replacement plans need a reference and dated evidence must be chronological', () => {
  const base = {
    status: 'Needs verification',
    detail: 'Check delivery documents.',
    nextStep: 'Review the next capital plan',
    nextDate: '2026-03-01',
  };
  const asset = {
    ...base,
    topic: 'Replacement timing',
    purchaseDate: '2024-01-01',
    deliveryDate: '2024-06-01',
    deploymentDate: '2024-08-01',
    reviewDate: '2026-01-01',
    replacementWindow: 'FY 2027',
    replacementSource: 'Fixture budget, page 3',
  };
  assert.equal(checkProblem(asset, today), '');
  for (const patch of [
    { replacementSource: '' },
    { deliveryDate: '2023-12-31' },
    { deploymentDate: '2024-05-01' },
    { deploymentDate: '2025-03-02' },
  ])
    assert.ok(checkProblem({ ...asset, ...patch }, today), JSON.stringify(patch));
  const term = { ...base, topic: 'Medical leadership', effectiveDate: '2025-01-01' };
  assert.equal(checkProblem({ ...term, termEnd: '2026-01-01' }, today), '');
  assert.ok(checkProblem({ ...term, termEnd: '2024-12-31' }, today));
});

test('public visit checks over loopback HTTP with an injected query stub', async (t) => {
  // The database module checks configuration at import. Never use the caller's database.
  const priorUrl = process.env.DATABASE_URL;
  const priorOrigin = process.env.ATLAS_PUBLIC_ORIGIN;
  t.after(() => {
    if (priorUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = priorUrl;
    if (priorOrigin === undefined) delete process.env.ATLAS_PUBLIC_ORIGIN;
    else process.env.ATLAS_PUBLIC_ORIGIN = priorOrigin;
  });
  process.env.DATABASE_URL = 'postgres://fixture@127.0.0.1:1/unused';
  const { publicVisits } = await import('../src/routes/publicVisitChecks');
  const calls: { sql: string; values: unknown[] }[] = [];
  const replies: (unknown[] | Error)[] = [];
  const db = {
    async query(sql: string, values: unknown[]) {
      calls.push({ sql, values });
      const rows = replies.shift();
      if (!rows) throw Error('Unexpected query');
      if (rows instanceof Error) throw rows;
      return { rows };
    },
  };
  const app = express();
  const path = '/api/public-visit-checks';
  app.use(path, express.json(), publicVisits(db as unknown as Parameters<typeof publicVisits>[0]));
  const server = app.listen(0, '127.0.0.1');
  t.after(
    () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  );
  await once(server, 'listening');
  const address = server.address();
  assert(address && typeof address !== 'string');
  const origin = 'http://127.0.0.1:' + address.port;
  process.env.ATLAS_PUBLIC_ORIGIN = origin;
  const url = origin + path;
  const post = (body: unknown, headers: Record<string, string> = { origin }) =>
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  async function expectReply(response: Response, status: number, data: unknown) {
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.status, status);
    assert.deepEqual(await response.json(), data);
  }

  await t.test('invalid filters and unsafe submissions never reach the database', async () => {
    for (const query of [
      'before=0',
      'before=-1',
      'before=1&before=2',
      'before=9000000000000000000',
      'route=OH/registry/usfa:IN:123',
      'other=1',
    ]) {
      await expectReply(await fetch(url + '?' + query), 400, { code: 'invalid_query' });
    }
    const denied: Record<string, string>[] = [
      {},
      { origin: 'https://other.invalid' },
      { origin, 'sec-fetch-site': 'cross-site' },
    ];
    for (const headers of denied) {
      await expectReply(await post(submission, headers), 403, { code: 'same_origin_required' });
    }
    await expectReply(await post(submission, { origin, 'Content-Type': 'text/plain' }), 415, {
      code: 'json_required',
    });
    for (const patch of [
      { publish: undefined },
      { publish: 'true' },
      { id: 'invalid' },
      { name: ' ' },
      { route: 'oh/state-ems/21-111' },
      { notes: 'Unsupported' },
      { fields: null },
      { fields: { ...fields, numerator: '17' } },
      { fields: { ...fields, detail: 'test@example.invalid' } },
    ])
      await expectReply(await post({ ...submission, ...patch }), 400, { code: 'invalid_record' });
    assert.equal(calls.length, 0);
  });

  await t.test(
    'anonymous publication binds state, slug and provider name and returns the stored row',
    async () => {
      replies.push([stored]);
      await expectReply(await post(submission), 201, stored);
      assert.equal(calls.length, 1);
      const [insert] = calls.splice(0);
      assert.match(insert.sql, /INSERT INTO public\.atlas_visit_checks/i);
      assert.match(
        insert.sql,
        /FROM atlas_private\.profiles WHERE state=\$5 AND slug=\$6 AND payload->>'name'=\$3/i,
      );
      assert.match(insert.sql, /ON CONFLICT\(id\) DO NOTHING/i);
      assert.deepEqual(insert.values, [
        record.id,
        record.route,
        record.name,
        JSON.stringify(fields),
        'OH',
        'state-ems/21-111',
      ]);
    },
  );

  await t.test(
    'only an identical retry succeeds, conflicting IDs and unknown profiles return 409',
    async () => {
      replies.push([], [stored]);
      await expectReply(await post(submission), 200, stored);
      assert.equal(calls.length, 2);
      const [, retry] = calls.splice(0);
      assert.match(retry.sql, /WHERE id=\$1 AND route=\$2 AND name=\$3 AND fields=\$4::jsonb/i);
      assert.deepEqual(retry.values, [record.id, record.route, record.name, JSON.stringify(fields)]);
      for (const patch of [{ fields: { ...fields, numerator: '2' } }, { name: 'Unknown EMS' }]) {
        replies.push([], []);
        await expectReply(await post({ ...submission, ...patch }), 409, {
          code: 'check_profile_or_revision',
        });
        assert.equal(calls.splice(0).length, 2);
      }
    },
  );

  await t.test(
    'global and provider reads preserve cursor precision and page without skipping the extra row',
    async () => {
      const rows = Array.from({ length: 101 }, (_, i) => ({
        ...stored,
        cursor: String(9007199254741193n - BigInt(i)),
      }));
      const next = rows[99].cursor;
      replies.push([], rows, rows.slice(100));
      await expectReply(await fetch(url), 200, { records: [], next: null });
      const filtered = url + '?route=' + encodeURIComponent(record.route);
      await expectReply(await fetch(filtered), 200, { records: rows.slice(0, 100), next });
      await expectReply(await fetch(filtered + '&before=' + next), 200, { records: [rows[100]], next: null });
      assert.deepEqual(
        calls.map((call) => call.values),
        [
          [null, null],
          [record.route, null],
          [record.route, next],
        ],
      );
      assert.match(calls[2].sql, /sequence<\$2\) ORDER BY sequence DESC LIMIT 101/i);
      calls.length = 0;
    },
  );

  await t.test(
    'unavailable storage is never reported as an empty page or successful submission',
    async () => {
      replies.push(Error('fixture read failure'), Error('fixture write failure'));
      await expectReply(await fetch(url), 503, { code: 'sharing_unavailable' });
      await expectReply(await post(submission), 503, { code: 'sharing_unavailable' });
      assert.equal(calls.length, 2);
      assert.equal(replies.length, 0);
    },
  );
});
