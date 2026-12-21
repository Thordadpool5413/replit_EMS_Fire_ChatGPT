// Execute the actual existing source loaders' parsers, geographic selectors and
// original-value renderer against the built editions. Python independently
// compares the exact typed values and source geographic memberships.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {parseFederalAwardDetailEdition,federalGeographicDetails,federalCountyConflicts} from '../src/services/retainedFederalAwardDetail';
import {parseFederalGrantEdition,selectFederalGrantGeography} from '../src/services/retainedFederalGrantDetail';
import {parseFederalGrantArchive,selectFederalGrantArchive} from '../src/services/retainedFederalGrantArchive';
import {federalOriginalValues,type FederalPrefix} from '../src/services/federalOriginalValues';
import {FederalOriginalValueRows} from '../src/components/FederalOriginalValues';
const repository=fileURLToPath(new URL('../../../',import.meta.url));
const root=new URL('../dist/public/data/providers/',import.meta.url);
const read=(name:string)=>JSON.parse(readFileSync(new URL(name,root),'utf8'));
const contracts=parseFederalAwardDetailEdition(read('federal-award-details.json'));
const grants=parseFederalGrantEdition(read('federal-afg-award-details.json'));
const archive=parseFederalGrantArchive(read('federal-afg-archive.json'));
const canonical=JSON.parse(readFileSync(new URL('../../../scripts/fixtures/census-2026-county-identities.json',import.meta.url),'utf8')).counties as {GEOID:string;USPS:string}[];
assert.equal(canonical.length,3144);
const states=[...new Set(canonical.map(r=>r.USPS))].sort();assert.equal(states.length,51);
function capture(prefix:FederalPrefix,value:unknown){
 const p=federalOriginalValues(prefix,value);
 const html=renderToStaticMarkup(React.createElement(FederalOriginalValueRows,{rows:p.rows}));
 assert.equal((html.match(/data-federal-original-path=/g)??[]).length,p.rows.length);
 return p;
}
const records={
 contracts:Object.fromEntries(contracts.records.map(r=>[r.id,capture('federalAwardDetail',r)])),
 conflicts:Object.fromEntries((contracts.heldCountyConflicts??[]).map(r=>[r.id,capture('federalAwardDetail',{annualObservations:r.annualObservations})])),
 grants:Object.fromEntries(grants.records.map(r=>[r.id,capture('federalGrantDetail',r)])),
 archive:Object.fromEntries(archive.records.map(r=>[r.femaSourceUrl,capture('federalGrantArchive',r)])),
};
function scope(state:string,county?:string){
 return {
  contracts:federalGeographicDetails(contracts,state,county).map(({record,...roles})=>({id:record.id,...roles})),
  conflicts:federalCountyConflicts(contracts,state,county).map(({record,...roles})=>({id:record.id,...roles})),
  grants:selectFederalGrantGeography(grants,state,county).map(({record,...roles})=>({id:record.id,...roles})),
  archive:selectFederalGrantArchive(archive,state,county).map(r=>({id:r.femaSourceUrl,rows:r.rows.map(t=>t.nativeObservationKey)})),
 };
}
const scopes=Object.fromEntries([['US',scope('all')],...states.map(s=>[s,scope(s)]),...canonical.map(c=>[c.GEOID,scope(c.USPS,c.GEOID)])]);
const output=new URL('../../../generated-artifacts/provider-intelligence/',import.meta.url);mkdirSync(output,{recursive:true});
writeFileSync(new URL('federal-geographic-field-receipt.json',output),JSON.stringify({schemaVersion:1,sourceCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:repository,encoding:'utf8'}).trim(),records,scopes}));
console.log('Federal geographic original-value consumer receipt: '+JSON.stringify({states:states.length,counties:canonical.length,records:Object.fromEntries(Object.entries(records).map(([k,v])=>[k,Object.keys(v).length]))}));
