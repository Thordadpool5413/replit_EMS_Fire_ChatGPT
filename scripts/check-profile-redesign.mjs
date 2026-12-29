import {memberPreview} from './isolated-member-preview.mjs';
import { trackReads, reconcileSuites } from './retained-browser-coverage.mjs';
/** Read-only responsive checks against a production build. Never submit profile forms. */
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile, readFile, readdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

process.env.PROFILE_HELPERS_ONLY = '1';
const { createCdpClient, evaluate, waitFor, reservePort, waitForJson } = await import('./check-profile-overflow.mjs');
const base = process.env.PROFILE_TEST_URL || 'http://127.0.0.1:5173/';
// Reconcile the same built public assets used by the responsive profile suite.
execFileSync('python3', ['scripts/report-project-coverage.py', '--check'], { stdio: 'inherit' });
const output = path.resolve('generated-artifacts/profile-redesign');
await mkdir(output, { recursive: true });
const directory = await mkdtemp(path.join(os.tmpdir(), 'profile-redesign-'));
const port = await reservePort();
const chrome = spawn('chromium', ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=' + port, '--user-data-dir=' + directory, 'about:blank'], { stdio: 'ignore' });
let cdp;
const results = [];
const failures = [];
const topics = ['overview', 'deal_story', 'equipment', 'decision_makers', 'purchasing', 'activity', 'evidence', 'operations', 'medicare', 'meeting'];
const daylightCanvas = 'rgb(237, 242, 246)';
try {
  await waitForJson('http://127.0.0.1:' + port + '/json/version');
  const pages = await fetch('http://127.0.0.1:' + port + '/json/list').then(r => r.json());
  cdp = createCdpClient(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  // Use bundled public fixtures only; profile UI checks must never contact cloud records.
  await cdp.send('Network.enable');
  await cdp.send('Network.setBlockedURLs', { urls: ['*replit.app*'] });
  // Fixtures are isolated to QA's temporary browser and loopback origin, never production.
  const testOrigin=new URL(base).origin;
  assert.ok(['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname),'Synthetic QA fixtures require loopback preview');
  // A clean, offline preview must not fabricate provider cards before QA injects fixtures.
  const ev = expression => evaluate(cdp, expression);
  const reads = trackReads(ev,output);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await reads.collect();
  await cdp.send('Page.navigate',{url:base});
  const agenciesButton = 'Array.from(document.querySelectorAll("button")).find(button => (button.getAttribute("aria-label") || button.innerText).trim() === "Agencies" && button.getBoundingClientRect().height > 0)';
  const openAgencyDirectory = async () => {
    await waitFor(cdp, 'Boolean(' + agenciesButton + ') && !document.querySelector(".opening-splash")', 'agency navigation', 60000);
    await ev('(' + agenciesButton + ').click()');
  };
  await openAgencyDirectory();
  await waitFor(cdp,'Boolean(document.querySelector(\'input[placeholder="Search agency, city, ZIP, NPI, or Chief..."]\'))','clean agency directory',60000);
  assert.equal(await ev('document.querySelectorAll(".agency-lead-cards-grid > div").length'),0,'No synthetic providers in clean directory');
  console.log('PASS: clean browser does not seed provider cards');
  const lineageButton = 'document.querySelector("footer button[title*=Lineage]")';
  await waitFor(cdp,'Boolean('+lineageButton+')','lineage disclosure',30000);
  await ev(lineageButton+'.click()');
  const ledgerButton = '[...document.querySelectorAll("button")].find(b=>b.textContent.includes("Federal Registry Sync Ledger"))';
  await waitFor(cdp,'Boolean('+ledgerButton+')','registry ledger',30000);
  await ev('('+ledgerButton+').click()');
  await waitFor(cdp,'document.body.innerText.includes("CMS Physician/Supplier Procedure Summary (PSPS)")','registry source name',30000);
  console.log('PASS retained lineage registry name');
  await ev('document.querySelector("[data-testid=button-acknowledge-data-lineage]").click()');
  await reads.finish();
  // The actual bundled government directory must still work with cloud domains blocked.
  await waitFor(cdp,'Boolean(document.querySelector("[data-testid=public-provider-search] select option[value=FL]"))','public registry index',60000);
  await ev('(()=>{const s=document.querySelector("[aria-label=\\"Public provider state\\"]");const set=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set;set.call(s,"FL");s.dispatchEvent(new Event("change",{bubbles:true}))})()');
  const floridaSearch = 'document.querySelector(\'input[placeholder="Search agency, city, ZIP, NPI, or Chief..."]\')';
  await waitFor(cdp, 'Boolean(' + floridaSearch + ')', 'public provider name search');
  await ev('(()=>{const input=' + floridaSearch + ';const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set;set.call(input,"Cocoa Fire Department");input.dispatchEvent(new Event("input",{bubbles:true}))})()');
  const cocoaCard = '[...document.querySelectorAll("[data-testid=public-provider-result]")].find(card => card.querySelector("h3")?.textContent.trim() === "Cocoa Fire Department")';
  await waitFor(cdp, 'Boolean(' + cocoaCard + ')', 'Cocoa Fire Department in the Florida directory without cloud access', 60000);
  await ev('(' + cocoaCard + ').querySelector(".dd-source-toggle").click()');
  await waitFor(cdp,'Boolean(document.querySelector("[data-testid=public-provider-profile]"))','source provider profile',60000);
  const sourceDetails = await ev('document.querySelector("[data-testid=public-provider-profile]").innerText');
  assert.match(sourceDetails, /USFA Fire Department Registry/, 'Registry authority is visible');
  assert.match(sourceDetails, /FDID\s+19052/, 'Cocoa’s source identifier is visible');
  assert.match(sourceDetails, /1740 Dixon Blvd/i, 'The recorded street address is visible');
  assert.equal(await ev('document.querySelectorAll(".agency-lead-cards-grid > div").length'),0,'Browsing source listings never creates saved accounts');
  console.log('PASS: public provider directory and source profile work with legacy cloud requests blocked');
  // Exercise the same county cards, pins, and canonical profile that reps open.
  await reads.collect();
  await cdp.send('Page.navigate',{url:new URL('?state=FL&county=Brevard%20County',base).href});
  await waitFor(cdp,'Boolean(document.querySelector(".dd-cards .db-lead strong"))','county department facts',60000);
  assert.ok(await ev('document.querySelector(".cm-field").getBoundingClientRect().top < document.querySelector(".dd-cards").getBoundingClientRect().top'),'County geography appears before the cards');
  assert.ok(!(await ev('document.body.innerText.includes("No saved agency profiles are in this directory yet.")')));
  await waitFor(cdp,'Boolean(document.querySelector(".cm-field .county-single-map-svg path[d]") || document.querySelector(".cm-field .gm-style"))','county boundary map render',60000);
  await ev('Array.from(document.querySelectorAll(".cm-layers button")).find(b=>b.textContent.startsWith("Stations")).click()');
  await waitFor(cdp,'document.querySelector(".cm-inspect select")?.options.length > 1','reported station pins',60000);
  // Reconstruct the county cohort without calling the production filter or using its rollup.
  {
    const assets=path.resolve('artifacts/ems-territory-intelligence/dist/public/data/providers');
    const loadEdition=async name=>JSON.parse(await readFile(path.join(assets,name+'.json'),'utf8'));
    const rows=await loadEdition('FL');
    const services=(await loadEdition('service-classification-FL')).byRoute;
    const expected=rows.filter(r=>r.county==='12009'||r.otherPlaces?.some(p=>p.county==='12009'))
      .map(r=>r.ref.source+'/'+r.ref.id)
      .filter(key=>services[key].observations.some(o=>o.clinical?.includes('ALS')&&o.transport?.includes('Transport')))
      .map(key=>'FL/'+key).sort();
    assert.ok(expected.length,'Brevard needs retained ALS transport observations');
    const root='.territory-explorer-screen [data-testid=geographic-service-segmentation]';
    const target=root+' details button[aria-label^="ALS transport ·"]';
    const result=root+' [aria-label="ALS transport directory"]';
    const get=selector=>'document.querySelector('+JSON.stringify(selector)+')';
    await waitFor(cdp,'Boolean('+get(target)+')','county service segmentation',60000);
    await ev('(()=>{const panel='+get(target)+'.closest("details");if(!panel.open)panel.querySelector("summary").click()})()');
    await waitFor(cdp, get(target)+'.getClientRects().length > 0', 'visible service pairing control');
    assert.equal(await ev(get(target)+'.textContent.trim()'),expected.length.toLocaleString('en-US'));
    await ev(get(target)+'.click()');
    await waitFor(cdp,'Boolean('+get(result+' li[data-service-route]')+')','county ALS transport results',60000);
    for(let i=20;i<expected.length;i+=20)await ev(get(result+' button:last-child')+'.click()');
    // Only direct directory rows are providers. Nested lists describe the evidence for that provider.
    const delivered=await ev('Array.from('+get(result)+'.querySelectorAll(":scope > ul > li"),el=>({key:el.dataset.serviceRoute,href:el.querySelector(":scope > a")?.href,text:el.querySelector("[data-testid=reported-service-pairs]")?.innerText??""}))');
    assert.deepEqual(delivered.map(r=>r.key).sort(),expected);
    for(const r of delivered){
      assert.ok(r.text.includes('ALS · Transport'),r.key+' missing linked designation');
      assert.ok(r.href, r.key+' missing provider link');
      assert.equal(new URL(r.href).searchParams.get('profile'), r.key, 'Directory link must open its own profile');
    }
    const directory='.territory-explorer-screen ';
    const clinical=get(directory+'select[aria-label="Directory clinical service"]');
    const mode=get(directory+'select[aria-label="Directory transport capability"]');
    const count=get(directory+'[data-testid=public-provider-count] strong');
    const pins=get(directory+'.cm-layers button:first-child b');
    const expectedPins=rows.filter(r=>r.point && r.county==='12009' &&
      expected.includes('FL/'+r.ref.source+'/'+r.ref.id)).length;
    await waitFor(cdp,clinical+'?.value==="ALS" && '+mode+'?.value==="Transport" && '+
      count+'?.textContent==="'+expected.length+'" && '+pins+'?.textContent==="'+expectedPins+'"',
      'county selection reaches service filters, department count and primary map pins',30000);
    const tab=label=>'Array.from(document.querySelectorAll("'+directory+'.dd-tabs button")).find(b=>b.textContent.trim()==='+JSON.stringify(label)+')';
    await ev(tab('EMS')+'.click()');
    await waitFor(cdp,tab('EMS')+'.getAttribute("aria-pressed")==="true" && '+count+'?.textContent==="'+expected.length+'"',
      'EMS includes every Fire provider reporting ALS transport',15000);
    const routes=[];
    const cardLinks='Array.from(document.querySelectorAll(".territory-explorer-screen .dd-cards .db-identity"),a=>new URL(a.href).searchParams.get("profile"))';
    while(routes.length<expected.length){
      await waitFor(cdp,cardLinks+'.some(key=>!'+JSON.stringify(routes)+'.includes(key))','matched department profile links',30000);
      const page=await ev(cardLinks);
      routes.push(...page);
      if(routes.length<expected.length)await ev(get(directory+'.dd-pages button:last-child')+'.click()');
    }
    assert.deepEqual(routes.sort(),expected,'EMS tab must link to the exact source-matched departments');
    await ev(tab('Stations')+'.click()');
    await waitFor(cdp,'document.querySelector(".department-directory [aria-labelledby=county-stations-heading]")?.textContent.includes("Filtered by parent department") && '+clinical+'?.value==="ALS" && '+mode+'?.value==="Transport"',
      'stations preserve parent service selection',15000);
    await ev(tab('All departments')+'.click()');
    await ev(get(target)+'.click()');
    await waitFor(cdp,'Boolean('+get(result+' button')+')','reopen geographic results');
    await ev(get(result+' button')+'.click()');
    await waitFor(cdp,'!'+get(result),'close county service results');
    await ev('(()=>{const panel='+get(target)+'.closest("details");if(!panel.open)panel.querySelector("summary").click()})()');
    await waitFor(cdp, get(target)+'.getClientRects().length > 0', 'visible service pairing control');
    // A follow-up count must filter the same directory and map without manufacturing a designation.
    const evidence=(await loadEdition('service-classification-FL')).reviewByRoute;
    const pending=rows.filter(row=>{
      if(row.county!=='12009'&&!row.otherPlaces?.some(p=>p.county==='12009'))return false;
      const id=row.ref.source+'/'+row.ref.id,t=evidence[id];
      return !services[id].observations.length && !!(t.billing.length || t.registry.length || t.roster.length ||
        t.rescue || t.neris.some(n=>Object.keys(n.staff).length));
    });
    assert.ok(pending.length>0,'Brevard needs a retained service review fixture');
    const wanted=pending.map(row=>'FL/'+row.ref.source+'/'+row.ref.id).sort();
    const panel=root+' [data-testid=service-review-geography]';
    const select=get(directory+'select[aria-label="Directory follow-up evidence"]');
    const button=get(panel+' [data-testid=service-follow-up] button');
    await ev('(()=>{const p='+get(panel)+';if(!p.open)p.querySelector("summary").click()})()');
    await waitFor(cdp,button+'?.getClientRects().length>0','visible service review total',15000);
    assert.equal(await ev(button+'.textContent.trim()'),wanted.length.toLocaleString('en-US'));
    await ev(button+'.click()');
    const pointCount=pending.filter(row=>row.point&&row.county==='12009').length;
    await waitFor(cdp,select+'?.value==="pending" && '+clinical+'?.value==="all" && '+mode+'?.value==="all" && '+
      count+'?.textContent==="'+wanted.length+'" && '+pins+'?.textContent==="'+pointCount+'"',
      'EMS review count reaches county filters and primary map points',30000);
    const serviceLinks='Array.from(document.querySelectorAll(".territory-explorer-screen .dd-cards [data-testid=service-lead-link]"),a=>a.href)';
    const actual=[];
    while(actual.length<wanted.length){
      await waitFor(cdp,serviceLinks+'.some(href=>!'+JSON.stringify(actual)+'.includes(href))','exact service review card links',30000);
      const urls=await ev(serviceLinks);
      actual.push(...urls);
      if(actual.length<wanted.length)await ev(get(directory+'.dd-pages button:last-child')+'.click()');
    }
    assert.ok(actual.every(href=>new URL(href).hash==='#sources'));
    assert.deepEqual(actual.map(href=>new URL(href).searchParams.get('profile')).sort(),wanted);
    await ev(button+'.click()');
    await waitFor(cdp,select+'?.value===""','clear service follow-up filter',15000);
    console.log('PASS: service review matches canonical county cards, source links and available map points');
  }
  const cocoa = new URL('?profile=FL/state-ems/518',base);
  await reads.collect();
  await cdp.send('Page.navigate',{url:cocoa.href});
  await waitFor(cdp,'document.querySelector(".db-overview")?.textContent.includes("5,920")','City of Cocoa operational record',60000);
  assert.equal(await ev('document.querySelector(".pr-hero h1").textContent'),'Cocoa Fire Department');
  await waitFor(cdp,'document.querySelector(".db-overview .db-chart")?.textContent.includes("Career") && document.querySelector(".db-overview .db-facts")?.textContent.includes("48")','decoded Cocoa registry staffing',30000);
  assert.equal(await ev('new URL(location.href).searchParams.get("profile")'),'FL/registry/usfa:FL:19052');
  await ev('location.hash="people"');
  await waitFor(cdp,'document.querySelector(".pr-detail")?.textContent.includes("Jonathan Lamm")','Cocoa named chief',60000);
  await ev('location.hash="operations"');
  await waitFor(cdp,'document.querySelector(".pr-detail")?.textContent.includes("3,966")','Cocoa medical incidents',60000);
  console.log('PASS: county map, combined department identity, operations and contacts');
  // The tab itself must expose the evidence, including rows beyond the old preview limit.
  await ev('location.hash="overview"');
  await waitFor(cdp, 'document.querySelector(".db-topic-card[data-topic=operations]")?.innerText.includes("5,920")', 'visible operational overview', 60000);
  assert.equal(await ev('document.querySelectorAll(".db-topic-panel details").length'), 0, 'Department facts are visible without expanding topics');

  const brevard = new URL('?profile=FL/registry/usfa:FL:19182#stations', base);
  await reads.collect();
  await cdp.send('Page.navigate', { url: brevard.href });
  const stations = 'document.querySelector(".pr-detail [data-testid=neris-station-catalog]")';
  await waitFor(cdp, stations + '?.querySelectorAll(".pr-source-grid > li").length > 8', 'all retained Brevard NERIS station rows', 60000);
  assert.equal(await ev(stations + '.tagName'), 'SECTION', 'Federal roster is directly visible on the Stations tab');
  const stationReceipt=await ev(`(async()=>{
   const panel=${stations};
   const detail=panel.querySelector('details[data-station-source-record]');
   detail.querySelector('summary').click();
   const id=detail.dataset.stationSourceRecord;
   const fields=Object.fromEntries([...detail.querySelectorAll('dt')].map(t=>[t.innerText,t.nextElementSibling.innerText]));
   const catalog=await fetch('/registry/neris-stations/FL.json').then(r=>r.json());
   const parent=catalog.find(d=>d.stations.some(s=>s.id===id));
   const row=parent.stations.find(s=>s.id===id);
   return {fields,row,parentState:parent.state,open:detail.open};
  })()`);
  assert.equal(stationReceipt.open,true);
  assert.equal(stationReceipt.fields['Native station ID'],stationReceipt.row.id);
  assert.equal(stationReceipt.fields['Native parent ID'],stationReceipt.row.parentId);
  assert.equal(stationReceipt.fields['Parent department state'],stationReceipt.parentState);
  assert.equal(stationReceipt.fields['Reported station state'],stationReceipt.row.address[3]);
  assert.equal(stationReceipt.fields['Source object ID'],String(stationReceipt.row.oid));
  assert.equal(stationReceipt.fields['Source latitude'],stationReceipt.row.coordinates?String(stationReceipt.row.coordinates[0]):'Not reported');
  assert.equal(stationReceipt.fields['Source longitude'],stationReceipt.row.coordinates?String(stationReceipt.row.coordinates[1]):'Not reported');
  await ev('location.hash="overview"');
  await waitFor(cdp, 'document.querySelector(".db-overview .db-lead")?.innerText.includes("Stryker LIFEPAK 15")', 'recorded equipment leads older proposals', 60000);

  const plainfield = new URL('?profile=MI/registry/usfa:MI:04117#equipment', base);
  await reads.collect();
  await cdp.send('Page.navigate', { url: plainfield.href });
  await waitFor(cdp, 'document.querySelector(".pr-equipment-column .pr-equipment-evidence")?.innerText.length > 30', 'Plainfield in-profile equipment facts', 60000);
  await waitFor(cdp, 'document.querySelector(".pr-equipment-column .provider-events li")?.innerText.length > 15', 'visible equipment timeline', 60000);
  assert.equal(await ev('document.querySelectorAll(".pr-equipment details.pr-evidence-excerpt").length'), 0, 'Supporting passages stay visible');
  console.log('PASS: department facts, complete station roster and equipment history appear inline');
  // Use a real provider route from this exact built source edition, not a mock physician.
  const providerAssets=path.resolve('artifacts/ems-territory-intelligence/dist/public/data/providers');
  const linkageFiles=(await readdir(providerAssets)).filter(file=>/^clinical-linkage-[A-Z]{2}\.json$/.test(file)).sort();
  assert.equal(linkageFiles.length,51,'Every state/DC has a provider evidence index');
  let clinicalCase;
  for(const file of linkageFiles){
    const state=file.match(/-([A-Z]{2})\.json$/)[1];
    const links=JSON.parse(await readFile(path.join(providerAssets,file),'utf8'));
    const match=Object.entries(links).find(([,entry])=>entry.flags.physicianAnnual&&entry.flags.physicianQuality&&entry.roles.some(role=>role.npi));
    if(match){clinicalCase={state,route:match[0],entry:match[1]};break;}
  }
  assert.ok(clinicalCase,'Expected an actual retained director with clinician CMS evidence');
  const clinicalUrl=new URL(base);
  clinicalUrl.searchParams.set('profile',clinicalCase.state+'/'+clinicalCase.route);
  clinicalUrl.hash='quality';
  await reads.collect();
  await cdp.send('Page.navigate',{url:clinicalUrl.href});
  const relationship='document.querySelector(\'[aria-label="Medical director clinical and billing evidence"]\')';
  await waitFor(cdp,relationship+'?.innerText.includes("Annual physician utilization")','actual provider physician annual evidence on Quality',60000);
  await waitFor(cdp,relationship+'?.innerText.includes("Physician Medicare")','actual provider physician CMS evidence',60000);
  const clinicalText=await ev(relationship+'.innerText');
  assert.ok(clinicalCase.entry.roles.some(role=>role.npi&&clinicalText.includes(role.npi)),'Exact source-linked physician NPI is visible');
  assert.match(clinicalText,/not the EMS agency/i);
  const networkNpi=clinicalCase.entry.roles.find(role=>role.npi&&clinicalCase.entry.physicianCms[role.npi])?.npi;
  assert.ok(networkNpi);
  const nationalClinical=JSON.parse(await readFile(path.join(providerAssets,'clinical-coverage-national.json'),'utf8'));
  const network=nationalClinical.clinicalProfiles.filter(p=>p.roles.some(r=>r.person.npi===networkNpi));
  assert.ok(network.some(p=>p.ref.state===clinicalCase.state&&p.ref.source+'/'+p.ref.id===clinicalCase.route));
  const networkDetails='[data-testid="physician-provider-network"]';
  await waitFor(cdp,'Boolean(document.querySelector('+JSON.stringify(networkDetails)+'))','reciprocal provider relationship disclosure',60000);
  await ev('document.querySelector('+JSON.stringify(networkDetails)+').open=true');
  await waitFor(cdp,'document.querySelector('+JSON.stringify(networkDetails)+')?.innerText.includes('+JSON.stringify('Physician NPI '+networkNpi+' · '+network.length+' documented provider')+')','actual reciprocal medical director provider links',60000);
  console.log('PASS: exact retained physician network visible on public provider profile');
  await ev('location.hash="claims"');
  await waitFor(cdp,relationship+'?.innerText.includes("Annual physician utilization")','actual provider physician billing evidence on Claims',60000);
  console.log('PASS: exact retained medical director and physician CMS evidence visible on Quality and Claims');

  const ouray = new URL('?profile=CO/registry/nppes:1457336489#equipment', base);
  await reads.collect();
  await cdp.send('Page.navigate', { url: ouray.href });
  await waitFor(cdp, 'document.querySelector(".pr-hero h1")?.innerText === "Ouray County Emergency Medical Services"', 'reviewed municipal operating name', 60000);
  await waitFor(cdp, 'document.querySelector(".pr-equipment-column")?.innerText.includes("LIFEPAK 35")', 'Ouray equipment from county records', 60000);

  const jackson = new URL('?profile=MN/registry/nppes:1750133013#grants', base);
  await reads.collect();
  await cdp.send('Page.navigate', { url: jackson.href });
  await waitFor(cdp, 'document.querySelector(".pr-detail")?.innerText.includes("$98,887.01")', 'Jackson award on shared EMS profile', 60000);
  assert.equal(await ev('new URL(location.href).searchParams.get("profile")'), 'MN/registry/nppes:1811915648');

  const falls = new URL('?profile=MN/registry/nppes:1386704674#grants', base);
  await reads.collect();
  await cdp.send('Page.navigate', { url: falls.href });
  await waitFor(cdp, 'document.querySelector(".pr-detail")?.innerText.includes("$235,512.6")', 'International Falls award on combined department profile', 60000);
  assert.equal(await ev('new URL(location.href).searchParams.get("profile")'), 'MN/registry/usfa:MN:36302');
  console.log('PASS: reviewed municipal data is visible on canonical EMS and combined profiles');
  const cayuga = new URL('?profile=TX/neris/FD48001286#stations', base);
  await reads.collect();
  await cdp.send('Page.navigate', { url: cayuga.href });
  await waitFor(cdp, 'new URL(location.href).searchParams.get("profile") === "TX/registry/usfa:TX:AA302"', 'Bethel Cayuga has one profile across source IDs', 60000);



  const publicTopics = [
    ['CT/registry/nppes:1396718581', 'sources', ['Town of Westport EMS', 'CMS NPPES registered DBA', '1396718581']],
    ['HI/registry/nppes:1205417243', 'sources', ['Honolulu EMS', 'CMS NPPES registered DBA', '1205417243']],
    ['DE/registry/usfa:DE:20011', 'claims', ['1376522359', 'Exact fire organization name and practice address']],
    ['DC/registry/usfa:DC:11001', 'claims', ['1992805022', 'Agency source for billing match', 'Published ambulance transport service units']],
    ['MS/registry/usfa:MS:17012', 'claims', ['1245218742', 'Agency source for billing match']],
    ['VT/registry/usfa:VT:04114', 'claims', ['1306870381', 'Agency source for billing match']],
    ['NC/registry/nppes:1568419273', 'sources', ['Alexander County E.M.S.', 'North Carolina OSFM directory FDID', '00251', 'Alexander County']],
    ['NC/registry/nppes:1922098029', 'sources', ['Wake Co. E.M.S.', 'North Carolina OSFM directory FDID', '09260', 'Wake County']],
    ['NC/registry/nppes:1437159613', 'equipment', ['Durham County EMS', 'LIFEPAK 35', 'LIFEPAK CR2', '$2,779,569.38', 'Boundtree Medical', '$75,000']],
    ['NC/registry/nppes:1437159613', 'sources', ['Durham County EMS', 'FDID 03252', '1437159613']],
    ['OK/registry/usfa:OK:72002', 'equipment', ['LIFEPAK 35', 'LUCAS', '$642,760.12', '$48,410.67']],
    ['TN/registry/usfa:TN:71333', 'equipment', ['ZOLL X Series', 'ZOLL Medical Corporation', '$45,728.94']],
    ['CA/registry/usfa:CA:07090', 'equipment', ['LIFEPAK maintenance agreement', 'Stryker Sales, LLC', '$100,900']],
    ['MI/registry/usfa:MI:08101', 'equipment', ['LUCAS', 'Stryker Medical', '$95,793.67']],
    ['TX/registry/usfa:TX:GB803', 'equipment', ['ZOLL X Series', 'Zoll Medical Corporation', '$370,052.72']],
    ['MI/registry/usfa:MI:08205', 'equipment', ['LIFEPAK 35', 'Stryker Sales, LLC', '$643,660']],
    ['OH/registry/usfa:OH:18084', 'equipment', ['LIFEPAK 35', 'Stryker Corporation', '$349,793.4']],
    ['FL/state-ems/3606', 'people', ['Benjamin N. Abo', 'OS13845', 'Provider license 3606']],
    ['FL/state-ems/5003', 'people', ['Jeniel Parmar', 'ME130878', 'Provider license 5003']],
    ['FL/state-ems/6407', 'people', ['Jessica Beth Daly', 'ME123153', 'Provider license 6407']],
    ['DC/registry/usfa:DC:11001', 'quality', ['8.73%', '36.5%', 'Layperson CPR']],
    ['FL/state-ems/304', 'people', ['Medical direction', 'Huan Minh-Ngo Vu', 'ME82406']],
    ['FL/state-ems/4803', 'people', ['Christian Chastain Zuver', 'ME97144']],
    ['FL/state-ems/501', 'people', ['Medical direction', 'John Ramey McPherson', 'ME58708']],
    ['TX/regional-ems/TX-DSHS:license:227007', 'people', ['Mark Edward Escott', 'Austin and Travis County EMS system']],
    ['TX/regional-ems/TX-DSHS:license:227007', 'quality', ['28.6%', '29.2%', 'Naloxone administered before EMS arrival']],
    ['FL/registry/usfa:FL:06272', 'quality', ['10.4%', '5 of 52', 'Calendar 2025']],
    ['IL/registry/usfa:IL:LB331', 'quality', ['61.9%', '13 of 21']],
    ['VA/registry/usfa:VA:84000', 'equipment', ['LIFEPAK 15', '2015']],
    ['VA/registry/usfa:VA:05900', 'claims', ['96.5%', '3.5%', 'FY2022']],
    ['TX/regional-ems/TX-DSHS:license:1001118', 'operations', ['2,990', 'Units in service', 'Reserve units']],
    ['TX/regional-ems/TX-DSHS:license:1001118', 'overview', ['Hays County', 'Documented service area']],
  ];
  for (const width of [390, 1440]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
    for (const [identity, section, terms] of publicTopics) {
      const url = new URL(base);
      url.searchParams.set('profile', identity);
      url.hash = section;
      await reads.collect();
      await cdp.send('Page.navigate', { url: url.href });
      await waitFor(cdp, JSON.stringify(terms) + '.every(term => document.body?.innerText.includes(term))',
        identity + ' ' + section + ' at ' + width, 60000);
      assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth + 1'), 'Public profile overflow: ' + identity);
    }
  }
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  console.log(`PASS: ${publicTopics.length * 2} sourced public equipment, claims, outcome, people and service-area views`);

  const districtProfiles = [
    ['OH/state-ems/83-101', 'OH/registry/usfa:OH:83101', 'stations', ['735 Gardner Road', '925 South Main Street']],
    ['OH/state-ems/24-E004', 'OH/registry/nppes:1417729773', 'people', ['Rodney List', '740-335-6137']],
    ['OH/state-ems/59-E006', 'OH/state-ems/59-E006', 'stations', ['140 South Main Street', '7478 County Road 242']],
    ['TX/regional-ems/TX-DSHS:license:1001135', 'TX/regional-ems/TX-DSHS:license:1001135', 'overview', ['101 Uhland Road', 'Hays County', 'Documented service area']],
  ];
  for (const [input, canonical, section, terms] of districtProfiles) {
    const url = new URL(base);
    url.searchParams.set('profile', input);
    url.hash = section;
    await reads.collect();
    await cdp.send('Page.navigate', { url: url.href });
    await waitFor(cdp, `new URL(location.href).searchParams.get('profile') === ${JSON.stringify(canonical)}
      && ${JSON.stringify(terms)}.every(term => document.body?.innerText.includes(term))`,
      input + ' resolves to the sourced ' + section + ' view', 60000);
  }
  console.log('PASS: four reviewed district routes render canonical agency, location and contact records');

  const billingProfile = new URL('?profile=CA/registry/usfa:CA:17055#claims', base);
  await reads.collect();
  await cdp.send('Page.navigate', { url: billingProfile.href });
  await waitFor(cdp, `document.querySelector('[data-testid="cms-federal-ambulance-evidence"]')?.textContent.includes('NPI 1730249640')
    && document.querySelector('[data-testid="cms-federal-ambulance-evidence"]')?.textContent.includes('published ambulance HCPCS / place-of-service rows')`,
    'exact billing crosswalk supplies the provider Claims tab', 60000);
  assert.ok(await ev(`document.body.innerText.includes('Exact organization name, city, and ZIP')`));
  assert.ok(!(await ev(`document.body.innerText.includes('No organization NPI linked')`)));

  const stationArea = new URL(base);
  stationArea.search = new URLSearchParams({ state: 'CT', county: 'Western Connecticut Planning Region' });
  await reads.collect();
  await cdp.send('Page.navigate', { url: stationArea.href });
  const stationToggle = `Array.from(document.querySelectorAll('.cm-layers button')).find(button => button.textContent.startsWith('Stations'))`;
  await waitFor(cdp, 'Boolean(' + stationToggle + ')', 'Connecticut county station layer', 60000);
  await ev('(' + stationToggle + ').click()');
  await waitFor(cdp, `Boolean(document.querySelector('.cm-inspect option[value="FD36047462S005"]'))`,
    'Connecticut station reported under a New York parent', 60000);
  await ev(`(() => {
    const select = document.querySelector('.cm-inspect select');
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, 'FD36047462S005');
    select.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await waitFor(cdp, `document.querySelector('.cm-detail')?.textContent.includes('Parent department registered in NY')`,
    'county pin describes the parent registration state', 60000);
  const stationLink = await ev(`document.querySelector('.cm-detail a').href`);
  assert.equal(new URL(stationLink).searchParams.get('profile'), 'NY/neris/FD36047462');
  await reads.collect();
  await cdp.send('Page.navigate', { url: stationLink });
  await waitFor(cdp, `document.querySelector('.pr-hero h1')?.textContent.includes('Metro-North Railroad Fire Brigade')`,
    'station opens the owning department profile', 60000);
  console.log('PASS: exact billing data renders and cross-state county stations open their registered parent');

  await ev('sessionStorage.clear()');
  const fixtures=JSON.parse(await readFile(new URL('./fixtures/profile-test-accounts.json',import.meta.url),'utf8'));
  const entries=fixtures.map(record=>[record.id,{record}]);
  // Replace only the isolated QA directory, with an exact retained registry identity.
  const review = JSON.parse(await readFile(new URL('../artifacts/ems-territory-intelligence/src/data/multiStateAddressReview.json',import.meta.url),'utf8')).candidates.find(c=>c.sourceKey==='FDID:MN:09105');
  assert.ok(review?.endUserValidationRequired);
  const {street,city,zip}=review.registryAddress;
  const fixture = fixtures.find(a=>a.fdid==='QA123');
  const account = {...fixture,id:'registry-FDID-MN-09105',name:review.registryName,fdid:'09105',state:'Minnesota',stateCode:'MN',county:'Carlton County',countyFips:review.registryCounty,city,zipCode:zip,address:street,
    registryIdentity:{...fixture.registryIdentity,identifier:'09105',name:review.registryName,stateCode:'MN',city,countyName:'Carlton County',countyFips:review.registryCounty,address:street,postalCode:zip,sourceDate:review.registrySourceDate,retrievedAt:review.registrySourceDate}};
  const isolated=JSON.stringify([[account.id,{record:account}]]);
  const seedKey='zoll_pulseiq_custom_agencies_v8';
  const seed=memberPreview(testOrigin,entries,JSON.parse(isolated));
  await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:seed});
  await cdp.send('Page.navigate',{url:new URL('?reviewCase=MN',base).href});
  await openAgencyDirectory();
  await waitFor(cdp,'Boolean(document.querySelector(".agency-lead-cards-grid > div"))','isolated Minnesota account card',60000);
  await ev('document.querySelector(".agency-lead-cards-grid > div").click()');
  await waitFor(cdp,'Boolean(document.querySelector(".profile-redesign .acp-header"))','review profile',30000);
  await reads.finish();
  await waitFor(cdp,'document.querySelector("[data-testid=provider-address-review-candidate]")?.textContent.includes('+JSON.stringify(review.matchedAddress)+')','retained address with review warning',30000);
  console.log('PASS multi-state address candidate in isolated account');
  await reads.collect();
  // Dedicated exact-identity account. Only the device draft may change.
  async function openTps(){
    await ev('(()=>{const s=document.querySelector(".acp-nav-select");s.value="deal_story";s.dispatchEvent(new Event("change",{bubbles:true}))})()');
    await waitFor(cdp,'document.querySelector("[data-testid=tps-working-plan] select")?.options.length===5','four TPS product choices on the matched account',60000);
  }
  await openTps();
  assert.equal(await ev('Boolean(window.__atlasAttemptedWrite || sessionStorage.getItem("atlas-preview-write"))'),false,'Read-only account fixture');
  const savedAccountBefore=await ev('localStorage.getItem('+JSON.stringify(seedKey)+')');
  for(const family of ['aed','cpr','ventilator','monitor']){
    await ev('(()=>{const s=document.querySelector("[data-testid=tps-working-plan] select");s.value='+JSON.stringify(family)+';s.dispatchEvent(new Event("change",{bubbles:true}))})()');
    await waitFor(cdp,'document.querySelector("[data-testid=tps-working-plan] select")?.value==='+JSON.stringify(family)+' && !!document.querySelector("[data-testid=tps-working-plan] button")','TPS family '+family,10000);
  }
  const pressTps=async label=>ev('Array.from(document.querySelectorAll("[data-testid=tps-working-plan] button")).find(b=>b.textContent==='+JSON.stringify(label)+').click()');
  await pressTps('Add roles to verify');
  await pressTps('Add roles to verify');
  await pressTps('Use proposed action');
  const fields='Array.from(document.querySelectorAll(".deal-plan-grid textarea,.deal-commitment input")).map(el=>el.value)';
  await waitFor(cdp,'('+fields+')[4]?.includes("Proposed")','proposed action in local draft',10000);
  const draftValues=await ev(fields);
  assert.equal(draftValues[2].split('Roles to verify').length,2);
  assert.equal(draftValues[3],'','Customer answers stay blank');
  assert.equal(await ev('localStorage.getItem('+JSON.stringify(seedKey)+')'),savedAccountBefore,'Planning does not save a task');
  // Return through the app. Full navigation deliberately destroys member memory.
  await ev('document.querySelector("[data-testid=profile-back-button]").click()');
  await waitFor(cdp,'!document.querySelector(".profile-redesign .acp-header") && Boolean(document.querySelector(".agency-lead-cards-grid > div"))','return to directory',30000);
  await ev('document.querySelector(".agency-lead-cards-grid > div").click()');
  await waitFor(cdp,'Boolean(document.querySelector(".profile-redesign .acp-header"))','reopened profile',30000);
  await openTps();
  assert.deepEqual(await ev(fields),draftValues,'TPS draft persists after navigating back to account');
  // A fresh document must not recover an unsaved member draft.
  await cdp.send('Page.navigate',{url:new URL('?reviewCase=MN',base).href});
  await openAgencyDirectory();
  await waitFor(cdp,'Boolean(document.querySelector(".agency-lead-cards-grid > div"))','reopened Minnesota account',60000);
  await ev('document.querySelector(".agency-lead-cards-grid > div").click()');
  await waitFor(cdp,'Boolean(document.querySelector(".profile-redesign .acp-header"))','reopened profile',30000);
  await openTps();
  const freshValues=await ev(fields);
  assert.equal(freshValues.length,draftValues.length);
  assert.ok(!freshValues[2].includes('Roles to verify')&&!freshValues[4].includes('Proposed'),'Private draft must end with the document');
  console.log('PASS four-family TPS preparation, duplicate guard and local draft recovery');
  const cases = [
    ...[1366, 1024, 390, 320].map(width => ({ width, agency: '', topics })),
    { width: 1366, agency: 'QA Fire Department', topics },
    { width: 390, agency: 'QA Fire Department', topics },
  ];
  for (const scenario of cases) {
    const { width } = scenario;
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height: width < 768 ? 844 : 768, deviceScaleFactor: 1, mobile: false });
    await reads.collect();
    await cdp.send('Page.navigate', { url: base });
    await openAgencyDirectory();
    await waitFor(cdp, 'Boolean(document.querySelector(".agency-lead-cards-grid > div"))', 'agency directory', 60000);
    if (scenario.agency) {
      await ev('(()=>{const input=document.querySelector(\'input[placeholder="Search agency, city, ZIP, NPI, or Chief..."]\');const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set;setter.call(input,' + JSON.stringify(scenario.agency) + ');input.dispatchEvent(new Event("input",{bubbles:true}))})()');
      await waitFor(cdp, '[...document.querySelectorAll(".agency-lead-cards-grid > div")].some(e=>e.textContent.includes(' + JSON.stringify(scenario.agency) + '))', 'fire profile fixture', 60000);
      await ev('[...document.querySelectorAll(".agency-lead-cards-grid > div")].find(e=>e.textContent.includes(' + JSON.stringify(scenario.agency) + ')).click()');
    } else {
      await ev('document.querySelector(".agency-lead-cards-grid > div").click()');
    }
    await waitFor(cdp, 'Boolean(document.querySelector(".profile-redesign .acp-header"))', 'profile', 60000);
    await ev('document.fonts.ready.then(()=>true)');
    if(width===390){
      const shot=await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
      await writeFile(path.join(output,(scenario.agency?'fire':'ems')+'-identity.png'),Buffer.from(shot.result.data,'base64'));
    }
    assert.ok(await ev('Boolean(document.querySelector("[data-testid=provider-validation-notice]"))'),'Explicit end-user validation requirement');
    const storageBefore = await ev('JSON.stringify({...localStorage})');
    assert.equal(await ev('document.querySelector("[data-testid=profile-contact-disclosure]").open'), false, 'Repeated contacts start collapsed');
    await ev('document.querySelector("[data-testid=profile-contact-disclosure] summary").click()');
    assert.equal(await ev('document.querySelector(".agency-identity-strip").getBoundingClientRect().height>0'), true, 'Full address and contact panel remains available');
    await ev('document.querySelector("[data-testid=profile-contact-disclosure] summary").click()');
    assert.ok(await ev('JSON.stringify({...localStorage})') === storageBefore, 'Opening or closing contacts must not save data');
    await cdp.send('Emulation.setEmulatedMedia', { media: 'print' });
    assert.equal(await ev('document.querySelector(".agency-identity-strip").getBoundingClientRect().height>0'), true, 'Closed screen contacts remain present in print');
    await cdp.send('Emulation.setEmulatedMedia', { media: 'screen' });
    if (width===1366 && !scenario.agency) {
      for (const topic of ['discovery_coach','medicare']) {
      await ev('(()=>{const selector=document.querySelector(".acp-nav-select");if(selector.getBoundingClientRect().height>0){selector.value=' + JSON.stringify(topic) + ';selector.dispatchEvent(new Event("change",{bubbles:true}));return}const tab=document.querySelector("[data-section=' + topic + ']");if(tab){tab.click();return}const more=document.querySelector("[aria-label=\\"Additional account detail\\"]");more.value=' + JSON.stringify(topic) + ';more.dispatchEvent(new Event("change",{bubbles:true}))})()');
        if (topic==='discovery_coach') await waitFor(cdp,'document.querySelector(".discovery-question")?.innerText.includes("What would make this conversation worthwhile for you today?")','retained Discovery question',30000);
      }
      const definition = 'document.querySelector(\'[data-testid=profile-bottom-details] button[title^="What is PulseIQ"]\')';
      await waitFor(cdp,'Boolean('+definition+')','PulseIQ glossary control',30000);
      await ev('(()=>{const b='+definition+';const details=b.closest("details");if(!details.open)details.querySelector("summary").click();b.scrollIntoView({block:"center"});})()');
      await ev('(()=>{const b='+definition+';if(b.getAttribute("aria-expanded")!=="true")b.click()})()');
      await waitFor(cdp,'document.querySelector(\'[role=dialog][aria-label^="PulseIQ"]\')?.textContent.includes("A transparent 0–100 priority score")','retained glossary explanation',30000);
      await ev('document.querySelector(\'button[aria-label="Close definition"]\').click()');
      await reads.finish();
      console.log('PASS retained Discovery and PulseIQ glossary text');
    }
    for (const topic of scenario.topics) {
      await ev('(()=>{const selector=document.querySelector(".acp-nav-select");if(selector.getBoundingClientRect().height>0){selector.value=' + JSON.stringify(topic) + ';selector.dispatchEvent(new Event("change",{bubbles:true}));return}const tab=document.querySelector("[data-section=' + topic + ']");if(tab){tab.click();return}const more=document.querySelector("[aria-label=\\"Additional account detail\\"]");more.value=' + JSON.stringify(topic) + ';more.dispatchEvent(new Event("change",{bubbles:true}))})()');
      await waitFor(cdp, 'document.querySelector(".agency-command-profile").getAttribute("data-profile-topic")===' + JSON.stringify(topic), 'topic ' + topic, 10000);
      await ev('new Promise(resolve=>{let last=-1,stable=0;const start=performance.now();function frame(){const top=document.querySelector(".agency-command-profile").scrollTop;stable=Math.abs(top-last)<.5?stable+1:0;last=top;if(stable>=8||performance.now()-start>2000)return resolve(true);requestAnimationFrame(frame)}requestAnimationFrame(frame)})');
      if (topic === 'deal_story') {
        const beforePlan = await ev('JSON.stringify({...localStorage})');
        assert.equal(await ev('document.querySelectorAll("[data-testid=provider-precall-planner]").length'),1,'Exactly one pre-call planner');
        assert.equal(await ev('document.querySelectorAll("[data-testid=precall-questions] li").length'),3,'Three qualifying questions');
        await ev('(()=>{const s=document.querySelector("[data-testid=precall-focus]");s.value="installed-monitor";s.dispatchEvent(new Event("change",{bubbles:true}))})()');
        await waitFor(cdp,'document.querySelector("[data-testid=precall-focus]").value==="installed-monitor"','pre-call focus selection',10000);
        assert.equal(await ev('document.querySelectorAll("[data-testid=precall-questions] li").length'),3,'Three questions after focus changes');
        await ev('(()=>{const s=document.querySelector("[data-testid=precall-focus]");s.value="recommended";s.dispatchEvent(new Event("change",{bubbles:true}))})()');
        assert.equal(await ev('JSON.stringify({...localStorage})'),beforePlan,'Pre-call preparation does not save account data');
      }
      const geometry = await ev('(()=>{const root=document.querySelector(".agency-command-profile"), panel=document.querySelector("#profile-topic-panel"), nav=root.querySelector(".acp-nav"), header=root.querySelector("[data-testid=profile-sticky-header]");const visible=e=>e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;return {width:' + width + ',topic:' + JSON.stringify(topic) + ',viewport:document.documentElement.clientWidth,page:document.documentElement.scrollWidth,profile:root.clientWidth,scroll:root.scrollWidth,panelTop:panel.getBoundingClientRect().top,navBottom:nav.getBoundingClientRect().bottom,navTop:nav.getBoundingClientRect().top,backBottom:header.getBoundingClientRect().bottom,nameFont:parseFloat(getComputedStyle(root.querySelector(".acp-name")).fontSize),background:getComputedStyle(root).backgroundColor,headerBackground:getComputedStyle(root.querySelector(".acp-header")).backgroundColor,navigationBackground:getComputedStyle(nav).backgroundColor,profileAccent:getComputedStyle(root).getPropertyValue("--tp-accent").trim(),overlayBottom:root.getBoundingClientRect().bottom,dockBottom:root.querySelector("[data-testid=profile-action-dock]")?.getBoundingClientRect().bottom,dockTop:root.querySelector("[data-testid=profile-action-dock]")?.getBoundingClientRect().top,dockActions:root.querySelectorAll(".profile-phone-action-row > button").length,dockDisplay:getComputedStyle(root.querySelector("[data-testid=profile-action-dock]")).display,dockPosition:getComputedStyle(root.querySelector("[data-testid=profile-action-dock]")).position,keyboardState:document.documentElement.dataset.mobileKeyboard,activeFocus:document.activeElement?.tagName,visualHeight:visualViewport?.height,underDockElement:document.elementFromPoint(innerWidth/2,innerHeight-12)?.className,globalNavVisible:(()=>{const n=document.querySelector(".pi-mobile-nav");return Boolean(n&&getComputedStyle(n).display!=="none"&&n.getBoundingClientRect().height)})(),panels:root.querySelectorAll("#profile-topic-panel").length,navigations:root.querySelectorAll(".acp-nav").length,smallControls:[...panel.querySelectorAll("button,select")].filter(visible).filter(e=>e.getBoundingClientRect().height<43).map(e=>e.getAttribute("data-testid")||e.tagName),overflow:[...root.querySelectorAll("*")].filter(visible).filter(e=>e.getBoundingClientRect().right>root.getBoundingClientRect().left+root.clientWidth+1&&!e.closest(".pi-table-region__scroller,[class*=overflow-x-auto]")).slice(0,10).map(e=>({tag:e.tagName,class:e.className,width:e.getBoundingClientRect().width,right:e.getBoundingClientRect().right}))}})()');
      if (width === 390) {
        const shot = await cdp.send('Page.captureScreenshot', {format:'png', captureBeyondViewport:false});
        await writeFile(path.join(output, (scenario.agency ? 'fire' : 'ems')+'-'+topic+'.png'), Buffer.from(shot.result.data,'base64'));
      }
      if(width===390){
        const previous=await ev('document.querySelector(".agency-command-profile").scrollTop');
        await ev('(()=>{const root=document.querySelector(".agency-command-profile");root.scrollTop=root.scrollHeight})()');
        await ev('new Promise(r=>setTimeout(r,150))');
        const shot=await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
        await writeFile(path.join(output,(scenario.agency?'fire':'ems')+'-'+topic+'-bottom.png'),Buffer.from(shot.result.data,'base64'));
        await ev('document.querySelector(".agency-command-profile").scrollTop='+previous);
      }
      results.push(geometry);
      await writeFile(path.join(output, 'results.json'), JSON.stringify(results, null, 2));
      if (width < 768) console.log('MOBILE_GEOMETRY ' + JSON.stringify(geometry));
      try {
      assert.ok(geometry.page <= geometry.viewport + 1, 'Page overflow: ' + JSON.stringify(geometry));
      assert.ok(geometry.scroll <= geometry.profile + 1, 'Profile overflow: ' + JSON.stringify(geometry));
      assert.ok(geometry.panelTop >= geometry.navBottom - 1, 'Topic opening obscured: ' + JSON.stringify(geometry));
      assert.ok(geometry.navTop >= geometry.backBottom - 1, 'Sticky navigation overlaps: ' + JSON.stringify(geometry));
      assert.equal(geometry.panels, 1, 'One topic panel');
      assert.equal(geometry.navigations, 1, 'One topic navigation');
      assert.ok(geometry.nameFont >= (width < 768 ? 22 : 26), 'Readable profile title');
      assert.equal(geometry.background, daylightCanvas, 'Daylight profile canvas on desktop and mobile');
      assert.equal(geometry.headerBackground, 'rgb(255, 255, 255)', 'Profile agency header is white');
      assert.equal(geometry.navigationBackground, 'rgb(255, 255, 255)', 'Profile navigation is white');
      assert.equal(geometry.profileAccent.toLowerCase(), '#2456c8', 'All profile topics use the Daylight action accent');
      if (width < 768) {
        assert.deepEqual(geometry.smallControls, [], 'Touch targets at least 44px: ' + JSON.stringify(geometry));
        assert.ok(geometry.overlayBottom >= 843 && geometry.dockBottom >= 842 && geometry.dockBottom <= 845, 'Phone dossier and action dock must reach the physical viewport bottom without exposing the underlying app: ' + JSON.stringify(geometry));
        assert.ok(geometry.dockTop > 0 && geometry.dockActions === 4 && !geometry.globalNavVisible, 'Phone must have exactly one visible 4-action profile dock: ' + JSON.stringify(geometry));
      }
      console.log('PASS ' + width + 'px / ' + topic);
      } catch (error) { failures.push(error.message); console.error('LAYOUT_FAILURE ' + error.message); }
    }
    // Exercise the application's theme control with the saved profile still open.
    for (const [theme, background] of [['dark', 'rgb(16, 27, 32)'], ['daylight', daylightCanvas]]) {
      await ev(`(() => {
        const select = document.querySelector('select[aria-label="Appearance theme"]');
        select.value = ${JSON.stringify(theme)};
        select.dispatchEvent(new Event('change', { bubbles: true }));
      })()`);
      await waitFor(cdp, `document.documentElement.dataset.theme === ${JSON.stringify(theme)} &&
        getComputedStyle(document.querySelector('.agency-command-profile')).backgroundColor === ${JSON.stringify(background)}`,
        'saved profile ' + theme + ' theme');
    }
  }
  await reads.finish();
  if (process.env.GITHUB_ACTIONS) {
    await reconcileSuites(output);
  }
  await writeFile(path.join(output, 'results.json'), JSON.stringify(results, null, 2));
  assert.deepEqual(failures, [], 'All responsive profile cases must pass');
  console.log('PASS ' + results.length + ' read-only responsive topic checks; contacts preserve stored data');
} catch (error) {
  console.error(error);
  throw error;
} finally {
  if (cdp) cdp.close();
  if (chrome.exitCode === null) await new Promise(resolve => { chrome.once('exit', resolve); chrome.kill('SIGTERM'); });
  await rm(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
