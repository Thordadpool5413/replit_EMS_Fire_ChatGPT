import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcileWaRates,parseWaRateShard,type WaRate } from './waAmbulanceRates';
import type { MatchCandidate } from './officialEligibilityEvidence';
const base:WaRate={sourceRow:1,gaso_name:'Example department',gaso_npi:'1548264427',rate_type:'resident',effective_date:'2025-01-01T00:00:00.000',recorded_date:'2025-02-01T00:00:00.000',a0425_mileage:'0',a0429_bls_e:'1000.25',service_counties:'King, Snohomish'};
const provider:MatchCandidate={state:'WA',key:'registry/usfa:WA:123',billingNpis:[base.gaso_npi],locations:[]};
test('exact GASO association preserves amounts, zero, missing fields, periods and contract context',()=>{
  const contract:WaRate={...base,sourceRow:2,rate_type:'contract1',contracted_ambulance_provider:'1699760892',contracted_ambulance_provider_name:'Reported contractor'};
  const other={...provider,key:'registry/usfa:WA:456',billingNpis:['1699760892']};
  const r=reconcileWaRates([base,contract],[provider,other]);
  assert.deepEqual(r.byProfile[provider.key],[base,contract]);assert.equal(r.byProfile[other.key],undefined);
  assert.ok(r.audit.every(x=>x.disposition==='mapped_exact_gaso_npi'));
  assert.equal(r.byProfile[provider.key][0].a0425_mileage,'0');
  assert.equal(r.byProfile[provider.key][0].a0434_sct,undefined);
  assert.deepEqual(r.byContractorProfile[other.key],[{row:contract,rateSettingProfile:provider.key}]);
  const shard={schemaVersion:2,state:'WA',observedOn:'2026-12-02',sourceUrl:'https://data.wa.gov/d/r9b2-b8ff',byProfile:r.byProfile,byContractorProfile:r.byContractorProfile};
  assert.deepEqual(parseWaRateShard(JSON.parse(JSON.stringify(shard))).byContractorProfile,r.byContractorProfile);
  assert.throws(()=>parseWaRateShard({...shard,byContractorProfile:{[provider.key]:[{row:contract,rateSettingProfile:provider.key}]}}));
});
test('unmatched, invalid, ambiguous and wrong-state IDs never create rate associations',()=>{
  assert.equal(reconcileWaRates([base],[]).audit[0].disposition,'hold_no_exact_gaso_npi');
  const ambiguous=reconcileWaRates([base],[provider,{...provider,key:'other'}]);
  assert.equal(ambiguous.audit[0].disposition,'hold_multiple_routes');assert.deepEqual(ambiguous.byProfile,{});
  assert.equal(reconcileWaRates([{...base,gaso_npi:'123'}],[provider]).audit[0].disposition,'hold_invalid_npi');
  assert.throws(()=>reconcileWaRates([base],[{...provider,state:'OR'}]));
  assert.throws(()=>reconcileWaRates([base,base],[provider]));
  assert.throws(()=>reconcileWaRates([{...base,a0425_mileage:'N/A'}],[provider]));
});

test('contractor can be linked without a resolved rate setter; self and ambiguous identities never double-attribute rates',()=>{
  const contract:WaRate={...base,sourceRow:2,rate_type:'contract1',gaso_npi:'0000000000',contracted_ambulance_provider:base.gaso_npi};
  const result=reconcileWaRates([contract],[provider]);
  assert.deepEqual(result.byProfile,{});
  assert.equal(result.byContractorProfile[provider.key].length,1);
  assert.equal(result.byContractorProfile[provider.key][0].rateSettingProfile,undefined);
  const self=reconcileWaRates([{...contract,gaso_npi:base.gaso_npi}],[provider]);
  assert.equal(self.contractorAudit[0].disposition,'same_rate_setting_profile');
  assert.deepEqual(self.byContractorProfile,{});
  const conflict=reconcileWaRates([contract],[provider,{...provider,key:'other'}]);
  assert.equal(conflict.contractorAudit[0].disposition,'hold_multiple_contractor_routes');
  assert.deepEqual(conflict.byContractorProfile,{});
  const missing=reconcileWaRates([{...contract,contracted_ambulance_provider:'0000000000'}],[provider]);
  assert.equal(missing.contractorAudit[0].disposition,'hold_invalid_contractor_npi');
});
