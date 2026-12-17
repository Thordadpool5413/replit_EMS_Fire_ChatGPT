import test from 'node:test';
import assert from 'node:assert/strict';
import { countyFundingSummary, addOfficialSourceCoverage, accumulateProviderCoverage, profileEvidenceCategories, parseDepartmentEvidenceIndex, evidenceCategorySections, emptyCoverage, countDepartment } from './departmentCoverage';
import { departmentCouncilRecords } from '../data/departmentCouncilRecords';
import { departmentAwards } from '../../build/departmentAwards';
import type { DirectoryProvider } from './providerCatalog';

test('an approval, trade-in proposal and collection rate retain separate meanings', () => {
  const get = (key: string) => departmentCouncilRecords.find((r) => r.registryKey === key)!;
  const approved = countDepartment(undefined, get('FDID:FL:10062'), false);
  assert.equal(approved.device, 1);
  assert.equal(approved.inventory, 0);
  assert.equal(approved.purchase, 0);
  assert.equal(countDepartment(undefined, get('FDID:ME:C0260'), false).inventory, 1);
  assert.equal(countDepartment(undefined, get('FDID:NH:80230'), false).denials, 0);
  const mix = countDepartment(undefined, get('FDID:WA:31M08'), false);
  assert.equal(mix.payerMix, 1);
  assert.equal(mix.denials, 0);
});
test('municipal-only payees and ambiguous operator identities stay out of profile awards', () => {
  const rows: DirectoryProvider[] = ['city of euclid', 'city of euclid'].map((name, i) => ({
    ref: { state: 'OH', source: 'registry', id: 'usfa:OH:' + i },
    name,
    city: 'Euclid',
    kind: 'fire',
    zip: '',
    county: '',
  }));
  const edition = departmentAwards('OH', rows, {});
  assert.deepEqual(edition.byProvider, {});
  assert.ok(edition.counters.grantRows > 0);
  const known = departmentAwards('OH', [], {});
  assert.equal(known.counters.matched, 0);
});

test('Texas grant approvals use the department name and county, without spreading one award to several profiles', () => {
  const elmwood: DirectoryProvider = {
    ref: { state: 'TX', source: 'registry', id: 'usfa:TX:AA403' },
    name: 'Elmwood Volunteer Fire Department, Inc.',
    kind: 'fire',
    city: 'Palestine',
    zip: '75803',
    county: '48001',
  };
  const sameNameElsewhere: DirectoryProvider = {
    ...elmwood,
    ref: { state: 'TX', source: 'registry', id: 'usfa:TX:OTHER' },
    county: '48003',
  };
  const counties = { '48001': 'Anderson County', '48003': 'Andrews County' };
  const edition = departmentAwards('TX', [elmwood, sameNameElsewhere], counties);
  const award = edition.byProvider['FDID:TX:AA403'].find(row => row.title.includes('Slip-On Unit'));
  assert.equal(award?.amount, 45000);
  assert.equal(award?.status, 'Awarded');
  assert.equal(edition.byProvider['FDID:TX:OTHER'], undefined);
  const ambiguous = departmentAwards('TX', [elmwood, { ...sameNameElsewhere, county: '48001' }], counties);
  assert.equal(ambiguous.byProvider['FDID:TX:AA403'], undefined);
  assert.ok(ambiguous.counters.ambiguous > 0);
});

test('retained enrollment and rate observations count once per matched provider without becoming claims or outcomes',()=>{
  const c=countDepartment(undefined,undefined,false);
  addOfficialSourceCoverage(c,{billingNpis:['123','456'],officialEnrollmentRows:4,officialMoCredentialRows:1,waAmbulanceRateRows:6});
  assert.equal(c.organizationBillingIdentity,1);
  assert.equal(c.officialEnrollment,1);
  assert.equal(c.officialMoCredential,1);
  assert.equal(c.waRates,1);
  assert.equal(c.medicare,0);
  assert.equal(c.medicaid,0);
  assert.equal(c.agencyOutcomes,0);
  assert.equal(c.physicianAnnual,0);
});

test('exact provider evidence categories are the single source for rollups and directory filters',()=>{
  const profile=countDepartment(undefined,undefined,false);
  addOfficialSourceCoverage(profile,{billingNpis:['123'],officialEnrollmentRows:2,waAmbulanceRateRows:1});
  const categories=profileEvidenceCategories(profile);
  assert.deepEqual(categories,['organizationBillingIdentity','officialEnrollment','waRates']);
  assert.equal(evidenceCategorySections.waRates,'claims');
  assert.deepEqual(parseDepartmentEvidenceIndex({'registry/nppes:123':{evidenceCategories:categories}}),{'registry/nppes:123':categories});
  assert.throws(()=>parseDepartmentEvidenceIndex({'registry/nppes:123':{evidenceCategories:['invented']}}));
  assert.throws(()=>parseDepartmentEvidenceIndex({'registry/nppes:123':{evidenceCategories:['waRates','waRates']}}));
  const state=emptyCoverage(),county=emptyCoverage();
  accumulateProviderCoverage(state,profile);accumulateProviderCoverage(county,profile);
  assert.deepEqual(state,county);assert.equal(state.officialEnrollment,1);
});

test('county funding consumes canonical source geography without requiring a provider or counting candidates',()=>{
 const counts={records:3,observations:3,linked:1,geography_unresolved:0,identity_unresolved:1,ambiguous:1,identity_conflict:0,duplicate:0,excluded:0,review_required:0};
 const shard={schemaVersion:1,state:'FL',counties:{'12009':{'funding-pa':counts},'12011':{}}};
 const summary=countyFundingSummary(shard,'FL','12009');
 assert.equal(summary.publicAssistance.sourceRows,3);
 assert.equal(summary.publicAssistance.linked,1);
 assert.equal(summary.publicAssistance.unmatched,1);
 assert.equal(summary.publicAssistance.ambiguous,1);
 assert.equal(summary.afg.sourceRows,0);
 assert.equal(countyFundingSummary(shard,'FL','12011').publicAssistance.sourceRows,0);
 assert.throws(()=>countyFundingSummary(shard,'GA','12009'));
 assert.throws(()=>countyFundingSummary(shard,'FL','12099'));
 assert.throws(()=>countyFundingSummary({...shard,counties:{'12009':{'funding-pa':{...counts,records:4}}}},'FL','12009'));
 assert.throws(()=>countyFundingSummary({...shard,counties:{'12009':{'funding-pa':{...counts,geography_unresolved:1}}}},'FL','12009'));
});

test('retained equipment references and dated lifecycle facts reach independent evidence filters',()=>{
 const source={label:'Retained official record',date:'2025-01-01',url:'https://example.gov/record'};
 const baseline={registryKey:'FDID:FL:TEST1',registryName:'Fixture',funding:[
  {title:'Award for 4 AEDs and 2 mechanical CPR devices',status:'Awarded' as const,basis:'Award only',source},
  {title:'Grant for ZOLL X Series and Hamilton Ventilator',status:'Awarded' as const,basis:'Award only',source},
 ]};
 const documents=countDepartment(undefined,baseline,false);
 assert.deepEqual(profileEvidenceCategories(documents).filter(k=>k.endsWith('Reference')),['aedReference','monitorReference','cprReference','ventilatorReference']);
 assert.equal(documents.aed,0);assert.equal(documents.inventory,0);assert.equal(documents.device,0);assert.equal(documents.purchase,0);
 const dated=countDepartment(undefined,{...baseline,equipment:[{category:'monitor',status:'Documented historically',details:'Original observation',source,
   acquiredOn:'2024-01-02',warrantyEnds:'2025-01-02',serviceEnds:'2026-01-02',
  }]},false);
 assert.equal(dated.acquisitionEvidence,1);assert.equal(dated.warrantyEvidence,1);assert.equal(dated.serviceEvidence,1);assert.equal(dated.replacementEvidence,0);
 const state=emptyCoverage(),county=emptyCoverage();
 accumulateProviderCoverage(state,dated);accumulateProviderCoverage(county,dated);
 assert.deepEqual(state,county);assert.equal(state.aedReference,1);
 for(const k of profileEvidenceCategories(dated).filter(k=>k.endsWith('Reference')||k.endsWith('Evidence')))assert.equal(evidenceCategorySections[k],'equipment');
});

test('one state outage does not suppress loaded national evidence; missing route editions fail closed',async()=>{
 const {loadDepartmentEvidenceIndexes,incompleteEvidenceStates}=await import('./departmentCoverage');
 const loaded=await loadDepartmentEvidenceIndexes(['FL','GA','VA','FL'],async state=>{
  if(state==='GA')throw Error('Network unavailable');
  if(state==='VA')return {};
  return {'registry/usfa:FL:1':['funding','aedReference']};
 });
 assert.deepEqual(loaded.failed,['GA']);
 assert.deepEqual(loaded.byState.FL,{'registry/usfa:FL:1':['funding','aedReference']});
 assert.deepEqual(incompleteEvidenceStates(['FL','GA','VA'].map(state=>({ref:{state,source:'registry',id:'usfa:'+state+':1'}})),loaded.byState),['GA','VA']);
 const retry=await loadDepartmentEvidenceIndexes(['GA'],async()=>({'registry/usfa:GA:1':[]}));
 assert.deepEqual(retry.failed,[]);assert.deepEqual(incompleteEvidenceStates([{ref:{state:'GA',source:'registry',id:'usfa:GA:1'}}],retry.byState),[]);
});
