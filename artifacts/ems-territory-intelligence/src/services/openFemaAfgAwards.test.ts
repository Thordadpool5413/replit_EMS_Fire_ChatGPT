import assert from 'node:assert/strict';
import test from 'node:test';
import type { DirectoryProvider } from './providerCatalog';
import { resolveOpenFemaAfgAwards, indexOpenFemaAfgRowsByState, afgSourceObservation, retainedAfgRecipientCounty, type OpenFemaAfgEdition } from './openFemaAfgAwards';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const provider = (id: string, state: string, name: string, aliases: string[] = []): DirectoryProvider =>
  ({
    ref: { source: 'usfa', state, id },
    name,
    aliases,
  }) as DirectoryProvider;

const row = (overrides: Partial<{
  id: string;
  awardNumber: string;
  vendorState: string;
  vendorName: string;
  awardAmount: number | null;
  fiscalYear: number;
  programName: string;
}> = {}) => ({
  id: 'fema-record-1',
  awardNumber: 'EMW-2024-FG-00001',
  vendorState: 'FL',
  vendorName: 'Cocoa Fire Rescue',
  awardAmount: 125000,
  fiscalYear: 2024,
  programName: 'Assistance to Firefighters Grants',
  ...overrides,
});

const edition = (records: ReturnType<typeof row>[]) => ({
  checked: '2026-12-01',
  firstFiscalYear: 2005,
  lastFiscalYear: 2024,
  records,
});

test('attaches historical AFG records only to one exact normalized same-state provider', () => {
  const agencies = [
    provider('cocoa', 'FL', 'Cocoa Fire Department', ['Cocoa Fire Rescue']),
    provider('other-state', 'GA', 'Cocoa Fire Rescue'),
  ];
  const result = resolveOpenFemaAfgAwards('FL', agencies, edition([row()]));
  const events = Object.values(result.byProvider).flat();
  assert.equal(result.counters.sourceRows, 1);
  assert.equal(result.counters.attachedRows, 1);
  assert.equal(result.dispositions[0].status,'linked');
  assert.equal(result.dispositions[0].providerKeys.length,1);
  assert.equal(result.dispositions[0].evidenceId,events[0].evidenceId);
  assert.equal(result.counters.profileCount, 1);
  assert.equal(events.length, 1);
  assert.equal(events[0].evidenceType, 'fema-afg');
  assert.equal(events[0].recipient, 'Cocoa Fire Rescue');
  assert.equal(events[0].fiscalYear, 2024);
  assert.equal(events[0].amount, 125000);
  assert.equal(events[0].source.url, 'https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/fema-record-1');
  assert.match(events[0].basis, /does not establish a specific item/);
});

test('withholds ambiguous and unmatched awardees and never moves awards across states', () => {
  const agencies = [
    provider('first', 'FL', 'Cocoa Fire Rescue'),
    provider('second', 'FL', 'Cocoa Fire Rescue'),
    provider('elsewhere', 'GA', 'Titusville Fire Department'),
  ];
  const result = resolveOpenFemaAfgAwards('FL', agencies, edition([
    row({ id: 'ambiguous' }),
    row({ id: 'unmatched', vendorName: 'Titusville Fire Department' }),
  ]));
  assert.deepEqual(Object.keys(result.byProvider), []);
  assert.equal(result.counters.sourceRows, 2);
  assert.equal(result.counters.ambiguousRows, 1);
  assert.deepEqual(result.dispositions.map(r=>[r.status,r.providerKeys.length]),[['ambiguous',2],['unmatched',0]]);
  assert.equal(result.counters.unmatchedRows, 1);
  assert.equal(result.counters.attachedRows, 0);
});

test('common township abbreviations match one canonical provider', () => {
  const result = resolveOpenFemaAfgAwards('OH', [
    provider('OH-1', 'OH', 'Austintown Township Fire Department'),
  ], edition([
    row({ id: 'township-abbrev', vendorName: 'AUSTINTOWN TWP FIRE DEPT', vendorState: 'OH' }),
  ]));

  assert.equal(result.counters.attachedRows, 1);
  assert.equal(result.counters.ambiguousRows, 0);
});

test('township abbreviation collisions stay ambiguous', () => {
  const result = resolveOpenFemaAfgAwards('OH', [
    provider('OH-1', 'OH', 'Austintown Township Fire Department'),
    provider('OH-2', 'OH', 'Austintown Township Fire Dept'),
  ], edition([
    row({ id: 'township-collision', vendorName: 'AUSTINTOWN TWP FIRE DEPARTMENT', vendorState: 'OH' }),
  ]));

  assert.equal(result.counters.attachedRows, 0);
  assert.equal(result.counters.ambiguousRows, 1);
});

test('does not attach a different FEMA program through a matching name', () => {
  const result = resolveOpenFemaAfgAwards(
    'FL',
    [provider('cocoa', 'FL', 'Cocoa Fire Rescue')],
    edition([row({ programName: 'Other Preparedness Grant' })]),
  );
  assert.deepEqual(Object.keys(result.byProvider), []);
  assert.equal(result.counters.unmatchedRows, 1);
});

test('detects duplicate source identifiers instead of duplicating provider evidence', () => {
  assert.throws(
    () => resolveOpenFemaAfgAwards(
      'FL',
      [provider('cocoa', 'FL', 'Cocoa Fire Rescue')],
      edition([row(), row()]),
    ),
    /Duplicate OpenFEMA AFG source record/,
  );
});

test('reviewed St Lucie state EMS license and NPI collapse to one canonical awardee without duplicating grants',()=>{
 const name='ST LUCIE COUNTY FIRE DISTRICT';
 const agencies=[{ref:{state:'FL',source:'registry',id:'nppes:1649261744'},name},{ref:{state:'FL',source:'state-ems',id:'5604'},name}] as DirectoryProvider[];
 const result=resolveOpenFemaAfgAwards('FL',agencies,edition([row({id:'32dcca0f-16fc-4565-b2d4-b39353ae7062',vendorName:name,awardNumber:'EMW-2019-FG-01165',fiscalYear:2019}),row({id:'9c49412d-ba83-4991-9964-4b0c6719a5bd',vendorName:name,awardNumber:'EMW-2022-FG-00033',fiscalYear:2022})]));
 assert.equal(result.counters.attachedRows,2);assert.equal(result.counters.ambiguousRows,0);
 assert.deepEqual(Object.keys(result.byProvider),['NPI:1649261744']);
 assert.equal(new Set(result.byProvider['NPI:1649261744'].map(x=>x.evidenceId)).size,2);
});

test('exact reviewed award applies only to its own native record, never to similarly named recipients',()=>{
 const agencies=[provider('reviewed','PA','Bigler Jackson Woodland Volunteer Fire Company')];
 const reviewed=new Map([['first',{recordId:'first',providerKey:'reviewed',providerName:'Bigler Jackson Woodland Volunteer Fire Company',reviewedOn:'2026-12-07',method:'Reviewed award and operating identity',evidenceUrls:['https://clearfieldcountypa.gov/291/Fire','https://www.bradfordtwp.org/local-county-contact-information']}]]);
 const input=edition([row({id:'first',vendorState:'PA',vendorName:'BJW FIRE CO'}),row({id:'second',vendorState:'PA',vendorName:'BJW FIRE CO'})]);
 const result=resolveOpenFemaAfgAwards('PA',agencies,input,reviewed);
 assert.equal(result.counters.attachedRows,1);assert.equal(result.counters.unmatchedRows,1);
 assert.equal(result.byProvider.reviewed[0].identityReview?.recordId,'first');
 assert.throws(()=>resolveOpenFemaAfgAwards('PA',[],input,reviewed),/Reviewed FEMA provider missing/);
});

test('single-pass AFG state partition conserves the entire pinned original award edition and ordering',()=>{
 const original=JSON.parse(gunzipSync(readFileSync(new URL('../../build/data/department-awards.json.gz',import.meta.url))).toString()) as OpenFemaAfgEdition;
 const indexed=indexOpenFemaAfgRowsByState(original.records);
 const jurisdictions=new Set(original.records.map(row=>row.vendorState));
 assert.deepEqual(new Set(indexed.keys()),jurisdictions);
 assert.equal([...indexed.values()].reduce((n,rows)=>n+rows.length,0),original.sourceRows);
 for(const state of jurisdictions){
  const expected=original.records.filter(row=>row.vendorState===state);
  assert.deepEqual(indexed.get(state),expected,state);
  assert.ok(indexed.get(state)!.every((row,i)=>row===expected[i]),state);
 }
 // A scoped batch must produce exactly the same attached, ambiguous and held
 // dispositions as processing the whole edition for that jurisdiction.
 const fixtures=[row(),row({id:'ambiguous',vendorName:'Shared Fire Department'}),row({id:'outside',vendorState:'GA'}),row({id:'held',vendorName:'Unidentified Fire Company'})];
 const providers=[provider('cocoa','FL','Cocoa Fire Rescue'),provider('first','FL','Shared Fire Department'),provider('second','FL','Shared Fire Department')];
 const batches=indexOpenFemaAfgRowsByState(fixtures);
 assert.deepEqual(resolveOpenFemaAfgAwards('FL',providers,edition(batches.get('FL')!)),resolveOpenFemaAfgAwards('FL',providers,edition(fixtures)));
});

test('native grant recipient geography is independent of an operating route and never uses performance geography',()=>{
 const base=afgSourceObservation(row(),'2026-12-01');
 const countyState=new Map([['12009','FL'],['12095','FL'],['13121','GA']]);
 const names={'12009':'Brevard','12095':'Orange','13121':'Fulton'};
 const detail={femaSourceUrl:base.sourceUrl,awardNumber:base.awardNumber,state:'FL',recipientCountyFips:'12009',performanceCountyFips:'12095'} as NonNullable<typeof base.federalGrantDetail>;
 const archive={femaSourceUrl:base.sourceUrl,awardNumber:base.awardNumber,state:'FL',recipientCountyFips:['12009']} as NonNullable<typeof base.federalGrantArchive>;
 assert.equal(retainedAfgRecipientCounty({...base,federalGrantDetail:detail},'FL',countyState,names),'12009');
 assert.equal(retainedAfgRecipientCounty({...base,federalGrantArchive:archive},'FL',countyState,names),'12009');
 assert.equal(retainedAfgRecipientCounty({...base,federalGrantDetail:detail,federalGrantArchive:archive},'FL',countyState,names),'12009');
 assert.equal(retainedAfgRecipientCounty({...base,federalGrantDetail:{...detail,recipientCountyFips:null}},'FL',countyState,names),undefined);
 assert.equal(retainedAfgRecipientCounty({...base,federalGrantDetail:detail,federalGrantArchive:{...archive,recipientCountyFips:['12095']}},'FL',countyState,names),undefined);
 assert.equal(retainedAfgRecipientCounty({...base,federalGrantArchive:{...archive,recipientCountyFips:['12009','12095']}},'FL',countyState,names),undefined);
 assert.equal(retainedAfgRecipientCounty({...base,federalGrantArchive:{...archive,recipientCountyFips:['13121']}},'FL',countyState,names),undefined);
 assert.equal(retainedAfgRecipientCounty({...base,federalGrantArchive:{...archive,femaSourceUrl:'https://example.gov/different'}},'FL',countyState,names),undefined);
 assert.equal(retainedAfgRecipientCounty({...base,federalGrantArchive:archive},'FL',countyState,{}),undefined);
});

test('funding fallback requires a unique expanded operating name and geographic approval',()=>{
 const agency={...provider('cocoa','FL','Cocoa Fire Department'),county:'12009'};
 const input=edition([row({vendorName:'Cocoa F.D.'})]);
 const resolve=(ps:DirectoryProvider[],ok=true)=>resolveOpenFemaAfgAwards('FL',ps,input,new Map(),()=>ok);
 assert.equal(resolve([agency]).counters.attachedRows,1);
 assert.equal(resolve([agency],false).counters.attachedRows,0);
 assert.equal(resolve([agency,{...provider('other','FL','Cocoa Fire Dept'),county:'12009'}]).counters.attachedRows,0);
 assert.equal(resolve([{...agency,name:'Cocoa Fire Department 2'}]).counters.attachedRows,0);
 assert.equal(resolve([{...agency,county:''}]).counters.attachedRows,0);
 assert.equal(resolve([{...agency,name:'Cocoa Fire District'}]).counters.attachedRows,0);
});

test('district and rescue variants retain unit and agency type',()=>{
 for(const [reported,full] of [['Cocoa F.P.D.','Cocoa Fire Protection District'],['Cocoa Fire & Rescue','Cocoa Fire Rescue']]){
  const input=edition([row({vendorName:reported})]);
  const count=(name:string)=>resolveOpenFemaAfgAwards('FL',[{...provider('cocoa','FL',name),county:'12009'}],input,new Map(),()=>true).counters.attachedRows;
  assert.equal(count(full),1);assert.equal(count(full+' 2'),0);assert.equal(count('Cocoa Fire Department'),0);
 }
});
