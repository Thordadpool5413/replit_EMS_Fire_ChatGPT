import {gunzipSync} from 'node:zlib';
import {callReviewQuestions} from '../artifacts/ems-territory-intelligence/src/services/retainedAccountReview';
import {researchCandidatesFor} from '../artifacts/ems-territory-intelligence/src/services/providerResearchCandidates';
import {ProviderCallPrep} from '../artifacts/ems-territory-intelligence/src/components/profile/ProviderCallPrep';
import {providerCallPrep} from '../artifacts/ems-territory-intelligence/src/services/providerCallPrep';
import {measureGaps,outcomeGaps,deviceReview,payerPeriods} from '../artifacts/ems-territory-intelligence/src/services/providerFollowUp';
import {missingPaymentHistory} from '../artifacts/ems-territory-intelligence/src/services/tpsPreparation';
import {loadSupplementalPublicEvidence} from '../artifacts/ems-territory-intelligence/src/services/supplementalPublicEvidence';
/** Run with (cd scripts && node --import tsx check-department-workflows.mts) after the national build.
 * Checks public service, activity, award, equipment and billing evidence. Never opens a production workspace. */
import assert from 'node:assert/strict';
import {directoryChecks,directoryReviewFacts} from '../artifacts/ems-territory-intelligence/src/services/providerVerification';
import {ProviderPerformance} from '../artifacts/ems-territory-intelligence/src/components/profile/ProviderPerformance';
import {ProviderServiceQuestions,PublishedClassification} from '../artifacts/ems-territory-intelligence/src/components/profile/ProviderServiceClassificationView';
import {ProviderFieldChecks} from '../artifacts/ems-territory-intelligence/src/components/profile/ProviderFieldChecks';
import {reviewKeys,followUpKeys} from '../artifacts/ems-territory-intelligence/src/services/serviceReviewEvidence';
import {HistoricalStationSourceFields} from '../artifacts/ems-territory-intelligence/src/components/HistoricalStationSourceRecords';
import {historicalStationDiscoveryFacts,stationGapLabels,stationGapQuestions,type StationReviewGap} from '../artifacts/ems-territory-intelligence/src/services/stationHistory';
import {stationReview,candidateGroup,resolutionQuestion,equipmentFollowUp} from '../artifacts/ems-territory-intelligence/src/services/relationshipResolution';
import {measureCommercialCoverage} from '../artifacts/ems-territory-intelligence/src/services/commercialCoverage';
import {createRequire} from 'node:module';
import {ProductAccountQualificationPanel} from '../artifacts/ems-territory-intelligence/src/components/profile/ProductAccountQualificationPanel';
const appRequire=createRequire(new URL('../artifacts/ems-territory-intelligence/package.json',import.meta.url));
const {createElement}=appRequire('react');
const {renderToStaticMarkup}=appRequire('react-dom/server');
const escapes:Record<string,string>={'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#x27;','"':'&quot;'};
const escaped=(s:string)=>s.replace(/[&<>'"]/g,c=>escapes[c]);
import {existsSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {join,resolve,sep} from 'node:path';
import {loadDepartmentBrief} from '../artifacts/ems-territory-intelligence/src/services/departmentBrief';
import {loadMedicareSnapshot} from '../artifacts/ems-territory-intelligence/src/services/cmsAmbulanceEvidence';
import {buildProviderSourceContext} from '../artifacts/ems-territory-intelligence/src/services/providerSourceContext';
import {mergeDiscoverySourceContext} from '../artifacts/ems-territory-intelligence/src/services/discoverySourceContextCore';
import {accountEvidenceReview} from '../artifacts/ems-territory-intelligence/src/services/accountEvidenceReview';
import {coachingWorkflowOptions} from '../artifacts/ems-territory-intelligence/src/services/fieldCoaching';
import {tpsPreparation,tpsServicePreparation} from '../artifacts/ems-territory-intelligence/src/services/tpsPreparation';
import {stateFips} from '../artifacts/ems-territory-intelligence/src/services/retainedGeographicScope';
import {operatingName,rosterIdentity} from '../artifacts/ems-territory-intelligence/src/services/rosterOperatingNames';
import {profileSourceKey} from '../artifacts/ems-territory-intelligence/src/services/departmentIdentity';
import {checkedAwardRows,checkedActivityRows,checkedReviewRows,fieldReviewRows,matchesReviewScope} from '../artifacts/ems-territory-intelligence/src/services/fieldReview';
import {attachDirectoryServiceEdition,filterProviders} from '../artifacts/ems-territory-intelligence/src/services/providerCatalog';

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
const coverage={service:0,clinicalLevel:0,transport:0,clinicalObservation:0,pediatricObservation:0,equipment:0,claims:0,funding:0,contacts:0,completeBriefLoads:0};
const workflowDelivery:Record<string,number>={};
let reviewProfiles=0;
const reviewedIdentity=new Map<string,string>();
const expansion={staffingNew:0,staffingPrior:0,rescueReports:0,rescueZeros:0,licensePhones:0,prior:0,added:0,addedPhones:0,addedOversight:0,operatorRows:0,operatorProfiles:0,otherRows:0,
 addedOperatorProfiles:0,addedOperatorRows:0,addedGroups:{} as Record<string,number>,addedReasons:{} as Record<string,number>};
const callCounts={profiles:0,phones:0,oversight:0,billing:0,priority:0,priorityPhones:0,priorityPayments:0,prioritySpecialtyUnits:0,priorityAwards:0,priorityRescue:0,clinical:0,assets:0,documents:0,documentProfiles:0,awards:0,rescue:0};
const factDelivery:Record<string,number>={};
const additionalEvidence={documentProfiles:0,documentOnlyProfiles:0,documentMentions:0,billingContacts:0,billingContactProfiles:0};
const totals={overviewProfiles:0,overviewClinical:0,overviewBillingLinksWithoutYears:0,overviewEarlierPaymentYears:0,overviewPayments:0,overviewQuestions:0,followUps:0,followUpsWithoutPoint:0,followUpsWithoutCounty:0,followUpsWithFunding:0,followUpsWithEquipment:0,
 historicalHeadquartersLines:0,historicalOperatorLines:0,stationGaps:{registry:0,operator:0,locality:0,site:0,line:0},
 stationChecks:{sameId:0,differentId:0,noId:0},reviewedRecipients:0,reviewedRows:0,reviewedAmountCents:0,
 heldCandidates:{none:0,one:0,many:0},equipmentCandidates:{none:0,one:0,many:0},reviewPrompts:0,heldRecords:0,unlinkedReferences:0,commercialScopes:0,renderedProductPanels:0,renderedQuestions:0,equipmentRows:0,documentRows:0,accessoryRows:0,operatingNames:0,awardProfiles:0,awardRows:0,negativeAmounts:0,zeroAmounts:0,adjustments:0,descriptions:0,inventoryProfiles:0,heldIncidentRows:held,linkedActivity:0,rescue:0,rescueWithoutDesignation:0,states:0,profiles:0,plans:0,designations:0,billing:0,rateSchedules:0,alsTransport:0,billingWithoutTransport:0,billedALS:0,billedBLS:0,missingClinicalWithTier:0,txLicenses:0,addressCounties:0};
const sharedCounties = new Map([['09130',1],['17197',1],['17063',1],['21173',1],['36117',1],['39071',1],['47031',1],['48295',1]]);
let aliasReports=0;
const expectedStreets = new Map([
 ['CT/registry/nppes:1093821431', '09110'], ['WV/registry/nppes:1245409358', '54015'],
 ['CA/registry/nppes:1902077860', '06029'], ['NE/registry/nppes:1851467989', '31025'],
 ['OH/registry/nppes:1679624480', '39065'], ['SD/registry/nppes:1518473529', '46127'],
]);
const now=Date.now();
const printedAwards=new Map<string,string>();
let printedCents=0;
const reviewed=new Map<string,string>();
const auditDir=resolve(import.meta.dirname,'../generated-artifacts/provider-intelligence');
const reviewCounts={billingQuestions:0,partialOutcomeProfiles:0,projectRows:0,documented:0,provisional:0,unknown:0,sourceReportedOutside:0,conflict:0,withCohort:0,withPediatric:0,deviceHistory:0,procurementDecisions:0};
const stationEvidence:Record<string,unknown[]>={};
const unlinkedEquipment:{dataset:string;id:string;state:string;status:string;kind:string;families:string[];questions:string[]}[]=[];
const routes=new Set<string>();
for(const state of Object.keys(stateFips)){
 const researchEdition=JSON.parse(gunzipSync(readFileSync(join(root,'reconciliation-research-'+state+'.json.gz'))).toString('utf8'));
 const providers=attachDirectoryServiceEdition(read(state),state,read('service-classification-'+state));
 const reviewTotal=read('service-segmentation-'+state).review.total;
 for(const review of reviewKeys){
  const filtered=filterProviders(providers,{category:'all',serviceFilter:{review,context:'all',clinical:'all',transport:'all'}});
  assert.equal(filtered.length,reviewTotal[review],state+' directory '+review);
 }
 const ledgerFile=join(auditDir,'ledger',state+'.json');
 const ledger=existsSync(ledgerFile)?JSON.parse(readFileSync(ledgerFile,'utf8')):undefined;
 const byRoute=new Map<string,{scope:{medical:string};presentMetrics:string[]}>();
 if(ledger){
  for(const value of Object.values(ledger) as {route:string;scope:{medical:string};presentMetrics:string[]}[])byRoute.set(value.route,value);
  assert.equal(byRoute.size,providers.length,state);
 }
 const reviews:unknown[]=[];
 const eligibility=checkedReviewRows(state,providers,'eligibility',read('eligibility-facts-'+state));
 const presence=checkedReviewRows(state,providers,'presence',read('evidence-presence-'+state));
 const activities=checkedActivityRows(state,providers,presence,read('nfirs-'+state));
 const snapshot=read('awards-'+state);
 const receipts=read('source-delivery-public-'+state).providers;
 const indexed=checkedAwardRows(state,providers,presence,snapshot);
 let delivered=0;
 for(const {provider:p,facts,flags,tier,activity,awards,assessment} of fieldReviewRows(state,undefined,providers,eligibility,presence,activities,indexed)){
  const {ref,serviceClassification:s}=p;
  const medicare=await Promise.all(facts!.billingNpis.map(npi=>loadMedicareSnapshot(npi)));
  const rows=receipts[ref.source+'/'+ref.id].groupRows;
  const equipment=rows.equipment??0,documents=rows['equipment-document-references']??0;
  const [loadedBrief,supplemental]=await Promise.all([loadDepartmentBrief(ref),loadSupplementalPublicEvidence(ref)]);
  const brief=loadedBrief;
  if(equipment||documents)assert.deepEqual(brief.unavailable,[],ref.id);
  const research=researchCandidatesFor(researchEdition,ref);
  const baseContext=buildProviderSourceContext(ref,brief,supplemental);
  const callPrep=providerCallPrep(ref,s,loadedBrief,{provider:p,supplemental,research});
  const c={...baseContext,serviceClassification:s,directoryChecks:directoryChecks(p),callPrep,
   researchCandidates:callReviewQuestions(ref,research,callPrep?.review)};
  const billing=c.billingReview??[];
  const reports=s!.observations;
  const route=[state,ref.source,ref.id].join('/');
  assert.deepEqual(awards,snapshot.byProvider[profileSourceKey(ref)]??[],route);
  routes.add(route);
  assert.ok(assessment&&assessment.questions.length===5,route);
  const identity=ref.source+'/'+ref.id;
  if(ledger){
   const expected=byRoute.get(identity);
   assert.equal(assessment.status,expected?.scope.medical,route);
   assert.equal(assessment.denominator,expected?.presentMetrics.includes('clinicalCohortDenominator'),route);
   assert.equal(assessment.clinical,expected?.presentMetrics.includes('providerClinicalObservation'),route);
  }
  const missingYears=missingPaymentHistory(c,ref);
  assert.deepEqual(missingPaymentHistory(c,{...ref,id:'unrelated'}),[],route);
  for(const item of missingYears)assert.ok(loadedBrief.payments.some(pay=>pay.npi===item.npi&&pay.years&&!Object.keys(pay.years).length),route);
  reviewCounts.billingQuestions+=missingYears.length;
  reviewCounts.partialOutcomeProfiles+=Number(assessment.incompleteOutcomes>0);
  reviewCounts[assessment.status]++;
  reviewCounts.withCohort+=Number(assessment.denominator);
  reviewCounts.withPediatric+=Number(assessment.pediatric);
  const periods=payerPeriods(loadedBrief.medicare,loadedBrief.payments);
  for(const period of periods){
   assert.deepEqual(period.medicaid,Object.keys(loadedBrief.payments.find(p=>p.npi===period.npi)?.years??{}).sort(),route);
   for(const year of period.medicare)assert.ok(loadedBrief.medicare.some(e=>e?.npi===period.npi&&String(e.reportingYear)===year&&e.rows.some(r=>r.npi===period.npi)),route);
  }
  assert.equal(!!flags.tierFollowUp,!!((flags.clinical||flags.transport)&&(flags.billedALS||flags.billedBLS)),route);
  assert.equal(!!tier,!!flags.tierFollowUp,route);
  assert.equal(flags.tierSingle,!!(flags.tierLevel||flags.tierTransport),route);
  assert.equal([flags.tierLevel,flags.tierTransport,flags.tierBoth,flags.tierConflict].filter(Boolean).length,Number(!!tier),route);
  if(tier){
   const expected=assessment.status==='conflict'||s!.noMedicalReported||s!.conflictingMedicalScope?'conflict':
    flags.transport?(flags.clinical?'both':'transport'):'level';
   assert.equal(tier.issue,expected,route);
   for(const g of tier.evidence){
    const rows=loadedBrief.medicare.flatMap(e=>e?.npi===g.npi&&e.reportingYear===g.year?e.rows:[]).filter(r=>r.npi===g.npi);
    const total=(codes:string[])=>rows.reduce((sum,r)=>sum+(codes.includes(r.hcpcs)&&r.services&&r.services>0?r.services:0),0);
    assert.equal(g.ALS,total(['A0426','A0427','A0433']),route);
    assert.equal(g.BLS,total(['A0428','A0429']),route);
   }
  }
  assert.ok(callPrep?.review,route+' missing retained call review');
  const checked=callPrep.review;
  const legacy=!!(tier||equipment||documents||loadedBrief.evidence?.quality?.some(m=>m.clinicalObservation)||
   awards.some(a=>a.evidenceType==='fema-afg'&&!a.supersededBy?.length&&a.status==='Awarded')||
   (loadedBrief.publicActivity.some(m=>m.label==='NFIRS rescue and EMS incident reports'&&m.value>0)&&!s!.noMedicalReported));
  assert.equal(callPrep.existing,legacy,route+' previous call scope');
  // Reconstruct the staffing review independently from the classified source and the
  // per-department trace. Profile-level flags can combine different departments.
  const staffing=reports.filter(o=>o.basis==='neris-reported'&&o.noMedical&&p.serviceTrace?.neris.some(n=>
   o.source==='NERIS department directory · '+n.id&&n.date===o.date&&Object.values(n.staff).some(v=>v>0)));
  assert.deepEqual(checked.staffingChecks.map(x=>x.source.url).sort(),staffing.map(o=>o.url).sort(),route+' staff binding');
  if(staffing.length){
   if(legacy)expansion.staffingPrior++;
   else{
    expansion.staffingNew++;
    assert.equal(checked.lead.group,'staffing',route);
    assert.equal(callPrep.ask,checked.staffingChecks[0].ask,route);
   }
  }
  const nfirs=incidents.get(route);
  const rescueRecords=checked.details.filter(x=>x.group==='rescueReports');
  assert.equal(rescueRecords.length,Number(!!nfirs),route+' combined rescue/EMS count');
  if(nfirs){
   assert.ok(rescueRecords[0].value.startsWith(nfirs[1].toLocaleString('en-US')+' combined reports · 2024'),route);
   expansion.rescueReports++;
   if(nfirs[1]===0)expansion.rescueZeros++;
  }
  if(callPrep.contact?.role.toLowerCase().includes('license'))expansion.licensePhones++;
  expansion.operatorRows+=checked.operators.length;
  expansion.operatorProfiles+=Number(checked.operators.length>0);
  expansion.otherRows+=checked.pending.length;
  if(legacy)expansion.prior++;
  else{
   expansion.added++;
   expansion.addedPhones+=Number(!!callPrep.contact?.phone);
   expansion.addedOversight+=Number(!!callPrep.oversight);
   expansion.addedOperatorProfiles+=Number(checked.operators.length>0);
   expansion.addedOperatorRows+=checked.operators.length;
   const group=checked.lead.group;
   expansion.addedReasons[group]=(expansion.addedReasons[group]??0)+1;
   for(const k of new Set(checked.details.map(d=>d.group)))expansion.addedGroups[k]=(expansion.addedGroups[k]??0)+1;
   assert.ok(checked.details.length||checked.operators.length,route+' no source behind question');
   if(group==='directory')assert.ok(checked.details.some(d=>d.group==='directory'),route+' missing registry record');
  }
  const priority=!!(tier?.single||tier?.issue==='conflict');
  assert.equal(callPrep?.issue,tier?.issue,route+' call issue');
  if(equipment||documents||tier)assert.ok(callPrep,route+' missing call plan');
  if(callPrep){
   const html=renderToStaticMarkup(createElement(ProviderCallPrep,{plan:callPrep}));
   for(const value of [callPrep.title,callPrep.reason,callPrep.ask,callPrep.request,callPrep.contact?.phone,callPrep.oversight?.name])
    if(value)assert.ok(html.includes(escaped(value.trim())),route+' missing call detail');
   for(const check of checked.staffingChecks){
    assert.ok(html.includes(escaped(check.reason))&&html.includes(escaped(check.ask))&&html.includes(escaped(check.request)),route+' staffing markup');
   }
   for(const item of checked.details){
    assert.ok(html.includes(escaped(item.value))&&html.includes(escaped(item.label)),route+' omitted '+item.group);
   }
   for(const item of [...checked.operators,...checked.pending]){
    const kind='dataset' in item?item.dataset:'historical-stations';
    const id=kind+'/'+item.id;
    assert.ok(!reviewedIdentity.has(id),id+' repeated');
    reviewedIdentity.set(id,route);
    assert.ok(html.includes(escaped(item.id))&&html.includes(escaped(item.ask))&&html.includes(escaped(item.reason)),route+' held '+id);
    if('scope' in item){
     assert.equal(item.scope,'unresolved');
     assert.ok(html.includes('data-operator-review="'+item.id+'"'),route+' operator '+id);
     assert.ok(!supplemental.stations.some(x=>state+'/'+x.sourceId===item.id),id+' assigned as well as held');
     assert.ok(!supplemental.stationIdentities.some(x=>x.sourceId===item.id),id+' historical identity leak');
    }
   }
   for(const r of callPrep.reports){
    assert.ok(html.includes(escaped(r.original)),route+' missing designation record');
    if(r.credentialId)assert.ok(html.includes(escaped(r.credentialId)),route+' missing credential');
   }
   assert.equal(callPrep.billing.length,tier?.evidence.length??0,route);
   for(const g of callPrep.billing){
    const t=tier!.evidence.find(b=>b.npi===g.npi&&b.year===g.year)!;
    assert.deepEqual([g.ALS,g.BLS,[...g.codes].sort()],[t.ALS,t.BLS,[...t.codes].sort()],route);
    for(const row of g.other)assert.ok(html.includes(row.code),route+' other transport');
    assert.ok(html.includes(escaped(g.name))&&html.includes(g.npi),route+' missing billing organization');
    assert.deepEqual(g.medicaid,periods.find(x=>x.npi===g.npi)?.medicaid,route);
    const published=loadedBrief.payments.find(p=>p.npi===g.npi)?.years?.[String(g.year)];
    assert.deepEqual(g.paid&&[g.paid.lines,g.paid.cents],published,route);
   }
   if(documents&&!equipment)assert.ok(callPrep.documents.length,route+' missing purchasing prompts');
   if(equipment)assert.equal(callPrep.documents.length,0,route);
   assert.equal(new Set(callPrep.documents.map(d=>d.key)).size,callPrep.documents.length,route);
   for(const d of callPrep.documents)for(const detail of [d.title,d.status,d.question,d.request,d.amountBasis])
    if(detail)assert.ok(html.includes(escaped(detail)),route+' missing purchase evidence');
   callCounts.profiles++;
   callCounts.phones+=Number(!!callPrep.contact?.phone);
   callCounts.oversight+=Number(!!callPrep.oversight);
   callCounts.billing+=Number(!!tier);
   callCounts.clinical+=Number(!!callPrep.clinical);
   callCounts.assets+=Number(!!callPrep.assetSource);
   callCounts.documentProfiles+=Number(!!callPrep.documents.length);
   callCounts.documents+=callPrep.documents.length;
   callCounts.awards+=Number(!!callPrep.award);
   callCounts.rescue+=Number(!!callPrep.rescue);
   if(priority){
    callCounts.priority++;
    for(const g of callPrep.billing)for(const r of g.other)if(r.code==='A0434')callCounts.prioritySpecialtyUnits+=r.units;
    callCounts.priorityPhones+=Number(!!callPrep.contact?.phone);
    callCounts.priorityPayments+=Number(callPrep.billing.some(g=>!!g.paid));
    callCounts.priorityAwards+=Number(!!callPrep.award);
    callCounts.priorityRescue+=Number(!!callPrep.rescue);
   }
  }
  reviews.push({route,name:p.name,city:p.city,periods,
   callPrep,
   identityNpis:facts!.sources?.filter(src=>src.key.startsWith('NPI:')).map(src=>src.key.slice(4)),
   linkedGroups:rows,
   clinicalMeasures:loadedBrief.evidence?.quality?.map(m=>({label:m.label,value:m.value,format:m.format,comparison:m.reportedComparison,
    period:m.reportingPeriod,observation:m.clinicalObservation,missing:measureGaps(m),source:m.source.label,date:m.source.date,context:m.context,url:m.source.url})),
   tier:tier&&{...tier,name:p.name,city:p.city,county:p.county,kind:p.kind,
    reportedClinical:s!.clinical,reportedTransport:s!.transport,observations:s!.observations},tierFollowUp:!!flags.tierFollowUp,
   outcomeReview:(loadedBrief.evidence?.quality??[]).filter(m=>m.clinicalObservation?.kind==='outcome').map(m=>({
    measure:m.clinicalObservation!.measureId,period:m.reportingPeriod,missing:outcomeGaps(m)})),
   deviceReview:(loadedBrief.evidence?.equipment??[]).map(row=>({category:row.category,status:row.status,sourceDate:row.source.date,
    model:row.model,manufacturer:row.manufacturer??row.brand,serviceTerm:row.assetContext?.serviceTerm,allocations:row.assetContext?.allocations?.length,
    events:row.assetContext?.events,sourceLabel:row.source.label,sourceUrl:row.source.url,quantityBasis:row.assetContext?.quantityBasis,reportedQuantity:row.quantity,
    purchase:row.lastPurchasedOn,owner:row.owner,serviceEnds:row.serviceEnds,warrantyEnds:row.warrantyEnds,
    projectRelationship:row.assetContext?.capitalProject?.relationship,projectAuthority:row.assetContext?.capitalProject?.authority,
    projectStage:row.assetContext?.capitalProject?.stage,projectDate:row.assetContext?.capitalProject?.eventOn,...deviceReview(row)})),medical:assessment.status,basis:assessment.basis,clinical:assessment.clinical,validOutcomeCounts:assessment.denominator,
   incompleteOutcomes:assessment.incompleteOutcomes,processes:assessment.processes,outcomes:assessment.outcomes,billingQuestions:missingYears.map(r=>r.question),
   pediatricCohort:assessment.pediatric?'reported':'unknown',missingDesignation:flags.designation,missingClinicalLevel:flags.clinical,
   missingTransport:flags.transport,deviceRecords:equipment,documentMentions:documents,hasClaims:!!loadedBrief.facts.some(f=>f.kind==='claims'),
   hasFunding:flags.funding,hasPurchasing:flags.purchasing,questions:assessment.questions,production:'unverified'});
  for(const award of awards){
   if(!award.identityReview||!['2026-12-21','2026-12-23'].includes(award.identityReview.reviewedOn))continue;
   const review=award.identityReview;
   assert.ok(award.evidenceId&&!reviewed.has(award.evidenceId));
   assert.equal(review.recordId,award.evidenceId);
   assert.equal(review.providerKey,profileSourceKey(ref));
   assert.equal(review.providerName,p.name);
   assert.equal(award.equipmentSource?.role,'grant-recipient');
   assert.equal(award.source.url,review.evidenceUrls[0]);
   assert.ok(Number.isFinite(award.amount));
   if(review.reviewedOn==='2026-12-23'){
    printedAwards.set(award.evidenceId,route);
    printedCents+=Math.round(award.amount!*100);
   }
   totals.reviewedAmountCents+=Math.round(award.amount!*100);
   reviewed.set(award.evidenceId,route);
  }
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
   ['A0426','A0427','A0428','A0429','A0430','A0431','A0433','A0434'].includes(r.hcpcs)?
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
   const shared=p.countyReviewNote?.startsWith('Directory placement only. Same street and city');
   const countyFips = shared?p.county:expectedStreets.get(route);
   if(shared){
    assert.equal(sharedCounties.get(p.county),1,route);
    sharedCounties.delete(p.county);
    assert.match(p.countyReviewNote!,/USFA reported county|Census address range/);
   }
   if(p.countyReviewNote?.startsWith('Directory placement only. Same street and ZIP')){
    assert.equal(p.countyBasis,'Street and ZIP match · directory only',route);
    assert.match(p.countyReviewNote,/Recorded localities differ/);
   }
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
  for(const report of reports){
   const name=rosterIdentity(ref,report);
   if(!name?.startsWith('Directory alias · '))continue;
   assert.ok(p.aliases?.some(alias=>name.includes(' · '+alias+' · ')),route);
   assert.ok(tps.some(o=>o.detail.includes(name)),route+' alias absent from TPS');
   for(const compact of [false,true]){
    const rendered=renderToStaticMarkup(createElement(PublishedClassification,{record:ref,service:s!,compact}));
    assert.ok(rendered.includes(escaped(name)),route+' alias missing on preloaded classification');
   }
   aliasReports++;
  }
  const dba=operatingName(ref);
  if(dba){
   assert.ok(p.aliases?.includes(dba),route);
   assert.ok(tps.some(o=>o.detail.includes(dba)&&o.detail.includes(ref.id.slice(6))&&o.detail.includes('NPPES type 3')),route);
   totals.operatingNames++;
  }
  const discovery=mergeDiscoverySourceContext([],ref,c,now);
  const coaching=coachingWorkflowOptions(ref,c,now);
  assert.ok(coaching.some(o=>o.id==='call-review/'+route&&o.question===callPrep.ask),route+' coaching question');
  for(const check of checked.staffingChecks){
   const {url,date}=check.source;
   const fact=discovery.find(d=>d.source.url===url&&d.source.date===date&&d.sourceContext?.groupId==='reported-service-classification'&&d.sourceContext.fields.some(f=>f.field==='noMedical'));
   assert.ok(fact?.detail.includes(check.ask),route+' staffing Discovery');
   const id=fact.sourceContext!.observationId;
   assert.ok(tps.some(t=>t.id===id&&t.draft.includes(check.ask)),route+' staffing TPS');
   assert.ok(coaching.some(o=>o.id==='reported-service/'+id&&o.question===check.ask),route+' staffing coaching');
  }
  for(const op of checked.operators){
   assert.ok(discovery.some(d=>d.sourceContext?.scope==='unresolved'&&d.detail.includes(op.ask)),route+' Discovery operator');
   assert.ok(coaching.some(o=>o.id.startsWith('research-candidate/')&&o.question.includes(op.ask)),route+' coaching operator');
  }
  const reviewRows=accountEvidenceReview(c,ref);
  assert.equal(accountEvidenceReview(c,{...ref,id:'unrelated'}).length,0,route);
  const discovered=new Set(discovery.map(d=>d.sourceContext?.observationId));
  const coached=new Map(coaching.map(item=>[item.id,item]));
  if(reviewRows.length)reviewProfiles++;
  for(const item of reviewRows){
   const o=item.observation;
   assert.ok(discovered.has(o.observationId),route+' missing Discovery '+o.groupId);
   const option=coached.get('account-event/'+o.observationId);
   assert.ok(option&&option.action===item.action&&option.sources.some(source=>source===o),route+' missing coaching '+o.groupId);
   assert.ok(item.draft.includes(o.detail)&&item.draft.includes(o.limitation)&&item.draft.includes(item.reference),route+' TPS context');
   if(o.scope==='station'){
    assert.equal(o.groupId,'historical-station-details',route);
    assert.equal(o.identityBasis,'native',route);
    assert.equal(item.label,'Historical station',route);
   }else assert.ok(['billing-organization','provider'].includes(o.scope),route);
   workflowDelivery[o.groupId]=(workflowDelivery[o.groupId]??0)+1;
  }
  assert.equal(p.serviceTrace?.route,route);
  const prompts=c.directoryChecks.items;
  const reviewFields=directoryReviewFacts(c,ref);
  assert.deepEqual(reviewFields.map(field=>field.id),prompts.map(q=>'directory-check/'+route+'/'+q.id),route);
  assert.ok(reviewFields.every(field=>field.candidateSource.sourceRecordId===route),route);
  assert.deepEqual(directoryReviewFacts(c,{...ref,id:'unrelated'}),[],route);
  const markup=renderToStaticMarkup(createElement(ProviderFieldChecks,{context:c,record:ref,add:()=>{}}));
  const review=c.directoryChecks.review!;
  const promptHtml=renderToStaticMarkup(createElement(ProviderServiceQuestions,{checks:c.directoryChecks}));
  if(review.followUp){
   assert.ok(promptHtml.includes(escaped(review.followUp.planning)),route+' planning');
   totals.overviewQuestions++;
  }
  for(const check of c.directoryChecks.items)assert.ok(promptHtml.includes(escaped(check.question)),route+' question '+check.id);
  const overview=renderToStaticMarkup(createElement(ProviderPerformance,{brief:loadedBrief,evidence:loadedBrief.evidence}));
  assert.ok(overview.includes('data-testid="provider-performance"'),route);
  for(const award of awards){
   if(award.identityReview?.reviewedOn!=='2026-12-23')continue;
   assert.ok(overview.includes('data-testid="provider-grant-items"'),route+' missing reviewed grant section');
   assert.ok(award.rowId&&overview.includes(award.rowId),route+' missing grant item');
   assert.ok(reviewRows.some(item=>item.observation.fields.some(f=>f.field==='evidenceId'&&f.value===award.evidenceId)),route+' missing grant review');
  }
  for(const m of loadedBrief.evidence?.quality??[]){
   if(m.clinicalObservation)assert.ok(overview.includes(escaped(m.clinicalObservation.measureId)),route+' measure identity');
  }
  for(const m of loadedBrief.evidence?.billingDenials??[]){
   if(m.denialPayer)assert.ok(overview.includes(escaped(m.denialPayer)),route+' payer');
  }
  if(tier)for(const g of tier.evidence)for(const code of g.codes)assert.ok(overview.includes('HCPCS '+code),route+' billing code');
  totals.overviewProfiles++;
  if(documents){
   assert.ok(overview.includes('Equipment mentioned in funding and purchasing records'),route+' documentary equipment');
   additionalEvidence.documentProfiles++;
   additionalEvidence.documentMentions+=documents;
   if(!equipment)additionalEvidence.documentOnlyProfiles++;
  }
  if(loadedBrief.evidence?.equipment?.length){
   assert.ok(overview.includes('Device history and purchasing evidence'),route);
   for(const row of loadedBrief.evidence.equipment){
    const prompts=deviceReview(row);
    for(const prompt of [prompts.timing,prompts.authority,prompts.comparison])assert.ok(overview.includes(escaped(prompt)),route+' equipment question');
    for(const field of prompts.requests)assert.ok(overview.includes(field),route+' device follow-up');
    const project=row.assetContext?.capitalProject;
    for(const event of row.assetContext?.events??[])assert.ok(overview.includes(escaped(event.note)),route+' reported asset event');
    if(row.status==='Documented historically')assert.ok(overview.includes('Historical equipment · '+escaped(row.source.date)),route+' historical date');
    for(const a of row.assetContext?.allocations??[])assert.ok(overview.includes(escaped(a.label)),route+' device allocation');
    if(row.assetContext?.serviceTerm)assert.ok(overview.includes(escaped(row.assetContext.serviceTerm)),route+' service term');
    if(!project)continue;
    assert.ok(overview.includes(escaped(project.projectId)),route+' equipment project');
    reviewCounts.projectRows++;
   }
   reviewCounts.deviceHistory++;
  }
  if(loadedBrief.evidence?.procurement?.length){
   assert.ok(overview.includes('Purchasing decisions and contract limits'),route);
   reviewCounts.procurementDecisions++;
  }
  if(loadedBrief.billingContacts.length)additionalEvidence.billingContactProfiles++;
  for(const contact of loadedBrief.billingContacts){
   assert.ok(overview.includes(escaped(contact.key)) && overview.includes(escaped(contact.agency)),route+' billing contact');
   additionalEvidence.billingContacts++;
  }
  coverage.service+=Number(!!reports.length);
  coverage.clinicalLevel+=Number(!!s!.clinical.length);
  coverage.transport+=Number(!!s!.transport.length);
  coverage.clinicalObservation+=Number(!!loadedBrief.evidence?.quality?.some(m=>m.clinicalObservation));
  coverage.pediatricObservation+=Number(!!loadedBrief.evidence?.quality?.some(m=>m.clinicalObservation&&/^(?:pa?ediatric|children|infants|neonates)\b/i.test(m.clinicalObservation.cohort.trim())&&!/\b(?:adults?|mixed|all ages)\b/i.test(m.clinicalObservation.cohort)));
  coverage.completeBriefLoads+=Number(!loadedBrief.unavailable.length);
  const kinds=new Set(loadedBrief.facts.map(f=>f.kind));
  coverage.equipment+=Number(kinds.has('equipment'));
  coverage.claims+=Number(kinds.has('claims'));
  coverage.funding+=Number(kinds.has('funding'));
  coverage.contacts+=Number(kinds.has('people'));
  for(const fact of loadedBrief.facts){
   if(fact.kind==='claims'||fact.kind==='quality')continue;
   for(const part of [fact.label,fact.value,fact.note,fact.source]){
    if(part)assert.ok(overview.includes(escaped(part)),route+' missing '+fact.kind+' detail');
   }
   factDelivery[fact.kind]=(factDelivery[fact.kind]??0)+1;
  }
  for(const metric of loadedBrief.evidence?.quality??[]){
   for(const gap of measureGaps(metric))assert.ok(overview.includes(gap),route+' outcome follow-up');
   assert.ok(overview.includes(escaped(metric.label)),route+' quality');
   if(metric.clinicalObservation){
    assert.ok(overview.includes(escaped(metric.clinicalObservation.cohort)),route+' cohort');
    totals.overviewClinical++;
   }
  }
  for(const payment of loadedBrief.payments??[]){
   const years=Object.keys(payment.years??{}).sort().reverse();
   if(!years.length){
    assert.ok(overview.includes('Linked NPI '+payment.npi),route+' billing identity');
    if(payment.years)totals.overviewBillingLinksWithoutYears++;
    continue;
   }
   if(years.length>1){
    const history=overview.split('Earlier Medicaid &amp; CHIP years for NPI '+payment.npi+'</summary>')[1]?.split('</details>')[0];
    for(const year of years.slice(1)){
     assert.ok(history?.includes('<strong>'+year+'</strong>'),route+' billing history '+payment.npi+' '+year);
     totals.overviewEarlierPaymentYears++;
    }
   }
   assert.ok(overview.includes('HHS · NPI '+payment.npi),route+' Medicaid');
   totals.overviewPayments++;
  }
  for(const edition of loadedBrief.medicare??[]){
   if(!edition?.rows.length)continue;
   assert.ok(overview.includes('CMS Part B · NPI '+edition.npi),route+' CMS');
   const byCode=new Map<string,number>();
   for(const r of edition.rows){
    if(r.npi!==edition.npi||!r.services||r.services<=0||!['A0426','A0427','A0428','A0429','A0430','A0431','A0433','A0434'].includes(r.hcpcs))continue;
    byCode.set(r.hcpcs,(byCode.get(r.hcpcs)??0)+r.services);
   }
   for(const [code,total] of byCode)assert.ok(overview.includes('HCPCS '+code+' · '+total.toLocaleString('en-US')+' billed service units'),route+' '+code);
   for(const [tier,codes] of [['ALS',['A0426','A0427','A0433']],['BLS',['A0428','A0429']]] as const){
    const subtotal=edition.rows.reduce((sum,r)=>sum+(r.npi===edition.npi&&codes.some(code=>code===r.hcpcs)&&r.services&&r.services>0?r.services:0),0);
    if(subtotal)assert.ok(overview.includes(tier+' billing · '+subtotal.toLocaleString('en-US')+' service units'),route+' '+tier);
   }
  }
  const grouped=followUpKeys.filter(k=>flags[k]);
  assert.equal(flags.pending,!!(flags.matched||flags.single),route+' combined review population');
  assert.equal(grouped.length,Number(flags.pending),route+' conversation conservation');
  if(flags.pending){
   const next=review.followUp!;
   assert.equal(next.key,grouped[0],route);
   assert.ok(markup.includes(escaped(next.title))&&markup.includes(escaped(next.planning)),route+' product conversation');
   assert.ok(prompts.some(q=>q.id==='designation'&&q.question===next.question&&q.request.includes(next.planning)),route);
   assert.equal(flags.pendingPoint,!p.point,route);
   assert.equal(flags.pendingCounty,flags.unassigned,route);
   assert.equal(flags.pendingFunding,flags.funding,route);
   assert.equal(flags.pendingEquipment,flags.equipment,route);
   totals.followUps++;
   totals.followUpsWithoutPoint+=Number(flags.pendingPoint);
   totals.followUpsWithoutCounty+=Number(flags.pendingCounty);
   totals.followUpsWithFunding+=Number(flags.pendingFunding);
   totals.followUpsWithEquipment+=Number(flags.pendingEquipment);
  }else assert.equal(review.followUp,undefined);
  assert.equal(review.flags.als,Boolean(flags.billedALS&&flags.clinical),route+' ALS follow-up');
  assert.equal(review.flags.bls,Boolean(flags.billedBLS&&flags.clinical),route+' BLS follow-up');
  assert.equal(review.flags.transport,flags.billing,route+' transport follow-up');
  if(prompts.length)for(const detail of review.basis)assert.ok(markup.includes(escaped(detail)),route+' missing service evidence');
  assert.equal(prompts.some(q=>q.id==='county'),flags.unassigned,route+' county routing');
  assert.equal([flags.disputedCounty,flags.locatedCounty,flags.missingSite].filter(Boolean).length,Number(flags.unassigned),route+' county review split');
  if(!s!.conflictingMedicalScope&&!s!.noMedicalReported){
   assert.equal(prompts.some(q=>q.id==='clinical'),flags.clinical,route+' clinical gap');
   assert.equal(prompts.some(q=>q.id==='transport'),flags.transport,route+' transport gap');
   assert.equal(prompts.some(q=>q.id==='designation'),flags.designation,route+' service gap');
  }
  for(const q of prompts){
   assert.ok(markup.includes(escaped(q.question))&&markup.includes(escaped(q.request)),route+' verification panel');
   assert.ok(coaching.some(o=>o.id==='verification/'+q.id&&o.question===q.question&&!o.sources.length),route+' coaching gap');
   totals.reviewPrompts++;
  }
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
 if(ledger){
  assert.equal(reviews.length,providers.length,state);
  mkdirSync(join(auditDir,'provider-review'),{recursive:true});
  writeFileSync(join(auditDir,'provider-review',state+'.jsonl'),reviews.map(row=>JSON.stringify(row)).join('\n')+'\n');
 }
 assert.equal(delivered,Object.values(snapshot.byProvider).flat().length,state);
 totals.awardRows+=delivered;
 totals.states++;
}
totals.reviewedRows=reviewed.size;
totals.reviewedRecipients=new Set(reviewed.values()).size;
assert.deepEqual([printedAwards.size,new Set(printedAwards.values()).size,printedCents],[16,10,89139193]);
assert.deepEqual([totals.reviewedRows,totals.reviewedRecipients,totals.reviewedAmountCents],[46,29,243345519]);
for(const row of read('reconciliation-source-funding-state-ems').records){
 const id=row.stateEmsObservation?.recordId;
 if(!reviewed.has(id))continue;
 assert.equal(row.status,'linked',id);
 assert.equal(row.routes.length,1,id);
 assert.equal(row.routes[0].state+'/'+row.routes[0].route,reviewed.get(id),id);
 reviewed.delete(id);
}
assert.equal(reviewed.size,0);
const national=read('service-segmentation-national').summary;
assert.equal(incidents.size,0);
assert.deepEqual([...expectedStreets.keys()], []);
assert.equal(aliasReports,13);
assert.equal(sharedCounties.size,0);
assert.equal(totals.followUps,read('service-segmentation-national').review.total.pending);
assert.equal(totals.states,51);
assert.equal(totals.addressCounties,3);assert.equal(totals.txLicenses,685);
assert.equal(totals.profiles,national.providers);
assert.equal(totals.overviewProfiles,national.providers);
assert.ok(totals.overviewClinical>=44 && totals.overviewPayments>0 && totals.overviewQuestions>0);
assert.equal(totals.renderedProductPanels,national.providers*4);
assert.equal(totals.alsTransport,national.pairs['ALS/Transport']);
// Compare the complete held population with the source ledger, independently
// of the UI filtering. A review question cannot authorize an account link.
const reconciliation=read('reconciliation-national');
const archivedServiceRoutes=new Set<string>(),archivedLevelRoutes=new Set<string>(),archivedSpecialtyRoutes=new Set<string>();
const identityQueue=new Map<string,{dataset:string;id:string;reason:string}[]>();
const heldStatuses=['identity_unresolved','identity_conflict','geography_unresolved','review_required','ambiguous'];
for(const [dataset,summary] of Object.entries(reconciliation.national) as [string,Record<string,number>][]){
 const expected=heldStatuses.reduce((n,status)=>n+summary[status],0);
 if(!expected)continue;
 let checked=0;
 for(const row of read('reconciliation-source-'+dataset).records){
  if(dataset==='historical-stations'&&row.status==='linked'&&row.stationIdentity&&row.routes?.length===1){
   const site=row.stationObservation,target=row.routes[0],key=target.state+'/'+target.route;
   (stationEvidence[key]??=[]).push({id:row.id,basis:row.stationIdentity.basis,reportedFdid:site.reportedFdid,
    contact:site.contactDateAsReported,ems:site.emsFlag,level:site.serviceLevel,license:site.emsLicense,specialty:site.specialty});
   const fields=[site.emsFlag,site.serviceLevel,site.emsLicense,site.specialty].filter(Boolean);
   if(fields.length){
    const markup=renderToStaticMarkup(createElement(HistoricalStationSourceFields,{row}));
    const facts=historicalStationDiscoveryFacts([row],target.state,target.route);
    assert.ok(routes.has(key)&&markup.includes('Historical station listing only.')&&facts.length===1,row.id);
    for(const value of fields){
     assert.ok(markup.includes(escaped(value.trim()))&&facts[0].detail.includes(value.trim()),row.id);
    }
    archivedServiceRoutes.add(key);
    if(site.serviceLevel)archivedLevelRoutes.add(key);
    if(site.specialty)archivedSpecialtyRoutes.add(key);
   }
  }
  if(row.stationIdentity?.basis==='archive_operator_line'||row.stationIdentity?.basis==='archive_hq_line'){
   assert.equal(dataset,'historical-stations');
   const site=row.stationObservation;
   const route='registry/usfa:'+site.state+':'+site.reportedFdid.trim();
   assert.equal(row.status,'linked');
   assert.equal(row.routes.length,1);
   assert.equal(row.routes[0].state,site.state);
   assert.equal(row.routes[0].route,route);
   assert.ok(routes.has(site.state+'/'+route));
   assert.ok(!row.stationIdentity.stationId&&!row.stationReviewGap&&!row.candidates?.length);
   const markup=renderToStaticMarkup(createElement(HistoricalStationSourceFields,{row}));
   assert.match(markup,/Historical operator only/);
   const facts=historicalStationDiscoveryFacts([row],site.state,route);
   assert.equal(facts.length,1);
   assert.ok(facts[0].detail.includes(row.id)&&facts[0].detail.includes(row.stationIdentity.basis));
   assert.ok(facts[0].detail.includes('Current station location and ownership remain unconfirmed'));
   if(row.stationIdentity.basis==='archive_hq_line')totals.historicalHeadquartersLines++;
   else totals.historicalOperatorLines++;
  }
  const question=resolutionQuestion(dataset,row);
  assert.equal(!!question,heldStatuses.includes(row.status),dataset);
  if(!question)continue;
  checked++;
  totals.heldCandidates[candidateGroup(row)]++;
  if(row.candidates?.length===1){
   const target=row.candidates[0];
   const destination=target.state+'/'+target.route;
   assert.ok(routes.has(destination),dataset+' '+row.id);
   const checkKey=dataset+'/'+row.id;
   assert.equal(reviewedIdentity.get(checkKey),destination,'Missing or wrong review target for '+checkKey);
   reviewedIdentity.delete(checkKey);
   const queue=identityQueue.get(destination)??[];
   queue.push({dataset,id:row.id,reason:row.stationReviewGap??row.status});
   identityQueue.set(destination,queue);
   if(dataset==='historical-stations'){
    const reported=row.stationObservation.reportedFdid.trim();
    const key=stationReview(row);
    assert.ok(key);
    assert.equal(key,!reported?'noId':target.state===row.sourceState&&target.route==='registry/usfa:'+row.sourceState+':'+reported?'sameId':'differentId');
    assert.equal(row.routes?.length??0,0);
    assert.equal(Boolean(row.stationReviewGap),key==='sameId',row.id);
    if(key==='sameId'){
     const gap:StationReviewGap=row.stationReviewGap;
     assert.ok(Object.hasOwn(stationGapLabels,gap));
     const markup=renderToStaticMarkup(createElement(HistoricalStationSourceFields,{row}));
     assert.ok(markup.includes(stationGapLabels[gap])&&markup.includes(stationGapQuestions[gap]),row.id);
     assert.deepEqual(historicalStationDiscoveryFacts([row],target.state,target.route),[]);
     totals.stationGaps[gap]++;
    }
    totals.stationChecks[key]++;
   }
  }
  if(!row.routes?.length&&row.equipmentReferences?.mentions?.length){
   const families=[...new Set<string>(row.equipmentReferences.mentions.map((m:{family:string})=>m.family))];
   const kind=row.otherFundingObservation?.kind==='federal-contract'?'contract-recipient':'identity-review';
   assert.equal(equipmentFollowUp(kind,families).length,1+families.length,dataset);
   if(kind==='contract-recipient'&&row.status==='identity_unresolved')assert.equal(question.step,'recipient');
   unlinkedEquipment.push({dataset,id:row.id,state:row.sourceState,status:row.status,kind,families,questions:equipmentFollowUp(kind,families)});
   totals.equipmentCandidates[candidateGroup(row)]++;
   totals.unlinkedReferences++;
  }
 }
 assert.equal(checked,expected,dataset);
 totals.heldRecords+=checked;
}
assert.equal(reviewedIdentity.size,0,'Unexpected candidate in call preparation');
assert.equal(expansion.operatorRows,totals.stationGaps.operator);
assert.equal(expansion.operatorRows+expansion.otherRows,totals.heldCandidates.one);
assert.equal(expansion.prior+expansion.added,totals.profiles);
assert.equal(callCounts.profiles,totals.profiles);
assert.equal([...identityQueue.values()].reduce((n,rows)=>n+rows.length,0),totals.heldCandidates.one);
if(existsSync(auditDir))writeFileSync(join(auditDir,'station-operator-history.json'),JSON.stringify(stationEvidence));
if(existsSync(auditDir))writeFileSync(join(auditDir,'unconfirmed-candidates.json'),JSON.stringify({
 scope:'One candidate only. No accepted assignments, claims, equipment or score inputs.',
 byCandidateRoute:Object.fromEntries(identityQueue),
 unlinkedEquipment
})+'\n');
assert.equal(Object.values(totals.heldCandidates).reduce((n,c)=>n+c),totals.heldRecords);
assert.equal(Object.values(totals.equipmentCandidates).reduce((n,c)=>n+c),totals.unlinkedReferences);
// Rebuild commercial denominators from individual source records without
// the coverage calculator's family list or per-provider flag helpers.
assert.ok(totals.historicalOperatorLines>0);
assert.equal(Object.values(totals.stationGaps).reduce((a,b)=>a+b,0),totals.stationChecks.sameId);
const portfolio=read('equipment-evidence-priority');
const devices=new Map<string,Set<string>>();
for(const entry of portfolio.providers){
 assert.ok(!devices.has(entry.evidenceKey));
 devices.set(entry.evidenceKey,new Set(entry.equipment.map((e:{category:string})=>e.category)));
}
for(const category of ['all','aed','monitor','cpr','ventilator']){
 const actual=measureCommercialCoverage(portfolio,new Date(now).toISOString().slice(0,10),now,[],{category})!;
 const expected=new Map<string,number[]>();
 const families=['aed','monitor','cpr','ventilator'];
 for(const row of portfolio.population){
  const {state,source,id}=row.ref;
  const products=devices.get([state,source,id].join('/'))??new Set<string>();
  const documents=new Set<string>((row.documentReferences??[]).map((r:{family:string})=>r.family));
  const applicable=families.filter(f=>category==='all'||category===f);
  for(const area of ['all',state]){
   const values=expected.get(area)??[0,0,0,0];
   values[0]++;
   values[1]+=Number(category==='all'?products.size>0:products.has(category));
   values[2]+=Number(applicable.some(f=>documents.has(f)));
   values[3]+=Number(applicable.some(f=>documents.has(f)&&!products.has(f)));
   expected.set(area,values);
  }
 }
 for(const row of [{state:'all',...actual.total},...actual.states]){
  assert.deepEqual([row.providers,row.equipmentEvidence,row.documentaryReferences,row.documentaryResearchGap],
   expected.get(row.state),row.state+' / '+category);
  assert.equal(row.qualified+row.unclassified,row.providers);
  assert.equal(row.linkedProject+row.withoutLinkedProject,row.providers);
  assert.ok(row.responseReady<=row.activeCompetitive&&row.activeCompetitive<=row.qualified);
  expected.delete(row.state);
  totals.commercialScopes++;
 }
 assert.equal(expected.size,0);
}
const providerCoverage=Object.fromEntries(Object.entries(coverage).map(([key,count])=>[key,{
 count,profiles:totals.profiles,percent:Number((100*count/totals.profiles).toFixed(2)),
 gapTo90:Math.max(0,Math.ceil(totals.profiles*0.9)-count)
}]));
for(const group of ['historical-station-details','operations','official-enrollments','usfa-native-metrics']){
 assert.ok(workflowDelivery[group]>0,'Missing account review delivery for '+group);
}
assert.ok(workflowDelivery.quality>=44 && workflowDelivery.medicaid>0 && workflowDelivery.equipment>0);
console.log(JSON.stringify({...totals,callCounts,expansion,reviewCounts,archivedServiceProfiles:archivedServiceRoutes.size,archivedLevelProfiles:archivedLevelRoutes.size,archivedSpecialtyProfiles:archivedSpecialtyRoutes.size,providerCoverage,factDelivery,additionalEvidence,reviewProfiles,workflowDelivery}));
