import assert from 'node:assert/strict';
import test from 'node:test';
import { reviewedStateAwardLinks } from '../data/stateEmsAwardLinks';
import { findProviderEvidenceByConfirmedKeys } from '../data/providerProfileEvidence';
import type { ReviewedStateAwardLink, StateEmsAward } from '../data/stateEmsAwardTypes';
import { reconcileProviderEvidence } from './reconcileProviderEvidence';
import { providerEquipmentReferenceRows } from './equipmentSourceRecovery';
import { qualifyProviderOpportunities } from './opportunityQualification';
import { allReviewedStateAwardLinks, resolveStateEmsAwards, stateEmsAwardRecords, stateAwardFunding } from './stateEmsAwards';

const base = stateEmsAwardRecords[0];
const identity = { key: 'FDID:FL:52021', name: 'Baker County Fire Rescue Department', aliases: ['Baker County Fire Rescue'] };
const link = reviewedStateAwardLinks[0];
const resolve = (records: StateEmsAward[], links: ReviewedStateAwardLink[] = []) =>
  resolveStateEmsAwards('FL', [identity], records, links);

test('bounded public snapshots preserve all document rows and reconcile published totals in cents', () => {
  for (const [state, count, total] of [['FL', 43, 194199197], ['VA', 130, 460321462]] as const) {
    const rows = stateEmsAwardRecords.filter(row => row.state === state);
    assert.equal(rows.length, count);
    assert.equal(new Set(rows.map(row => row.recordId)).size, count);
    assert.equal(rows.reduce((n, row) => n + Math.round(row.reportedAward * 100), 0), total);
    assert.ok(rows.every(row => row.page > 0 && row.recordId === row.documentId + ':' + row.rowId &&
      /sha256:[a-f0-9]{64}$/.test(row.documentId)));
  }
  assert.equal(new Set(stateEmsAwardRecords.filter(row => row.state === 'VA').map(row => row.awardCode)).size, 63);
});

test('names, including an exact unique name and a parent municipality, only generate candidates', () => {
  const exact = resolve([base]);
  assert.deepEqual(exact.byProvider, {});
  assert.equal(exact.candidates[0].reason, 'review-required');
  const parent = { ...base, recipient: 'City of Marco Island' };
  const result = resolveStateEmsAwards('FL', [
    { key: 'FDID:FL:parent', name: 'City of Marco Island' },
    { key: 'FDID:FL:fire', name: 'Marco Island Fire Rescue', aliases: ['City of Marco Island'] },
  ], [parent], []);
  assert.deepEqual(result.byProvider, {});
  assert.equal(result.candidates[0].reason, 'ambiguous-recipient');
  assert.equal(result.candidates[0].providerKeys.length, 2);
  assert.deepEqual(resolve([parent]).candidates[0].providerKeys, []);
});

test('only an explicit complete row-level reviewed link attaches; conflicting or stale links are withheld', () => {
  assert.equal(resolve([base], [link]).byProvider[identity.key].length, 1);
  for (const links of [[{ ...link, method: '' }], [{ ...link, providerName: 'Different department' }],
    [{ ...link, evidenceUrls: [] }], [link, { ...link, providerKey: 'FDID:FL:other' }]]) {
    const result = resolve([base], links);
    assert.deepEqual(result.byProvider, {});
    assert.equal(result.candidates[0].reason, 'invalid-review');
  }
  const revision = { ...base, documentId: 'new-document', recordId: 'new-document:row-1' };
  assert.deepEqual(resolve([revision], [link]).byProvider, {});
  assert.deepEqual(resolveStateEmsAwards('VA', [identity], [base], [link]).byProvider, {});
});

test('duplicates do not double awards, conflicting row IDs are quarantined, separate projects survive', () => {
  const repeated = resolve([base, base], [link]);
  assert.equal(repeated.byProvider[identity.key].length, 1);
  assert.equal(repeated.counters.duplicates, 1);
  const conflicting = resolve([base, { ...base, reportedAward: 1 }], [link]);
  assert.deepEqual(conflicting.byProvider, {});
  assert.equal(conflicting.candidates[0].reason, 'conflicting-row');
  const copy = { ...base, recordId: 'reprint:row-1', documentId: 'reprint', duplicateOf: base.recordId };
  assert.equal(resolve([base, copy], [link]).duplicateRecords.length, 1);
  const changedCopy = { ...copy, reportedAward: 10 };
  assert.equal(resolve([base, changedCopy], [link]).candidates[0].reason, 'invalid-revision');
  const second = stateEmsAwardRecords[1];
  assert.equal(resolve([base, second], [link, reviewedStateAwardLinks[1]]).byProvider[identity.key].length, 2);
});

test('amendments retain originals and require a separate review; missing and circular relationships fail closed', () => {
  const amendment = { ...base, recordId: 'amended:row-1', documentId: 'amended', reportedAward: 120000,
    stateAward: 120000, supersedes: base.recordId };
  const review = { ...link, recordId: amendment.recordId };
  const unreviewed = resolve([base, amendment], [link]);
  assert.equal(unreviewed.byProvider[identity.key].length, 1);
  assert.deepEqual(unreviewed.byProvider[identity.key][0].supersededBy, [amendment.recordId]);
  const result = resolve([base, amendment], [link, review]).byProvider[identity.key];
  assert.equal(result.length, 2);
  assert.equal(result[1].supersedes, base.recordId);
  assert.match(result[1].basis, /not additive/);
  assert.equal(resolve([amendment], [review]).candidates[0].reason, 'invalid-revision');
  assert.deepEqual(resolve([{ ...base, supersedes: amendment.recordId }, amendment], [link, review]).byProvider, {});
});

test('missing dates, match dashes and RSAF ratios never invent dates, dollar shares or expenditures', () => {
  const va = stateEmsAwardRecords.find(row => row.recipient === 'RICHMOND AMBULANCE AUTHORITY')!;
  const funding = stateAwardFunding(va, reviewedStateAwardLinks.find(link=>link.recordId===va.recordId)!);
  assert.equal(funding.amount, 4895);
  assert.equal(funding.stateAward, null);
  assert.equal(funding.localMatch, undefined);
  assert.equal(funding.projectTotal, null);
  assert.equal(funding.matchText, '50 / 50 State/Local Match');
  assert.equal(funding.status, 'Awarded');
  assert.equal(funding.awardedOn, null);
  assert.equal(funding.publishedOn, null);
  assert.equal(funding.spendBy, undefined);
  assert.equal(funding.fiscalYear, undefined);
  assert.doesNotMatch(funding.source.date, /2026-06-08|2026-07-01|2026-11-29/);
  assert.match(funding.basis, /expenditure, payment, delivered assets, installed inventory and supplier are not established/);
  const dash = stateEmsAwardRecords.find(row => row.state === 'FL' && row.matchText === '-')!;
  assert.equal(dash.localMatch, null);
  assert.equal(dash.projectTotal, dash.stateAward);
});

test('legacy imports reconcile to one award per project and preserve the Jacksonville discrepancy', () => {
  const baker = findProviderEvidenceByConfirmedKeys(['FDID:FL:52021'])!;
  assert.equal(baker.funding?.length, 2);
  const generated = resolve(stateEmsAwardRecords.filter(row => row.recipient === base.recipient) as StateEmsAward[],
    reviewedStateAwardLinks.filter(review => review.providerKey === identity.key)).byProvider[identity.key];
  const reconciled = reconcileProviderEvidence([baker, { ...baker, funding: generated }])!;
  assert.equal(reconciled.funding?.length, 2);
  assert.ok(baker.equipment?.some(item => item.status === 'Documented historically' && item.model === 'LIFEPAK 15'));
  assert.ok(baker.equipment?.some(item => item.status === 'Proposed purchase' && item.model === 'LIFEPAK 35' && item.assetContext?.quantityBasis === 'requested'));
  assert.ok(!baker.equipment?.some(item => item.model === 'LIFEPAK 35' && item.status !== 'Proposed purchase'));
  const jax = findProviderEvidenceByConfirmedKeys(['FDID:FL:02072'])!.funding!.filter(f => f.evidenceId);
  assert.equal(jax.length, 1);
  assert.equal(jax[0].localMatch, 8624.06);
  assert.equal(jax[0].projectTotal, 34496.25);
  assert.equal(jax[0].previousReports?.[0].localMatch, 8620.06);
  assert.equal(jax[0].previousReports?.[0].projectTotal, 34492.25);
  assert.match(jax[0].basis, /No formal amendment established/);
  const richmond = findProviderEvidenceByConfirmedKeys(['NPI:1134124431'])!;
  assert.equal(richmond.funding?.filter(f => f.evidenceId).length, 1);
  assert.equal(richmond.equipment, undefined);
  assert.equal(findProviderEvidenceByConfirmedKeys(['NPI:1346287695'])?.funding?.some(f => f.evidenceId), undefined);
});

test('individually reviewed retained grant rows link only to their exact provider identity',()=>{
 const added=reviewedStateAwardLinks.filter(r=>r.reviewedOn==='2026-12-06');
 assert.equal(added.length,7);
 for(const link of added){
  const native=stateEmsAwardRecords.find(row=>row.recordId===link.recordId)!;
  assert.ok(native);
  const out=resolveStateEmsAwards(native.state,[{key:link.providerKey,name:link.providerName}], [native],[link]);
  const fund=out.byProvider[link.providerKey][0];
  assert.equal(fund.equipmentSource?.text,native.purpose);
  assert.equal(fund.equipmentSource?.recordId,native.recordId);
  assert.equal(fund.equipmentSource?.role,'grant-recipient');
  assert.equal(fund.status,'Awarded');
  assert.equal(resolveStateEmsAwards(native.state,[{key:link.providerKey,name:'Different provider'}],[native],[link]).candidates[0].reason,'invalid-review');
 }
});

test('new individually reviewed FL and VA source rows retain award identity and original purpose',()=>{
 const added=reviewedStateAwardLinks.filter(r=>r.reviewedOn==='2026-12-09');
 assert.equal(added.length,15);
 for(const link of added){
  const row=stateEmsAwardRecords.find(r=>r.recordId===link.recordId)!;assert.ok(row);
  const out=resolveStateEmsAwards(row.state,[{key:link.providerKey,name:link.providerName}],[row],[link]);
  const fund=out.byProvider[link.providerKey][0];
  assert.equal(fund.equipmentSource?.text,row.purpose);assert.equal(fund.evidenceId,row.recordId);
  assert.equal(fund.status,'Awarded');assert.equal(fund.spendBy,undefined);
  assert.equal((fund as unknown as Record<string,unknown>).quantity,undefined);
  const evidence=findProviderEvidenceByConfirmedKeys([link.providerKey]);
  assert.ok(evidence?.funding?.some(r=>r.evidenceId===row.recordId));
  assert.equal(resolveStateEmsAwards(row.state,[{key:link.providerKey,name:'Unverified identity'}],[row],[link]).candidates[0].reason,'invalid-review');
 }
});

test('December 13 retained award recovery preserves exact recipient, original quantities and noncommercial scope',()=>{
 const links=reviewedStateAwardLinks.filter(r=>r.reviewedOn==='2026-12-13'&&!r.method.startsWith('Bulk retained award recovery:'));
 assert.equal(links.length,7);
 assert.equal(new Set(links.map(r=>r.recordId)).size,7);
 assert.equal(new Set(links.map(r=>r.providerKey)).size,7);
 const expected:Record<string,{family:string;model?:string;quantity?:number}>={
  'STATE-EMS:FL:license:2401':{family:'monitor',model:'LIFEPAK 35'},
  'STATE-EMS:FL:license:2601':{family:'monitor'},
  'FDID:FL:16072':{family:'cpr'},
  'FDID:VA:03500':{family:'monitor',model:'LIFEPAK 15',quantity:1},
  'FDID:VA:10100':{family:'cpr',model:'LUCAS 3',quantity:1},
  'NERIS:FD51133998':{family:'ventilator',quantity:2},
  'NERIS:FD51197057':{family:'monitor',model:'LIFEPAK 35',quantity:2}
 };
 for(const link of links){
  const native=stateEmsAwardRecords.find(r=>r.recordId===link.recordId)!;
  assert.ok(native);
  const target={key:link.providerKey,name:link.providerName};
  const result=resolveStateEmsAwards(native.state,[target],[native],[link]);
  assert.equal(result.counters.attached,1);
  assert.equal(result.candidates.length,0);
  const funding=result.byProvider[target.key][0];
  assert.equal(funding.evidenceId,native.recordId);
  assert.equal(funding.amount,native.reportedAward);
  assert.equal(funding.source.url,native.sourceUrl+'#page='+native.page);
  assert.equal(funding.awardedOn,native.awardedOn);
  assert.equal(funding.publishedOn,native.publishedOn);
  assert.equal(funding.spendBy,undefined);
  const linked=findProviderEvidenceByConfirmedKeys([target.key]);
  assert.ok(linked?.funding?.some(r=>r.evidenceId===native.recordId));
  const isolated={registryKey:target.key,registryName:target.name,funding:[funding],equipment:[]};
  const mentions=providerEquipmentReferenceRows(isolated);
  const e=expected[target.key];
  assert.ok(e);
  assert.ok(mentions.some(m=>m.family===e.family&&m.model===e.model&&m.quantity===e.quantity),target.key);
  assert.ok(mentions.every(m=>m.recordId===native.recordId&&m.originalText===native.purpose&&m.role==='grant-recipient'));
  assert.equal(isolated.equipment.length,0);
  assert.deepEqual(qualifyProviderOpportunities(isolated.equipment, '2026-12-13'),[]);
  assert.deepEqual(resolveStateEmsAwards(native.state,[{key:'unrelated',name:target.name}],[native],[link]).byProvider,{});
  assert.equal(resolveStateEmsAwards(native.state,[target,target],[native],[link]).candidates[0].reason,'invalid-review');
 }
});

test('bulk retained RSAF review preserves 29 distinct original items across nine exact award recipients',()=>{
 const links=reviewedStateAwardLinks.filter(r=>r.method.startsWith('Bulk retained award recovery:'));
 assert.equal(links.length,29);
 assert.equal(new Set(links.map(l=>l.recordId)).size,29);
 assert.equal(new Set(links.map(l=>l.providerKey)).size,9);
 const originals=links.map(l=>stateEmsAwardRecords.find(r=>r.recordId===l.recordId)!);
 assert.ok(originals.every(r=>r&&r.state==='VA'));
 assert.equal(originals.reduce((sum,r)=>sum+Math.round(r.reportedAward*100),0),72214940);
 for(const link of links){
  const row=stateEmsAwardRecords.find(r=>r.recordId===link.recordId)!;
  const provider={key:link.providerKey,name:link.providerName};
  const result=resolveStateEmsAwards('VA',[provider],[row],[link]);
  assert.equal(result.counters.attached,1);
  const award=result.byProvider[link.providerKey][0];
  assert.equal(award.evidenceId,row.recordId);
  assert.equal(award.amount,row.reportedAward);
  assert.equal(award.equipmentSource?.text,row.purpose);
  assert.equal(award.source.url,row.sourceUrl+'#page='+row.page);
  assert.equal(award.spendBy,undefined);
  assert.equal((award as unknown as Record<string,unknown>).quantity,undefined);
  assert.ok(findProviderEvidenceByConfirmedKeys([link.providerKey])?.funding?.some(f=>f.evidenceId===row.recordId));
  assert.deepEqual(resolveStateEmsAwards('VA',[{key:'unrelated',name:provider.name}],[row],[link]).byProvider,{});
 }
 const roanoke=findProviderEvidenceByConfirmedKeys(['FDID:VA:16100'])!;
 const target=originals.find(r=>r.awardCode==='WV-C01/06-26')!;
 const mentions=providerEquipmentReferenceRows(roanoke).filter(r=>r.recordId===target.recordId);
 assert.ok(mentions.some(r=>r.family==='monitor'&&r.model==='LIFEPAK 35'&&r.quantity===2&&r.originalText===target.purpose));
 const isolated={registryKey:roanoke.registryKey,registryName:roanoke.registryName,funding:roanoke.funding, equipment:[]};
 assert.deepEqual(qualifyProviderOpportunities(isolated.equipment,'2026-12-13'),[]);
});

test('reviewed single-candidate funding rows stay pinned to document, page, amount and recipient',()=>{
 const links=allReviewedStateAwardLinks.filter(link=>link.reviewedOn==='2026-12-21');
 assert.equal(new Set(links.map(l=>l.recordId)).size,30);
 assert.equal(new Set(links.map(l=>l.providerKey)).size,19);
 const sums:Record<string,number>={FL:0,VA:0,ID:0};
 for(const link of links){
  const row=stateEmsAwardRecords.find(r=>r.recordId===link.recordId)!;
  const target={key:link.providerKey,name:link.providerName};
  const resolve=(r:StateEmsAward)=>resolveStateEmsAwards(row.state,[target],[r],[link]);
  const funding=resolve(row).byProvider[link.providerKey][0];
  assert.equal(funding.recipient,row.recipient);
  assert.equal(funding.amount,row.reportedAward);
  assert.equal(funding.equipmentSource?.role,'grant-recipient');
  assert.equal(funding.equipmentSource?.text,row.purpose);
  assert.equal(funding.source.url,link.evidenceUrls[0]);
  assert.ok(findProviderEvidenceByConfirmedKeys([link.providerKey])?.funding?.some(f=>f.evidenceId===row.recordId));
  sums[row.state]+=Math.round(row.reportedAward*100);
  for(const changed of [{page:row.page+1},{reportedAward:row.reportedAward+1},{recipient:'Another department'},
    {documentId:'changed'},{rowId:'other'},{sourceUrl:'https://example.org/changed'},{reportedCounty:'Other county'}]){
   assert.deepEqual(resolve({...row,...changed}).byProvider,{});
  }
 }
 assert.deepEqual(sums,{FL:47718781,ID:51152084,VA:55335461});
});

test('printed recipient variants stay restricted to their original grant item and target',()=>{
 const links=allReviewedStateAwardLinks.filter(link=>link.reviewedOn==='2026-12-23');
 assert.equal(new Set(links.map(l=>l.recordId)).size,16);
 assert.equal(new Set(links.map(l=>l.providerKey)).size,10);
 let cents=0;
 for(const l of links){
  const row=stateEmsAwardRecords.find(r=>r.recordId===l.recordId)!;
  const identity={key:l.providerKey,name:l.providerName};
  const resolve=(r:StateEmsAward)=>resolveStateEmsAwards(row.state,[identity],[r],[l]).byProvider;
  const funding=resolve(row)[l.providerKey][0];
  cents+=Math.round(funding.amount!*100);
  assert.equal(funding.equipmentSource?.text,row.purpose);
  assert.equal(funding.recipient,row.recipient);
  assert.equal(funding.equipmentSource?.role,'grant-recipient');
  for(const patch of [{purpose:row.purpose+' changed'},{recipient:l.providerName},{reportedAward:row.reportedAward+1},
   {page:row.page+1},{sourceUrl:'https://example.org/other'},{rowId:'different'}]){
   assert.deepEqual(resolve({...row,...patch}),{});
  }
 }
 assert.equal(cents,89139193);
});
