import {readFileSync} from './directBuildReads';
import {assertMunicipalBeneficiaryCoverage} from '../src/services/municipalBeneficiaryEvidence';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import type {OpenFemaAfgEdition} from '../src/services/openFemaAfgAwards';
import {parseFederalGrantArchiveSource,groupFederalGrantArchive,parseFederalGrantArchive} from '../src/services/retainedFederalGrantArchive';
const raw=readFileSync(new URL('./data/federal-afg-archive-source.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),'1cd97562e0239cbce6a22321b57b74021a9174211470d1f08c212a758c48d11a');
const source=parseFederalGrantArchiveSource(JSON.parse(raw.toString('utf8')));
const counties=JSON.parse(readFileSync(new URL('../../../scripts/fixtures/census-2026-county-identities.json',import.meta.url),'utf8')).counties as {USPS:string;GEOID:string}[];
const countyState=new Map(counties.map(x=>[x.GEOID,x.USPS])),stateCode=new Map(counties.map(x=>[x.GEOID.slice(0,2),x.USPS]));
export function buildFederalGrantArchive(original:OpenFemaAfgEdition){
 const bySource=new Map(original.records.map(x=>['https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/'+encodeURIComponent(x.id),x]));
 for(const r of source.records){
  const o=bySource.get(r.femaSourceUrl),v=r.values;
  assert.ok(o&&o.programName==='Assistance to Firefighters Grants','Missing original FEMA award');
  const rs=v.recipient_country_code==='USA'?stateCode.get(v.prime_award_transaction_recipient_state_fips_code)??null:null;
  const ps=v.primary_place_of_performance_country_code==='USA'?stateCode.get(v.prime_award_transaction_place_of_performance_state_fips_code)??null:null;
  assert.equal(r.recipientState,rs);assert.equal(r.performanceState,ps);
  assert.equal(r.recipientCountyFips,rs&&countyState.get(v.prime_award_transaction_recipient_county_fips_code)===rs?v.prime_award_transaction_recipient_county_fips_code:null);
  assert.equal(r.performanceCountyFips,ps&&countyState.get(v.prime_award_transaction_place_of_performance_county_fips_code)===ps?v.prime_award_transaction_place_of_performance_county_fips_code:null);
 }
 const beneficiaryCoverage=assertMunicipalBeneficiaryCoverage(source.records);
 console.log('Exact municipal beneficiary review delivery: '+JSON.stringify(beneficiaryCoverage));
 return parseFederalGrantArchive(groupFederalGrantArchive(source,bySource));
}
