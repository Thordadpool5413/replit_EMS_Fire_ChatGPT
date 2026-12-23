import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup as render } from 'react-dom/server';
import { parseProviderSourceRows, providerSourceHeadings, legacyClinicalOutcomeHeadings } from '@workspace/api-zod/provider-sources';
import type { DepartmentMetric } from '../../data/providerProfileEvidence';
import type { CmsServiceEvidence } from '../../services/cmsAmbulanceEvidence';
import { ProviderPerformance, PediatricEvidence, qualityGroups } from './ProviderPerformance';
import { WorkspaceMeasureSummary } from './WorkspaceMeasureSummary';

const key = 'FDID:FL:12345';
const source = {label:'Agency report',url:'https://example.org/report',date:'2024-04-30'};
function observation(cohort:string,kind:'process'|'outcome'='outcome'):DepartmentMetric {
  return {label:kind==='process'?'Respiratory support':'Survival',value:0,format:'percent',source,
    clinicalObservation:{cohort,kind,reporter:'Agency',scope:'provider',measureId:'test',numerator:0,denominator:15}};
}

test('separates provider outcomes and processes from other quality and mixed populations',()=>{
  const other = {label:'Pediatric equipment',value:20,source};
  const adult = observation('Adults');
  const mixed = observation('Pediatric and adult patients');
  const child = observation('Children aged 1 to 5');
  const support = observation('Pediatric patients','process');
  const quality = [other,adult,mixed,child,support];
  assert.deepEqual(qualityGroups(quality),{outcomes:[adult,mixed],processes:[],other:[other],childOutcomes:[child],childProcesses:[support]});
  const evidence = {registryKey:key,registryName:'Example',quality};
  const html = render(<PediatricEvidence evidence={evidence}/>);
  assert.match(html,/0%.*Survival/);
  assert.match(html,/Care process · Pediatric patients/);
  assert.match(html,/Patient outcome · Children aged 1 to 5/);
  assert.match(html,/2024-04-30 · Agency report/);
  assert.doesNotMatch(html,/adult|equipment|No pediatric/i);
  const overview = render(<ProviderPerformance evidence={evidence}/>);
  assert.match(overview,/href="#quality"/);
  assert.match(overview,/href="#claims"/);
  assert.match(overview,/Patient outcome · Adults/);
  assert.match(overview,/Care process · Pediatric patients/);
});

test('distinguishes unavailable, loading and unreported evidence',()=>{
  assert.match(render(<ProviderPerformance/>),/No pediatric outcome reported separately/);
  assert.match(render(<ProviderPerformance loading/>),/Checking payer records/);
  const failed=render(<ProviderPerformance failed/>);
  assert.match(failed,/could not be loaded/);
  assert.doesNotMatch(failed,/No public payer|No pediatric|0%/);
});

test('shows transport units without mileage and newest Medicaid cents including zero by NPI',()=>{
  const edition = {npi:'0000000001',reportingYear:2024,rows:[
    {hcpcs:'A0425',services:740},{hcpcs:'A0427',services:27},{hcpcs:'A0428',services:12},
  ]} as CmsServiceEvidence;
  const html=render(<ProviderPerformance brief={{medicare:[edition],payments:[
    {npi:'0000000001',years:{2022:[14,99999],2024:[23,12345]}},
    {npi:'0000000002',years:{2023:[0,0]}},
  ],unavailable:['NPPES identity links']}}/>);
  assert.match(html,/39 transport service units/);
  assert.match(html,/23 claim lines · \$123.45 paid/);
  assert.match(html,/0 claim lines · \$0 paid/);
  assert.match(html,/NPI 0000000002/);
  assert.match(html,/Some payer records could not be loaded/);
  assert.doesNotMatch(html,/779|Infinity|NaN|vs\. 2022/);
  assert.match(html,/2022<\/strong> · 14 claim lines · \$999\.99 paid · \$71\.43 per claim line/);
  assert.doesNotMatch(html,/\$0 paid ·/);
});

test('billing links distinguish missing history and failed retrieval from zero payments',()=>{
  const html=render(<ProviderPerformance brief={{medicare:[],payments:[
    {npi:'0000000001',years:{}},{npi:'0000000002',years:undefined},
  ],unavailable:['Medicaid payments']}}/>);
  assert.match(html,/Linked NPI 0000000001<\/strong> · No annual Medicaid figures retained/);
  assert.match(html,/Linked NPI 0000000002<\/strong> · Medicaid history unavailable/);
  assert.doesNotMatch(html,/\$0|No public payer figures|HHS ·/);
});

test('workspace accepts pediatric outcomes and keeps county data out of agency results',()=>{
  const legacy=parseProviderSourceRows(legacyClinicalOutcomeHeadings.join(',')+'\n'+key+',2023-01-01,2023-12-31,Pediatric ROSC,Children,1,4','clinical',key);
  const modern=parseProviderSourceRows([providerSourceHeadings.clinical.join(','),
    key+',2023-01-01,2023-12-31,Pediatric respiratory support,50,percent,1,2,agency,,,A',
    key+',2023-01-01,2023-12-31,County pediatric measure,90,percent,9,10,county,12001,County,B'].join('\n'),'clinical',key);
  const html=render(<WorkspaceMeasureSummary kind="clinical" rows={[...legacy,...modern]}/>);
  assert.match(html,/Pediatric ROSC/);
  assert.match(html,/1 of 4 \(25%\)/);
  assert.match(html,/1 of 2 \(50%\)/);
  assert.doesNotMatch(html,/County pediatric measure|90%/);
  assert.throws(()=>parseProviderSourceRows(legacyClinicalOutcomeHeadings.join(',')+'\n'+key+',2023-01-01,2023-12-31,Pediatric ROSC,Children,1,4','clinical','FDID:FL:54321'));
});

test('workspace denial rates use adjudicated claims and amounts use cents',()=>{
  const rows=parseProviderSourceRows(providerSourceHeadings.billing.join(',')+'\n'+key+',2023-01-01,2023-12-31,Commercial,Example,100,50,5,0,80005,0','billing',key);
  const html=render(<WorkspaceMeasureSummary kind="billing" rows={rows}/>);
  assert.match(html,/Initially denied · 5 of 50 \(10%\)/);
  assert.match(html,/Finally denied · 0 of 50 \(0%\)/);
  assert.match(html,/Billed · \$800.05/);
  assert.match(html,/Paid · \$0.00/);
  assert.equal(render(<WorkspaceMeasureSummary kind="inventory" rows={rows}/>),'');
});

test('Overview keeps every linked metric across repeated periods and billing groups',()=>{
  const metric = (label:string) => ({label, value:0, source});
  const evidence = {registryKey:key,registryName:'Example',
    quality:[observation('Adults'),observation('Second group'),metric('General measure'),observation('Children 1'),observation('Children 2')],
    billing:[metric('First charge'),metric('Second charge')],
    payerMix:[metric('First payer'),metric('Second payer')],
    billingDenials:[metric('First denial'),metric('Second denial')]};
  const html=render(<ProviderPerformance evidence={evidence}/>);
  for (const label of ['Adults','Second group','General measure','Children 1','Children 2','First charge','Second charge','First payer','Second payer','First denial','Second denial'])
    assert.ok(html.includes(label),label);
});

test('Reviewed reports preserve cohorts and distinguish counts from percentages',async()=>{
  const {providerEvidenceObservations} = await import('../../data/providerProfileEvidence');
  const ids = new Set(["wpb-2025-discharge","wpb-2025-utstein","wpb-2025-intervention","wpb-2025-aed","wpb-2025-cpr","streator-2023-city-rosc","streator-2023-city-neurologic","sarasota-fy2024-cpr","tamarac-2024-rosc","dc-fy2025-utstein-1","dc-fy2025-utstein-2","brevard-rosc-2024","brevard-rosc-2023","lauderhill-2021-22-rosc","fairfax-2023-discharge","fairfax-2023-sustained-rosc","lafayette-2025-discharge"]);
  const reviewed = providerEvidenceObservations.flatMap(e=>e.quality ?? []).filter(m=>ids.has(m.clinicalObservation?.measureId ?? ''));
  assert.equal(new Set(reviewed.map(m=>m.clinicalObservation?.measureId)).size,17);
  assert.equal(reviewed.filter(m=>m.clinicalObservation?.kind==='outcome').length,14);
  assert.equal(reviewed.filter(m=>m.clinicalObservation?.kind==='process').length,3);
  for (const metric of reviewed) {
    const obs = metric.clinicalObservation!;
    assert.ok(metric.reportingPeriod && obs.cohort && obs.reporter);
    if (obs.measureId.startsWith('brevard-')) {
      assert.equal(obs.denominator,null);
      assert.equal(metric.value,obs.numerator);
      assert.notEqual(metric.format,'percent');
    }
    if (obs.measureId.startsWith('streator-')) assert.match(obs.cohort,/Streator/);
  }
});

test('Historical pediatric templates cannot supply current profile results',async()=>{
  const {ALL_50_STATES_ADDITIONAL_AGENCIES} = await import('../../data/allStatesAgenciesData');
  const {COMPREHENSIVE_NATIONWIDE_AGENCIES} = await import('../../data/nationalAgenciesData');
  // The geographic module also imports a Vite-only compressed county asset.
  // Read its nine template inputs without loading the unrelated county bundle.
  const {readFileSync} = await import('node:fs');
  const sourceText = readFileSync(new URL('../../data/nationalGeographicData.ts',import.meta.url),'utf8');
  const templates = sourceText.slice(sourceText.indexOf('const baseAgencies:'));
  assert.doesNotMatch(templates, /factEvidence\s*:/);
  const geography = [...templates.matchAll(/id: '(zoll-agency-[^']+)'[\s\S]*?nemsqaPediatricRespiratorySupportPct:\s*([\d.]+)/g)]
    .map(([,id,value])=>({id,
      qualityMetrics:{nemsqaPediatricRespiratorySupportPct:Number(value)}} as import('../../types').Agency));
  assert.equal(geography.length,9);
  const rows = [...ALL_50_STATES_ADDITIONAL_AGENCIES,...COMPREHENSIVE_NATIONWIDE_AGENCIES,...geography]
    .filter(a=>a.qualityMetrics?.nemsqaPediatricRespiratorySupportPct!=null);
  assert.equal(rows.length,62);
  for(const agency of rows) {
    assert.match(render(<PediatricEvidence agency={agency}/>),/No pediatric process measure/,agency.id);
    assert.match(render(<ProviderPerformance agency={agency}/>),/No pediatric measure reported/,agency.id);
  }
});

test('All retained Overview rows render once, including multiple periods for one measure',async()=>{
  const {providerProfileEvidence} = await import('../../data/providerProfileEvidence');
  let quality = 0, billing = 0;
  for(const provider of providerProfileEvidence) {
    const markers:string[] = [];
    const mark = (rows:DepartmentMetric[] = []) => rows.map(row=>{
      const label = 'ATLAS-row-' + markers.length + '-end';
      markers.push(label);
      return {...row,label};
    });
    const evidence = {...provider,quality:mark(provider.quality),billing:mark(provider.billing),
      payerMix:mark(provider.payerMix),billingDenials:mark(provider.billingDenials)};
    if(!markers.length) continue;
    quality += evidence.quality.length;
    billing += markers.length - evidence.quality.length;
    const html = render(<ProviderPerformance evidence={evidence}/>);
    for(const label of markers) assert.equal(html.split(label).length,2,provider.registryKey+' '+label);
  }
  assert.ok(quality>=70,'quality rows: '+quality);
  assert.ok(billing>=104,'billing rows: '+billing);
});

test('Overview shows linked service and purchasing facts with NPI-specific consecutive year changes',()=>{
  const html=render(<ProviderPerformance brief={{facts:[
    {kind:'service',label:'Reported service',value:'BLS',source:'Roster 2024'},
    {kind:'procurement',label:'Monitor authorization',value:'Pending',source:'Council 2025'},
  ],medicare:[],payments:[{npi:'0000000001',years:{2023:[8,10000],2024:[6,12000]}},
    {npi:'0000000002',years:{2023:[0,0],2024:[3,456]}}],unavailable:[]}}/>);
  assert.match(html,/BLS.*Roster 2024/);
  assert.match(html,/Monitor authorization.*Pending.*Council 2025/);
  assert.match(html,/Claim lines vs. 2023 · -25%/);
  assert.match(html,/Payments vs. 2023 · \+20%/);
  assert.equal(html.split('Payments vs.').length,2);
});

test('Medicare tier subtotals exclude mileage, intercept and another NPI',()=>{
 const npi='0000000001';
 const rows=['A0426','A0427','A0428','A0425','A0432','A0434'].map((hcpcs,i)=>({npi,hcpcs,services:i+1}));
 rows.push({npi:'0000000002',hcpcs:'A0427',services:90});
 const edition={npi,reportingYear:2024,rows} as CmsServiceEvidence;
 const html=render(<ProviderPerformance brief={{medicare:[edition],payments:[],unavailable:[]}}/>);
 assert.match(html,/ALS billing · 3 service units/);
 assert.match(html,/BLS billing · 3 service units/);
 assert.match(html,/12 transport service units/);
});

test('Overview preserves agency contact roles, identifiers and credential context',()=>{
 const html=render(<ProviderPerformance brief={{medicare:[],payments:[],unavailable:[],facts:[
  {kind:'people',label:'Headquarters phone',value:'(555) 010-2000',source:'Directory 2025'},
  {kind:'people',label:'Medical oversight candidate',value:'Review only',note:'Unconfirmed',source:'Roster'},
  {kind:'license',label:'License',value:'0013',source:'State 2024'},
  {kind:'identity',label:'Registry identifier',value:'0042',source:'Directory'},
 ]}}/>);
 assert.match(html,/href="tel:5550102000"/);
 assert.match(html,/Medical oversight candidate.*Review only.*Unconfirmed/);
 assert.match(html,/License.*0013.*State 2024/);
 assert.match(html,/Registry identifier.*0042/);
});

test('Overview separates documentary mentions and billing contacts from installed inventory and department contacts',()=>{
 const html=render(<ProviderPerformance evidence={{registryKey:key,registryName:'Department',funding:[{
  title:'Monitor proposal',status:'Requested',source,basis:'Proposal',
  equipmentSource:{recordId:'grant-17',role:'grant-recipient',field:'purpose',text:'Request for LIFEPAK 15 monitors'}
 }]}} brief={{medicare:[],payments:[],unavailable:[],billingContacts:[{
  key:'NPI:0000000001',agency:'Municipal billing office',label:'Directory',date:'2024',state:'FL',phone:'555-0100',billingOnly:true,sourceUrl:source.url
 }]}}/>);
 assert.match(html,/Equipment mentioned.*LIFEPAK 15.*Requested.*grant-recipient.*grant-17/);
 assert.match(html,/Billing organization contacts.*Municipal billing office.*NPI:0000000001/);
 assert.doesNotMatch(html,/Equipment &amp; manufacturers|Headquarters phone/);
});

test('state grant items keep amounts separate and reject duplicate, superseded and cross-provider evidence',async()=>{
 const {reviewedStateAwardEvidence}=await import('../../services/stateEmsAwards');
 const {stateGrantReview}=await import('../../services/stateGrantReview');
 const provider=reviewedStateAwardEvidence.find(r=>r.registryKey==='STATE-EMS:FL:license:2301')!;
 const item=stateGrantReview(provider).find(i=>i.purpose==='Stryker Stretchers')!;
 assert.equal(item.row.amount,81603.31);
 const entry={...item.row,localMatch:0,projectTotal:90000};
 const evidence={...provider,funding:[entry]};
 const html=render(<ProviderPerformance evidence={evidence}/>);
 assert.match(html,/State EMS grant items \(1\)/);
 assert.ok(html.includes('Reported award $81,603.31')&&html.includes('Local match $0')&&html.includes('Project total $90,000'));
 assert.match(html,/mounting system/);
 assert.deepEqual(stateGrantReview({...evidence,registryKey:'unrelated'}),[]);
 assert.deepEqual(stateGrantReview({...evidence,funding:[entry,entry]}),[]);
 assert.deepEqual(stateGrantReview({...evidence,funding:[{...entry,supersededBy:['revision']}]}),[]);
});

test('history uses weighted line payments and separates purchases from spending',()=>{
 const source={date:'2023',url:'https://example.org',label:'Council minutes'};
 const html=render(<ProviderPerformance brief={{medicare:[],payments:[
  {npi:'0000000001',years:{2020:[1,500],2022:[9,1500]}}
 ],unavailable:[]}} evidence={{registryKey:'test',registryName:'Test',
 equipment:[{category:'monitor',status:'Purchase approved',details:'LIFEPAK 15',approvedOn:'2023-01-01',quantity:2,source}],
 procurement:[{status:'Approved',evidenceId:'a',transactionId:'b',eventDate:'2023-01-01',retrievedOn:'2023-01-02',
 title:'Monitors',amountBasis:'Contract ceiling',amount:15000,details:'Authorization only',source}]}}/>);
 assert.match(html,/10 lines · \$20 paid · \$2 weighted average per line/);
 assert.doesNotMatch(html,/vs\. 2021|Purchased · 2023/);
 assert.match(html,/Approved · 2023-01-01/);
 assert.match(html,/Contract ceiling · \$15,000/);
 assert.match(html,/LIFEPAK 15 \(equipment reference\)/);
});
