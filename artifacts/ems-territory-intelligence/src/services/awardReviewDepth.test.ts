import assert from 'node:assert/strict';
import test from 'node:test';
import { federalGrantArchiveBySource, federalGrantDetailBySource, openFemaAfgEdition } from '../../build/departmentAwards';
import { afgSourceObservation } from './openFemaAfgAwards';
import { awardReviewDepth } from './awardReviewDepth';
import { heldSourceReview, reviewCsv, reviewSearch } from './heldSourceReview';
import type { LedgerRecord } from './reconciliationRecord';

function held(number: string, position?: number): LedgerRecord {
  const raw = openFemaAfgEdition.records.find(r => r.awardNumber === number)!;
  const g = afgSourceObservation(raw, openFemaAfgEdition.checked);
  g.federalGrantArchive = federalGrantArchiveBySource.get(g.sourceUrl);
  g.federalGrantDetail = federalGrantDetailBySource.get(g.sourceUrl);
  const id = g.federalGrantArchive?.rows[0].sourceId ?? [raw.vendorState, position, raw.id].join('/');
  return structuredClone({ id, label: raw.vendorName, sourceState: raw.vendorState,
    status: 'identity_unresolved', reason: 'unmatched', fundingObservation: g });
}
function project(r: LedgerRecord) {
  const review = heldSourceReview(r);
  if (!review) return;
  const result = awardReviewDepth(r, review);
  assert.deepEqual(review.detail, result);
  return result;
}

test('Nome audit expenditure evidence binds to exactly one original award without linking the successor', () => {
  const r = held('EMW-2016-FO-05905', 3);
  const before = structuredClone(r);
  const t = project(r)!;
  assert.equal(t.category, 'Audited expenditures');
  assert.match(t.summary, /\$858 in FY2017 and \$12,000 in FY2018 against one \$12,858 FY2016/);
  assert.match(t.check, /2024/);
  assert.equal(t.links?.length, 3);
  assert.match(reviewSearch(r), /Audited expenditures/);
  assert.match(reviewCsv([r]), /FY-2017-Audited-Financial-Statements#page=73/);
  assert.deepEqual(r, before);
  assert.equal(project({ ...r, id: r.id.replace('AK/3/', 'AK/4/') }), undefined);
  assert.equal(project({ ...r, label: 'CITY OF NOME' }), undefined);
  assert.equal(project({ ...r, status: 'linked' }), undefined);
  assert.equal(project({ ...r, routes: [{ state: 'AK', route: 'other' }] }), undefined);
  r.fundingObservation!.awardAmount = 858;
  assert.equal(project(r), undefined);
});

test('signed changes stay separate from repeated award totals and partial dates', () => {
  const r = held('EMW-2019-FG-05287');
  const t = project(r)!;
  assert.equal(t.category, 'Negative obligation change');
  assert.match(t.summary, /FEMA FY2019 award \$58,886.56/);
  assert.match(t.summary, /FY2025.*-\$1,801.36.*-\$3,498.44/);
  assert.match(t.summary, /Total obligated \$58,886.20, outlay -\$3,498.44/);
  assert.match(t.summary, /some dates missing/);
  assert.match(t.links![0], /^https:\/\/files\.usaspending\.gov\/award_data_archive\/FY2025.*\.zip$/);
  const rows = r.fundingObservation!.federalGrantArchive!.rows;
  rows[0].values.total_obligated_amount = '1.00';
  assert.match(project(r)!.summary, /Total obligated conflicting reports/);
  rows[1] = structuredClone(rows[0]);
  assert.equal(project(r), undefined);
});

test('archive plus detail show one total, with conflicts withheld and recipient mismatches rejected', () => {
  const r = held('EMW-2024-FG-03155');
  const d = r.fundingObservation!.federalGrantDetail!;
  assert.match(project(r)!.summary, /Total obligated \$110,857.14, outlay \$100,846.66/);
  d.outlay = 0;
  assert.match(project(r)!.summary, /outlay conflicting reports/);
  d.recipientUei = 'AAAAAAAAAAAA';
  assert.equal(project(r), undefined);
});

test('council approval and reported parties remain context without a verified beneficiary', () => {
  const fw = project(held('EMW-2024-FG-05533'))!;
  assert.equal(fw.category, 'Municipal approval');
  assert.match(fw.summary, /\$163,636.37.*omits the award ID.*\+\$1,636,363.63.*outlay unreported/);
  const ma = held('EMW-2024-FG-08279');
  const t = project(ma)!;
  assert.equal(t.category, 'Reported parties');
  assert.match(t.summary, /Newburyport Fire Department.*North Reading Fire Department.*Topsfield Fire Department/);
  assert.doesNotMatch(JSON.stringify(t), /FDID:|providerKey|route/);
  ma.fundingObservation!.federalGrantArchive!.rows[0].values.federal_action_obligation = '1.00';
  assert.equal(project(ma), undefined);
});

test('district radio payment remains distinct from delivery and medical equipment', () => {
  const t = project(held('EMW-2022-FG-03891', 0))!;
  assert.equal(t.category, 'Nonmedical radio project');
  assert.match(t.summary, /Requested scope was 45.*radios.*Motorola Solutions.*2024-09-04/);
  assert.match(t.check, /outside medical sales.*Verify delivery/);
  assert.equal(t.links?.length, 5);
});
