/** Run with (cd scripts && node --import tsx check-department-workflows.mts) after the national build.
 * Checks public service, activity, award, equipment and billing evidence. Never opens a production workspace. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {ProductAccountQualificationPanel} from '../artifacts/ems-territory-intelligence/src/components/profile/ProductAccountQualificationPanel';
const appRequire=createRequire(new URL('../artifacts/ems-territory-intelligence/package.json',import.meta.url));
const {createElement}=appRequire('react');
const {renderToStaticMarkup}=appRequire('react-dom/server');
const escapes:Record<string,string>={'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#x27;','"':'&quot;'};
const escaped=(s:string)=>s.replace(/[&<>'"]/g,c=>escapes[c]);
import {readFileSync} from 'node:fs';
import {join,resolve,sep} from 'node:path';
import {loadDepartmentBrief} from '../artifacts/ems-territory-intelligence/src/services/departmentBrief';
import {loadMedicareSnapshot} from '../artifacts/ems-territory-intelligence/src/services/cmsAmbulanceEvidence';
import {buildProviderSourceContext} from '../artifacts/ems-territory-intelligence/src/services/providerSourceContext';
import {mergeDiscoverySourceContext} from '../artifacts/ems-territory-intelligence/src/services/discoverySourceContextCore';
import {coachingWorkflowOptions} from '../artifacts/ems-territory-intelligence/src/services/fieldCoaching';
import {tpsPreparation,tpsServicePreparation} from '../artifacts/ems-territory-intelligence/src/services/tpsPreparation';
import {stateFips} from '../artifacts/ems-territory-intelligence/src/services/retainedGeographicScope';
import {operatingName} from '../artifacts/ems-territory-intelligence/src/services/rosterOperatingNames';
import {profileSourceKey} from '../artifacts/ems-territory-intelligence/src/services/departmentIdentity';
import {checkedAwardRows,checkedActivityRows,checkedReviewRows,fieldReviewRows,matchesReviewScope} from '../artifacts/ems-territory-intelligence/src/services/fieldReview';
import {attachDirectoryServiceEdition,filterProviders} from '../artifacts/ems-territory-intelligence/src/services/providerCatalog';
import type {PublicBrief} from '../artifacts/ems-territory-intelligence/src/services/publicFieldLineage';

const root=process.argv[2]??join(import.meta.dirname,'../artifacts/ems-territory-intelligence/dist/public/data/providers');
const read=(name:string)=>JSON.parse(readFileSync(join(root,name+'.json'),'utf8'));
// No network access. Resolve the same generated shards and public source files as the app.
const retained=resolve(import.meta.dirname,'../artifacts/ems-territory-intelligence/public');
globalThis.fetch=async input=>{
 const url=new URL(String(input),'https://build.local');
 assert.equal(url.origin,'https://build.local');
 const generated=url.pathname.startsWith('/data/providers/');
 const base=generated?resolve(root):retained;
 const file=resolve(base,generated?url.pathname.slice('/data/providers/'.length):'.'+url.pathname);
 assert.ok(file.startsWith(base+sep));
 try{return new Response(readFileSync(file));}
 catch(error){
  if((error as NodeJS.ErrnoException).code==='ENOENT')return new Response(null,{status:404});
  throw error;
 }
};
const incidents=new Map<string,number[]>();
let held=0;
for(const record of read('reconciliation-source-nfirs-incidents').records){
 if(record.status!=='linked'){held++;continue}
 const [{route,state}]=record.routes;
 assert.equal(record.routes.length,1);
 assert.equal(record.operationalObservation.reportingYear,2024);
 assert.equal(route,'registry/usfa:'+record.id.replace('/',':'));
 assert.ok(!incidents.has(state+'/'+route));
 incidents.set(state+'/'+route,record.operationalObservation.row);
}
const totals={renderedProductPanels:0,renderedQuestions:0,equipmentRows:0,documentRows:0,accessoryRows:0,operatingNames:0,awardProfiles:0,awardRows:0,negativeAmounts:0,zeroAmounts:0,adjustments:0,descriptions:0,inventoryProfiles:0,heldIncidentRows:held,linkedActivity:0,rescue:0,rescueWithoutDesignation:0,states:0,profiles:0,plans:0,designations:0,billing:0,rateSchedules:0,alsTransport:0,billingWithoutTransport:0,billedALS:0,billedBLS:0,missingClinicalWithTier:0,txLicenses:0,addressCounties:0};
const expectedStreets = new Map([
 ['CA/registry/nppes:1902077860', '06029'], ['NE/registry/nppes:1851467989', '31025'],
 ['OH/registry/nppes:1679624480', '39065'], ['SD/registry/nppes:1518473529', '46127'],
]);
const now=Date.now();
for(const state of Object.keys(stateFips)){
 const providers=attachDirectoryServiceEdition(read(state),state,read('service-classification-'+state));
 const eligibility=checkedReviewRows(state,providers,'eligibility',read('eligibility-facts-'+state));
 const presence=checkedReviewRows(state,providers,'presence',read('evidence-presence-'+state));
 const activities=checkedActivityRows(state,providers,presence,read('nfirs-'+state));
 const snapshot=read('awards-'+state);
 const receipts=read('source-delivery-public-'+state).providers;
 const indexed=checkedAwardRows(state,providers,presence,snapshot);
 let delivered=0;
 for(const {provider:p,facts,flags,activity,awards} of fieldReviewRows(state,undefined,providers,eligibility,presence,activities,indexed)){
  const {ref,serviceClassification:s}=p;
  const medicare=await Promise.all(facts!.billingNpis.map(npi=>loadMedicareSnapshot(npi)));
  const rows=receipts[ref.source+'/'+ref.id].groupRows;
  const equipment=rows.equipment??0,documents=rows['equipment-document-references']??0;
  const brief=equipment||documents?await loadDepartmentBrief(ref):{medicare} as PublicBrief;
  if(equipment||documents)assert.deepEqual(brief.unavailable,[],ref.id);
  const c={...buildProviderSourceContext(ref,brief,undefined),serviceClassification:s};
  const billing=c.billingReview??[];
  const reports=s!.observations;
  const route=[state,ref.source,ref.id].join('/');
  assert.deepEqual(awards,snapshot.byProvider[profileSourceKey(ref)]??[],route);
  assert.equal(flags.awards,awards.length>0,route);
  assert.equal(flags.adjustments,awards.some(r=>r.status==='De-obligation'),route);
  assert.equal(flags.descriptions,awards.some(r=>!!r.equipmentSource?.text),route);
  delivered+=awards.length;
  totals.awardProfiles+=Number(flags.awards);
  totals.inventoryProfiles+=Number(flags.inventory);
  totals.negativeAmounts+=awards.filter(r=>r.amount!<0).length;
  totals.adjustments+=awards.filter(r=>r.status==='De-obligation').length;
  totals.zeroAmounts+=awards.filter(r=>r.amount===0).length;
  totals.descriptions+=awards.filter(r=>r.equipmentSource).length;
  const pairCounts=incidents.get(route);
  assert.deepEqual(activity&&[activity.primary,activity.rescueEms],pairCounts,route);
  assert.equal(flags.rescue,(pairCounts?.[1]??0)>0,route);
  assert.equal(flags.rescueWithoutDesignation,flags.rescue&&!reports.length,route);
  if(activity){totals.linkedActivity++;incidents.delete(route)}
  if(flags.rescue)totals.rescue++;
  if(flags.rescueWithoutDesignation)totals.rescueWithoutDesignation++;
  const units=billing.filter(o=>o.subject==='Historical transport billing');
  assert.deepEqual(units.map(o=>o.fields.find(f=>f.field==='npi')?.value).sort(),[...facts!.medicareTransportNpis].sort(),route);
  assert.equal(flags.billing,!!units.length&&!s!.transport.length,route);
  const expectedRows=medicare.flatMap(m=>!m?[]:m.rows.flatMap(r=>
   r.npi===m.npi&&r.services!==null&&Number.isFinite(r.services)&&r.services>0&&
   ['A0426','A0427','A0428','A0429','A0430','A0431','A0432','A0433','A0434'].includes(r.hcpcs)?
    [{npi:m.npi,year:m.reportingYear,code:r.hcpcs,place:r.placeOfService,units:r.services}]:[]));
  assert.deepEqual(facts!.transportBilling,expectedRows,route);
  for(const [tier,codes] of [['ALS',['A0426','A0427','A0433']],['BLS',['A0428','A0429']]] as const){
   const expected=expectedRows.some(r=>codes.some(c=>c===r.code));
   const flag=tier==='ALS'?'billedALS':'billedBLS';
   assert.equal(flags[flag],expected,route);
   assert.equal(units.some(o=>o.detail.includes('· '+tier+' billing')),expected,route);
   totals[flag]+=Number(expected);
  }
  totals.missingClinicalWithTier+=Number(flags.clinical&&(flags.billedALS||flags.billedBLS));
  for(const o of reports.filter(o=>o.basis==='tx-provider-license')){
   assert.equal(state,'TX');assert.equal(o.transport,undefined);assert.equal(o.clinical,undefined);
   totals.txLicenses++;
  }
  if (p.countyReviewNote || expectedStreets.has(route)) {
   const countyFips = expectedStreets.get(route);
   assert.ok(countyFips, route);
   assert.equal(p.county, countyFips, route);
   assert.ok(p.countyReviewNote?.includes('Directory placement only'), route);
   assert.ok(!p.point && !p.countyConflict, route);
   assert.ok(filterProviders(providers, {category:'all', countyFips, documentedCountyOnly:true}).includes(p), route);
   assert.ok(!filterProviders([p], {category:'all', unassignedOnly:true}).length, route);
   expectedStreets.delete(route);
  }
  if(p.countyBasis==='Texas matching legal name and mailing address'){
   const expected=new Map([['TX-DSHS:license:1001153','48049'],['nppes:1972528701','48381'],['TX-DSHS:license:1001137','48439']]);
   assert.equal(state,'TX');assert.equal(p.county,expected.get(ref.id),route);assert.ok(!p.point);
   totals.addressCounties++;
  }
  const pair=reports.some(o=>o.clinical?.includes('ALS')&&o.transport?.includes('Transport'));
  assert.equal(matchesReviewScope(p,p.kind,'ALS','Transport'),pair,route);
  const plans=tpsPreparation(c,ref,now);
  assert.equal(new Set(plans.map(x=>x.family)).size,4,route);
  // Exercise the production panel for each family, even for profiles with no service report.
  const productRows=c.productAccountEvidence??[];
  const accessories=productRows.flatMap(p=>p.supportingSupplies??[]).length;
  assert.equal(productRows.flatMap(p=>p.equipment).length+accessories,equipment,route+' device or accessory');
  assert.equal(productRows.flatMap(p=>p.documents).length,documents,route+' document');
  totals.equipmentRows+=equipment;
  totals.accessoryRows+=accessories;
  totals.documentRows+=documents;
  let renderedRecords=0;
  for(const plan of plans){
   const markup=renderToStaticMarkup(createElement(ProductAccountQualificationPanel,{context:c,focus:plan.family}));
   const where=route+' / '+plan.family;
   assert.ok(markup.includes('data-product-family="'+plan.family+'"'),where);
   assert.ok(markup.includes(escaped(plan.label)),where);
   renderedRecords+=(markup.match(/data-workflow-question="[^"]+\/(asset|document|supply)\//g)??[]).length;
   for(const item of plan.questions){
    assert.ok(markup.includes(escaped(item.question)),where+' missing question');
    if(item.limitation.startsWith('Evidence gap.')){
     assert.ok(markup.includes('not proof of the missing field'),where+' missing gap caution');
    }else{
     assert.ok(markup.includes(escaped(item.limitation)),where+' missing limitation');
    }
    totals.renderedQuestions++;
   }
   totals.renderedProductPanels++;
  }
  assert.equal(renderedRecords,equipment+documents,route+' record questions');
  const tps=tpsServicePreparation(c,ref)??[];
  const dba=operatingName(ref);
  if(dba){
   assert.ok(p.aliases?.includes(dba),route);
   assert.ok(tps.some(o=>o.detail.includes(dba)&&o.detail.includes(ref.id.slice(6))&&o.detail.includes('NPPES type 3')),route);
   totals.operatingNames++;
  }
  const discovery=mergeDiscoverySourceContext([],ref,c,now);
  const coaching=coachingWorkflowOptions(ref,c,now);
  assert.equal(tps.length,reports.length+billing.length,route);
  for(const item of tps){
   const fact=discovery.find(x=>x.sourceContext?.observationId===item.id);
   assert.ok(fact&&fact.detail.includes(item.detail)&&fact.detail.includes(item.limitation),route);
   assert.equal(fact.topic,billing.some(o=>o.observationId===item.id)?'Billing':'Operations',route);
   assert.ok(coaching.some(q=>q.sources.some(o=>o.observationId===item.id&&o.detail===item.detail)),route);
  }
  totals.profiles++; totals.plans+=plans.length; totals.designations+=reports.length;
  totals.billing+=units.length; totals.rateSchedules+=billing.length-units.length;
  totals.alsTransport+=Number(pair); totals.billingWithoutTransport+=Number(flags.billing);
 }
 assert.equal(delivered,Object.values(snapshot.byProvider).flat().length,state);
 totals.awardRows+=delivered;
 totals.states++;
}
const national=read('service-segmentation-national').summary;
assert.equal(incidents.size,0);
assert.deepEqual([...expectedStreets.keys()], []);
assert.equal(totals.states,51);
assert.equal(totals.addressCounties,3);assert.equal(totals.txLicenses,685);
assert.equal(totals.profiles,national.providers);
assert.equal(totals.renderedProductPanels,national.providers*4);
assert.equal(totals.alsTransport,national.pairs['ALS/Transport']);
console.log(JSON.stringify(totals));
