import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcileWaRates,parseWaRateShard,type WaRate } from './waAmbulanceRates';
import type { MatchCandidate } from './officialEligibilityEvidence';
const base:WaRate={sourceRow:1,gaso_name:'Example department',gaso_npi:'1548264427',rate_type:'resident',effective_date:'2025-01-01T00:00:00.000',recorded_date:'2025-02-01T00:00:00.000',a0425_mileage:'0',a0429_bls_e:'1000.25',service_counties:'King, Snohomish'};
const provider:MatchCandidate={state:'WA',key:'registry/usfa:WA:123',billingNpis:[base.gaso_npi],locations:[]};
test('exact GASO association preserves amounts, zero, missing fields, periods and contract context',()=>{
  const contract:WaRate={...base,sourceRow:2,rate_type:'contract1',contracted_ambulance_provider:'1720004112',contracted_ambulance_provider_name:'Reported contractor'};
  const other={...provider,key:'registry/usfa:WA:456',billingNpis:['1720004112']};
  const r=reconcileWaRates([base,contract],[provider,other]);
  assert.deepEqual(r.byProfile[provider.key],[base,contract]);assert.equal(r.byProfile[other.key],undefined);
  assert.ok(r.audit.every(x=>x.disposition==='mapped_exact_gaso_npi'));
  assert.equal(r.byProfile[provider.key][0].a0425_mileage,'0');
  assert.equal(r.byProfile[provider.key][0].a0434_sct,undefined);
  assert.deepEqual(parseWaRateShard({schemaVersion:1,state:'WA',observedOn:'2026-12-02',sourceUrl:'https://data.wa.gov/d/r9b2-b8ff',byProfile:r.byProfile}).byProfile,r.byProfile);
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
