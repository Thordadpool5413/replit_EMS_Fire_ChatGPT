import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {ClinicalGeographyCoverage} from '../components/ClinicalGeographyCoverage';
import {emptyCoverage} from '../services/departmentCoverage';
import {MobileBottomNav} from '../components/MobileBottomNav';
import {ProviderEvidenceStatus} from '../components/PublicProviderEvidenceCoverage';
import {WorkspaceHub} from '../components/WorkspaceHub';
import {SourceRevision} from '../components/SourceRevision';
import {buildWorkspaceCsv} from './workspacePresentation';
import type {Agency} from '../types';
const task={id:'task-1',taskOnly:true,nextAction:'Review equipment list',dueDate:'2026-11-22',owner:'Unassigned',priority:'high',history:[{id:'create-1',at:'2026-11-15T12:00:00Z',before:{},after:{nextAction:'Review equipment list',dueDate:'2026-11-22',owner:'',priority:'high',followUpStatus:'open'}},{id:'edit-1',at:'2026-11-16T12:00:00Z',before:{nextAction:'Review equipment list'},after:{nextAction:'Review equipment list with agency'}}]};
const agency={id:'a-1',name:'=UNTRUSTED()',stateCode:'FL',county:'Brevard',city:'Satellite Beach',verificationSource:'Geographic prospect generator',installedFleet:{defibBrand:'User corrected model',defibUnitsCount:0},zollOpportunity:{salesStage:'Target Lead'},fieldNotes:[{id:'n-1',date:'2026-11-14',nextAction:'Call purchasing',dueDate:'2026-11-20'}],followUpTasks:[task],_reviewOriginalValues:{'monitor.model':'Prior model','monitor.quantity':'Unknown'}} as unknown as Agency;
test('report export preserves zero, corrections, source origin, latest action, and spreadsheet safety',()=>{
 const csv=buildWorkspaceCsv([agency],'2026-11-15T12:00:00Z');
 assert.doesNotMatch(csv,/Sales stage|Target Lead/i);
 assert.ok(csv.includes('"\'=UNTRUSTED()"'));
  for(const value of ['Generated prospect','End-user validation required','User corrected model','"0"','Call purchasing','Review equipment list','Review equipment list with agency','2026-11-16T12:00:00Z','monitor.model','2026-11-15T12:00:00Z']) assert.ok(csv.includes(value),value);
});
test('five mobile destinations have readable labels and the correct selected group',()=>{
 const html=renderToStaticMarkup(<MobileBottomNav activeTab="grants" setActiveTab={()=>{}} dayRouteCount={2}/>);
  assert.equal((html.match(/aria-current="page"/g)??[]).length,2);
 assert.match(html,/aria-label="Reports" aria-current="page"/);
  assert.ok(html.includes('class="pi-mobile-more__link" aria-current="page"'));
  for(const label of ['Map','Agencies','Field Work','Reports']) assert.ok(html.includes(`aria-label="${label}"`));
  assert.ok(html.includes('>Settings</span>'));
  assert.equal((html.match(/class="pi-mobile-nav__item(?: |")/g)??[]).length,5);
});
test('empty report explains the next step and disables exporting empty work',()=>{
 const client=new QueryClient();
   const html=renderToStaticMarkup(<QueryClientProvider client={client}><WorkspaceHub workspaceRole="viewer" kind="reports" agencies={[]} identityClaims={[]} directoryIdentityClaimCount={0} directoryIdentityClaimsComplete={false} navigate={()=>{}} pending={0} online={false}/></QueryClientProvider>);
 assert.ok(html.includes('Nationwide public provider evidence'));
 assert.ok(html.includes('Loading source-linked coverage'));
 assert.ok(html.includes('Historical source listing audit'));
 assert.ok(html.includes('Save an agency or log your first visit'));
 assert.match(html,/disabled=""/);assert.ok(html.includes('Offline'));
});
test('settings retains source, import, status, and recovery destinations',()=>{
   const html=renderToStaticMarkup(<QueryClientProvider client={new QueryClient()}><WorkspaceHub workspaceRole="viewer" kind="settings" agencies={[agency]} identityClaims={[]} directoryIdentityClaimCount={0} directoryIdentityClaimsComplete={false} navigate={()=>{}} pending={2} online/></QueryClientProvider>);
 for(const title of ['Backup &amp; restore','Data status &amp; sync','Public data &amp; imports','Source directory']) assert.ok(html.includes(title));
 assert.ok(html.includes('2 changes waiting'));
  assert.ok(html.includes('Running source commit'));
});

test('source revision displays the exact commit supplied by the build',()=>{
 const commit='7e48c2214e8c102d0b8aad05cb514bf44f929c80';
 const html=renderToStaticMarkup(<SourceRevision commit={commit}/>);
 assert.ok(html.includes('Running source commit'));
 assert.ok(html.includes(`<code>${commit}</code>`));
});

test('generated equipment is excluded by default and isolated in opt-in planning export',()=>{
 const unreviewed={...agency,_reviewOriginalValues:{},installedFleet:{...agency.installedFleet,defibBrand:'Synthetic model',defibUnitsCount:1234}};
 assert.ok(!buildWorkspaceCsv([unreviewed]).includes('Synthetic model'));
 assert.ok(buildWorkspaceCsv([unreviewed],undefined,true).includes('Synthetic model'));
 assert.ok(buildWorkspaceCsv([unreviewed],undefined,true).includes('not observed agency facts'));
});

test('public evidence coverage includes every state and district and reconciles to national totals', () => {
 const data = JSON.parse(readFileSync(new URL('../../public/data/public-provider-evidence-coverage.json', import.meta.url), 'utf8'));
 assert.equal(data.schemaVersion, 2);
 assert.match(data.snapshotDate, /^\d{4}-\d{2}-\d{2}$/);
 assert.equal(Object.keys(data.byState).length, 51);
 assert.equal(Object.keys(data.byCounty).length, 3144);
 assert.equal(data.geography.statesAndDistricts, 51);
 assert.equal(data.geography.countyEquivalents, 3144);
  assert.equal(data.geography.listingRowsWithCountyAssignment + data.geography.listingRowsWithoutCountyAssignment, data.directory.listingRows);
  const countyCoverage = data.byCounty as Record<string, { listings: number }>;
  assert.equal(data.geography.listingRowsWithCountyAssignment, Object.values(countyCoverage).reduce<number>((sum, county) => sum + county.listings, 0));
 assert.equal(data.directory.listingRows, data.national.listings);
 assert.equal(data.directory.operatingOrganizationDenominator, null);
 assert.equal(data.stations.departmentIdentities, 30672);
 assert.equal(data.stations.stationIdentities, 65970);
 assert.equal(data.stations.independentlyVerifiedOperatingStations, 0);
 assert.equal(data.serviceAreas.completeUniverseMeasured, false);
 assert.equal(data.sourceInventory.entries, 38);
 assert.ok(data.feeds.some((feed: { name: string; attribution: string }) => feed.name.includes('NPPES') && feed.attribution.includes('does not establish')));
 assert.ok(data.feeds.some((feed: { name: string; status: string }) => feed.name.includes('clinical') && feed.status.includes('No complete')));
 for (const [key, count] of Object.entries(data.national)) {
  assert.equal(Object.values(data.byState).reduce<number>((total, state) => total + (state as Record<string, number>)[key], 0), count);
 }
 for (const [key, count] of Object.entries(data.directory.listingsBySource)) {
  assert.ok(Number.isInteger(count) && (count as number) >= 0, key);
 }
 assert.equal(Object.values(data.directory.listingsBySource).reduce((sum: number, count: unknown) => sum + Number(count), 0), data.directory.listingRows);
 const sourceRowsByState = data.directory.listingsBySourceByState as Record<string, Record<string, number>>;
 const matchRowsByState = data.directory.evidenceMatchStatusByState as Record<string, Record<string, number>>;
 const sourceRowsByCounty = data.directory.listingsBySourceByCounty as Record<string, Record<string, number>>;
 const matchRowsByCounty = data.directory.evidenceMatchStatusByCounty as Record<string, Record<string, number>>;
 for (const [state, sourceCounts] of Object.entries(sourceRowsByState)) {
   assert.equal(Object.values(sourceCounts).reduce((sum: number, count: unknown) => sum + Number(count), 0), data.byState[state].listings);
   assert.equal(Object.values(matchRowsByState[state]).reduce((sum: number, count: unknown) => sum + Number(count), 0), data.byState[state].listings);
  }
  for (const [county, sourceCounts] of Object.entries(sourceRowsByCounty)) {
   assert.equal(Object.values(sourceCounts).reduce((sum: number, count: unknown) => sum + Number(count), 0), data.byCounty[county].listings);
   assert.equal(Object.values(matchRowsByCounty[county]).reduce((sum: number, count: unknown) => sum + Number(count), 0), data.byCounty[county].listings);
  }
 assert.ok(data.byState.IA.payerMix > 0);
 assert.ok(data.byCounty['19153'].payerMix > 0);
});

test('provider evidence gaps are scoped to the audited bundle and do not imply zero activity', () => {
 const html = renderToStaticMarkup(<ProviderEvidenceStatus evidence={{
  registryKey: 'FDID:FL:12345', registryName: 'Example Fire Department',
  operations: [{label: 'Responses', value: 0, reportingPeriod: '2025', source: {label: 'Annual report', date: '2025', url: 'https://example.gov/report'}}],
 }} />);
 assert.match(html, /No matching record in the audited bundle/);
 assert.match(html, /Operations<\/strong>: 1 source record attached/);
 assert.match(html, /No matching public record does not mean the fact is absent/);
 assert.doesNotMatch(html, /No activity|zero operations/i);
});

test('geographic evidence renders the canonical provider counts rather than a legacy listing total',()=>{
 const client=new QueryClient();
 const canonical={...emptyCoverage(),profiles:9,directorNpi:3,agencyOutcomes:2,medicare:5,medicaid:4,officialEnrollment:4};
 // State coverage is now independently supplied by the state shard. Keep a
 // deliberately different national fixture to prove it cannot replace the local counts.
 const national={...emptyCoverage(),profiles:100,medicare:80,medicaid:70};
 client.setQueryData(['national-department-clinical-coverage'],{schemaVersion:1,national,states:{FL:national}});
 client.setQueryData(['department-coverage','FL'],{FL:canonical});
 const html=renderToStaticMarkup(<QueryClientProvider client={client}><ClinicalGeographyCoverage state="FL"/></QueryClientProvider>);
 assert.match(html,/Provider intelligence/);
 assert.match(html,/Original Medicare ambulance billing<\/dt><dd>5<\/dd>/);
 assert.match(html,/Medicaid billing<\/dt><dd>4<\/dd>/);
 assert.match(html,/not a denial rate/);
 assert.match(html,/stay unassigned/);
 assert.match(html,/Medicaid years have no source county/);
 assert.match(html,/Medical director with resolved physician NPI<\/dt><dd>3<\/dd>/);
 assert.match(html,/Provider-specific structured clinical outcomes<\/dt><dd>2<\/dd>/);
 assert.match(html,/Matched CMS ambulance enrollment<\/dt><dd>4<\/dd>/);
 assert.doesNotMatch(html,/Original Medicare ambulance billing<\/dt><dd>80<\/dd>/);
});

test('county evidence renders its own counts even without the national clinical asset',()=>{
 const client=new QueryClient();
 const state={...emptyCoverage(),profiles:9,medicare:5};
 const county={...emptyCoverage(),profiles:3,medicare:2};
 client.setQueryData(['department-coverage','FL'],{FL:state,'12009':county});
 const html=renderToStaticMarkup(<QueryClientProvider client={client}><ClinicalGeographyCoverage state="FL" county="12009"/></QueryClientProvider>);
 assert.match(html,/Provider intelligence · County 12009/);
 assert.match(html,/Original Medicare ambulance billing<\/dt><dd>2<\/dd>/);
 assert.doesNotMatch(html,/Original Medicare ambulance billing<\/dt><dd>5<\/dd>/);
 assert.doesNotMatch(html,/Loading source-linked coverage/);
});

test('visitors can open fieldwork and source tools without a staff account or exports',()=>{
 const html=renderToStaticMarkup(<QueryClientProvider client={new QueryClient()}><WorkspaceHub kind="settings" agencies={[]} identityClaims={[]} directoryIdentityClaimCount={0} directoryIdentityClaimsComplete={false} navigate={()=>{}} pending={0} online/></QueryClientProvider>);
 assert.match(html,/Open field dashboard/);
 assert.match(html,/Public data &amp; imports/);
 assert.doesNotMatch(html,/Sign in|Log in|Backup &amp; restore|Staff access/);
});
