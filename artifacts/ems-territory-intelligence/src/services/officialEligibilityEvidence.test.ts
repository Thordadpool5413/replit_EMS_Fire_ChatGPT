import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcileOfficialEligibility,type EnrollmentRow,type CredentialRow,type MatchCandidate} from './officialEligibilityEvidence';
const base:MatchCandidate={key:'registry/usfa:MO:123',state:'MO',billingNpis:['1548264427'],locations:[{name:'Example Fire Dept',address:'123 N. Main Street',city:'Example',zip:'63101'}]};
const enrollment:EnrollmentRow={npi:'1548264427',enrollmentId:'O20151030000806',pacId:'8325358559',organization:'Example organization',enrollmentState:'MO',multipleNpi:false};
const credential:CredentialRow={credential:'123',scope:'emra',classification:'EMRA',organization:'Example Fire Department',street:'123 North Main St',city:'Example',zip:'63101',county:'Example',reportedState:'MO',sourceUrl:'https://data.mo.gov/resource/48x6-nbth.json'};
test('exact NPI and independent organization address matches preserve separate evidence',()=>{
  const result=reconcileOfficialEligibility('MO',[base],[enrollment],[credential]);
  assert.deepEqual(result.byProfile[base.key],{enrollments:[enrollment],credentials:[credential]});
});
test('conflicting candidates and air operator scope fail closed',()=>{
  const result=reconcileOfficialEligibility('MO',[base,{...base,key:'neris/FD123'}],[enrollment],[credential,{...credential,scope:'air'}]);
  assert.equal(Object.keys(result.byProfile).length,0);
  assert.deepEqual(result.audit.map(x=>x.status),['hold_multiple_provider_routes','hold_multiple_provider_routes','hold_air_operator_base_scope']);
});
test('name alone and missing source enrollment are never evidence',()=>{
  const result=reconcileOfficialEligibility('MO',[{...base,billingNpis:[],locations:[{...base.locations[0],address:'999 Main St'}]}],[enrollment],[credential]);
  assert.deepEqual(result.byProfile,{});
  assert.deepEqual(result.audit.map(x=>x.status),['hold_no_same_state_billing_npi','hold_no_exact_name_street_zip']);
});

test('cross-state and missing-address credentials remain held without aborting the source census',()=>{
  const result=reconcileOfficialEligibility('MO',[base],[],[{...credential,reportedState:'KS'},{...credential,credential:'124',reportedState:''}]);
  assert.deepEqual(result.byProfile,{});
  assert.deepEqual(result.audit.map(x=>x.status),['hold_non_missouri_or_missing_source_address','hold_non_missouri_or_missing_source_address']);
});

test('previously reviewed source-native credential joins resolve only the exact current route and preserve source context',()=>{
  const changedName={...base,locations:[{...base.locations[0],name:'Previously reviewed legal alias'}]};
  const links=new Map([['emra:123',base.key]]);
  const result=reconcileOfficialEligibility('MO',[changedName],[],[credential],links);
  assert.equal(result.audit[0].status,'mapped_reviewed_source_native_credential');
  assert.deepEqual(result.audit[0].candidates,[base.key]);
  assert.deepEqual(result.byProfile[base.key].credentials,[{...credential,matchBasis:'reviewed_source_native_credential'}]);
  const other={...base,key:'neris/FD123'};
  const conflict=reconcileOfficialEligibility('MO',[changedName,other],[],[credential],links);
  assert.equal(conflict.audit[0].status,'hold_reviewed_credential_identity_conflict');
  assert.deepEqual(conflict.byProfile,{});
  assert.equal(reconcileOfficialEligibility('MO',[],[],[credential],links).audit[0].status,'hold_reviewed_route_missing');
});
