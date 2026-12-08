import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import type {OpenFemaAfgEdition} from '../src/services/openFemaAfgAwards';
import {archiveLegalName,parseFederalGrantArchive,type FederalGrantArchiveGroup,type FederalGrantArchiveRow} from '../src/services/retainedFederalGrantArchive';
const raw=readFileSync(new URL('./data/federal-afg-archive-source.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),'ece2e312814defa3d9319fc2230a777e2514ca42c6dc946c81c2a41d2d4a2f05');
const pack=JSON.parse(raw.toString('utf8')) as {schemaVersion:number;source:string;records:FederalGrantArchiveRow[]};
const counties=JSON.parse(readFileSync(new URL('../../../scripts/fixtures/census-2026-county-identities.json',import.meta.url),'utf8')).counties as {USPS:string;GEOID:string;NAME:string}[];
const countyKey=(v:string)=>archiveLegalName(v);
const shortCounty=(v:string)=>countyKey(v).replace(/ (CITY AND BOROUGH|CENSUS AREA|COUNTY|PARISH|BOROUGH|MUNICIPALITY)$/,'');
function countyFor(state:string,name:string){
 if(!name.trim())return undefined;
 const scoped=counties.filter(c=>c.USPS===state),exact=scoped.filter(c=>countyKey(c.NAME)===countyKey(name));
 if(exact.length===1)return exact[0].GEOID;
 const reduced=scoped.filter(c=>shortCounty(c.NAME)===shortCounty(name));
 return reduced.length===1?reduced[0].GEOID:undefined;
}
export function buildFederalGrantArchive(edition:OpenFemaAfgEdition){
 assert.equal(pack.schemaVersion,1);assert.equal(pack.source,'USAspending official CSV');
 const originals=new Map(edition.records.map(r=>[r.id,r])),groups=new Map<string,FederalGrantArchiveGroup>();
 for(const row of pack.records){
  const rid=row.sourceId.split('/').at(-1)!,prior=originals.get(rid),v=row.values;
  assert.ok(prior&&prior.programName==='Assistance to Firefighters Grants'&&prior.awardNumber===v.award_id_fain&&archiveLegalName(prior.vendorName)===archiveLegalName(v.recipient_name)&&prior.vendorState===v.recipient_state_code,'Archive source relationship differs');
  const group=groups.get(rid)??{femaSourceUrl:'https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/'+encodeURIComponent(rid),awardNumber:prior.awardNumber,recipient:prior.vendorName,state:prior.vendorState,recipientCountyFips:[],rows:[]};
  const county=countyFor(group.state,v.recipient_county_name);if(county&&!group.recipientCountyFips.includes(county))group.recipientCountyFips.push(county);
  group.rows.push(row);groups.set(rid,group);
 }
 const records=[...groups.values()].map(g=>({...g,recipientCountyFips:g.recipientCountyFips.sort()})).sort((a,b)=>a.femaSourceUrl.localeCompare(b.femaSourceUrl));
 return parseFederalGrantArchive({schemaVersion:1,source:'USAspending official CSV',records});
}
