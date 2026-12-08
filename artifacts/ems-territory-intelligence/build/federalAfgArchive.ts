import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import type {OpenFemaAfgEdition} from '../src/services/openFemaAfgAwards';
import {parseFederalGrantArchive} from '../src/services/retainedFederalGrantArchive';
const read=(path:string)=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const normalize=(s:string)=>s.trim().replace(/\s+/g,' ').toUpperCase();
export function buildFederalGrantArchive(original:OpenFemaAfgEdition){
 const pack=parseFederalGrantArchive(read('./data/federal-afg-archive-source.json'));
 const bySource=new Map(original.records.map(x=>['https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/'+encodeURIComponent(x.id),x]));
 const counties=read('../../../scripts/fixtures/census-2026-county-identities.json').counties as {GEOID:string;USPS:string}[];
 const countyState=new Map(counties.map(x=>[x.GEOID,x.USPS])),stateCode=new Map(counties.map(x=>[x.GEOID.slice(0,2),x.USPS]));
 for(const r of pack.records){
  const o=bySource.get(r.femaSourceUrl),v=r.values;
  assert.ok(o&&o.awardNumber===v.award_id_fain&&normalize(o.vendorName)===normalize(v.recipient_name)&&o.vendorState===r.recipientState&&o.programName==='Assistance to Firefighters Grants','Unbound federal archive row');
  const rs=v.recipient_country_code==='USA'?stateCode.get(v.prime_award_transaction_recipient_state_fips_code)??null:null;
  const ps=v.primary_place_of_performance_country_code==='USA'?stateCode.get(v.prime_award_transaction_place_of_performance_state_fips_code)??null:null;
  assert.equal(r.recipientState,rs);assert.equal(r.performanceState,ps);
  assert.equal(r.recipientCountyFips,rs&&countyState.get(v.prime_award_transaction_recipient_county_fips_code)===rs?v.prime_award_transaction_recipient_county_fips_code:null);
  assert.equal(r.performanceCountyFips,ps&&countyState.get(v.prime_award_transaction_place_of_performance_county_fips_code)===ps?v.prime_award_transaction_place_of_performance_county_fips_code:null);
 }
 return pack;
}
