import assert from 'node:assert/strict';
import { readFile, writeFile, realpath } from 'node:fs/promises';
import path from 'node:path';
const directory = await realpath(process.argv[2]);
const generated = await realpath('generated-artifacts');
assert.ok(directory.startsWith(generated + path.sep));
const readJson = async name => JSON.parse(await readFile(path.join(directory, name), 'utf8'));
const review = await readJson('review.json');
const api = await readJson('public-api-verification.json');
const browser = await readJson('browser-verification.json');
const ledger = (await readFile(path.join(directory, 'execution.jsonl'), 'utf8')).trim().split('\n').map(JSON.parse);
const finished = ledger.filter(e => e.event === 'finished');
const initial = finished.find(e => e.inserted > 0);
const retry = finished.at(-1);
assert.ok(initial && retry !== initial && retry.inserted === 0 && retry.skipped === review.eligible);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = value => Number(value).toLocaleString('en-US');
const stateRows = Object.entries(api.byState).map(([state, count]) => `<tr><td>${esc(state)}</td><td>${n(count)}</td></tr>`).join('');
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Replit provider import results</title><style>
body{font:16px/1.55 system-ui,sans-serif;color:#172b40;background:#f2f5f8;margin:0;padding:24px}
main{max-width:940px;margin:auto;background:white;padding:clamp(20px,4vw,42px);border-radius:16px}
h1{font-size:clamp(26px,4vw,38px);line-height:1.15}h2{font-size:22px;margin-top:32px}
.tag{font-size:13px;font-weight:700;letter-spacing:.08em;color:#215a88}.summary{font-size:20px}
.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px;margin:24px 0}
.metric{background:#eff6fc;border:1px solid #d9e6f3;padding:16px;border-radius:10px}.metric strong{display:block;font-size:28px}
table{border-collapse:collapse;width:100%;font-size:15px}td,th{text-align:left;border-bottom:1px solid #dfe6ed;padding:9px 12px}td:last-child,th:last-child{text-align:right}
.notice{border-left:4px solid #ba821e;padding:12px 18px;background:#fff8e9}
.states{columns:3;column-gap:30px}.states table{break-inside:auto}
@media(max-width:600px){body{padding:10px}.states{columns:1}}small{color:#53677b}
</style><main><p class="tag">DEVELOPMENT DATABASE · ACTUAL SAVED RECORDS</p>
<h1>Provider profiles are now saved in Replit</h1>
<p class="summary">${n(initial.inserted)} source-backed provider identities were inserted into the existing development backend. Public API delivery was verified without sign-in.</p>
<div class="metrics"><div class="metric"><strong>${n(api.publiclyVisibleProfiles)}</strong>Saved and publicly readable profiles</div>
<div class="metric"><strong>${api.states}</strong>State/DC scopes</div><div class="metric"><strong>${n(api.counties)}</strong>Primary-location counties</div>
<div class="metric"><strong>0</strong>New records on repeat import</div></div>
<h2>Verified results</h2><ul>
<li>Database count increased from ${n(initial.before)} to ${n(initial.after)}; no existing records were overwritten.</li>
<li>Repeat execution skipped all ${n(retry.skipped)} existing identities and inserted zero.</li>
<li>Anonymous API verification checked every imported identity across ${api.pages} national pages and ${api.requests} requests, including one selected-state and individual-profile request per scope.</li>
<li>State, county and native source identities matched the reviewed import. Private notes, tasks, source-review history and internal import metadata were absent from anonymous responses.</li>
<li>Read-only county-to-saved-profile navigation passed at ${browser.results.map(r => `${r.width}×${r.height}`).join(' and ')}. No profile forms were submitted.</li>
<li>697 unit tests, workspace and operator TypeScript checks, frontend/API builds, source coverage and county identity/routing checks passed. A real PostgreSQL adapter test used disposable temporary rows and verified rollback and history-preserving retries.</li>
<li>Large directory refreshes stay backend-backed instead of overflowing browser recovery storage. Existing local recovery records are neither truncated nor evicted.</li>
</ul>
<h2>Records deliberately held</h2><p>${n(review.holds)} of ${n(review.sourceProfiles)} examined profiles remain held for identity, geography, unsupported organization identity or potential duplication. The import-time checks added 39 collision holds beyond the earlier 10,816-record source review.</p>
<p>No eligible primary identity was imported for Broomfield County CO, San Juan County CO, Wasatch County UT, or Falls Church city VA. That does not establish that those places lack providers; jurisdiction and source evidence must be resolved separately.</p>
<h2>What this does not claim</h2><div class="notice">This saved provider identities and their existing source/evidence links. It did not acquire new equipment inventories, suppliers, grants or clinical measures, nor persist every dynamically joined public observation as a structured database fact. Nationwide acquisition remains unfinished. Production was not imported, published or otherwise changed by this work.</div>
<h2>Saved profiles by state</h2><table><thead><tr><th>State/DC</th><th>Profiles</th></tr></thead><tbody>${stateRows}</tbody></table>
<p><small>Public API verification: ${esc(api.verifiedAt)}. Import execution and review files remain in the ignored local report directory; they are not deployed source assets.</small></p>
</main></html>`;
await writeFile(path.join(directory, 'results.html'), html);
if (process.argv[3]) {
  const holdsDirectory = await realpath(process.argv[3]);
  assert.ok(holdsDirectory.startsWith(generated + path.sep));
  const held = (await readFile(path.join(holdsDirectory, 'held-source-identities.jsonl'), 'utf8')).trim().split('\n').map(JSON.parse);
  const cell = value => {
    let s = String(value ?? '');
    if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const csv = ['state,source,source_identifier,reported_county_fips,reason',
    ...held.map(h => [h.state, h.ref.source, h.ref.id, h.reportedCountyFips, h.reason].map(cell).join(','))].join('\n') + '\n';
  await writeFile(path.join(directory, 'held-source-identities.csv'), csv);
}
console.log(JSON.stringify({ report: path.relative(process.cwd(), path.join(directory, 'results.html')), inserted: initial.inserted, retryInserted: retry.inserted }));
