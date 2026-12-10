import test from 'node:test';
import assert from 'node:assert/strict';
import type {ProviderEquipmentEvidence,EquipmentCapitalProject} from '../data/providerProfileEvidence';
import {buildPortfolioEquipmentPriority,documentaryResearchQueue,portfolioEquipmentCoverage} from './portfolioEquipmentPriority';
import {measureCommercialCoverage,qualificationCoverageFlags} from './commercialCoverage';
import {qualifyProviderOpportunities} from './opportunityQualification';
import {commercialReadiness} from './commercialActionReadiness';
import {commercialAction,commercialProviderPlan} from './commercialTerritoryPlanning';
import {cooperativeOptions} from './cooperativePurchasing';
import {providerAuthorityLinks} from './procurementAuthorityInventory';
import {findProviderEvidenceByConfirmedKeys} from '../data/providerProfileEvidence';
import {localScopeIds,localWatches,validateLocalSample,validatePriorLocalSample,reconcileLocalSample,type LocalScope} from './localProcurementContract';
const day='2026-12-06',now=Date.parse(day+'T12:00:00Z');
const proof:Partial<EquipmentCapitalProject>={noticeStatus:'open',noticeId:'BID-1',procurementMethod:'competitive',officialStatusCheckedOn:day,addendaCheckedOn:day,noticeStatusSourceUrl:'https://example.gov/notice',noticeAddendaSourceUrl:'https://example.gov/addenda',noticeAddendaBasis:'All published addenda checked; fixture',noticeDeadline:'2026-12-10',noticeDeadlineAt:'2026-12-10T21:00:00Z',noticeTimeZone:'America/New_York',noticeSubmissionChannel:'Official procurement portal',supplierEligibility:'eligible',eligibilityCheckedOn:day,eligibilitySourceUrl:'https://example.gov/eligibility',eligibilityBasis:'Supplier requirements verified; fixture',restrictionDisposition:'no-blocking-restriction',restrictionsCheckedOn:day,restrictionsSourceUrl:'https://example.gov/restrictions',restrictionsBasis:'Fixture: no brand or contract restriction',availableFundingAmount:100,availableFundingAsOf:day,availableFundingBasis:'Fixture current uncommitted funds',remainingPurchaseQuantity:2,remainingQuantityAsOf:day,remainingQuantityBasis:'Fixture official remaining line quantity'};
const row=(patch:Partial<EquipmentCapitalProject>={}):ProviderEquipmentEvidence=>({category:'monitor',status:'Proposed purchase',details:'Synthetic notice',source:{label:'Fixture',date:day,url:'https://example.gov/notice'},assetContext:{scope:'department-allocation',quantityBasis:'requested',capitalProject:{projectId:'p',sourceRecordId:'record',relationship:'exact-project',scopeId:'line-1',stage:'solicitation-open',eventOn:day,...proof,...patch}}});
const q=(patch:Partial<EquipmentCapitalProject>={})=>qualifyProviderOpportunities([row(patch)],day,now)[0];
test('active status requires original status and addenda sources; response readiness independently verifies restrictions, eligibility and deadline time',()=>{
 assert.equal(q().outcome,'active-competitive');
 assert.equal(q({noticeAddendaSourceUrl:undefined}).outcome,'replacement-research');
 assert.equal(q({noticeAddendaSourceUrl:'javascript:alert(1)'}).outcome,'replacement-research');
 assert.equal(commercialReadiness(q(),day,now).quantified,true);
 assert.equal(commercialReadiness(q({supplierEligibility:'restricted'}),day,now).responseReady,false);
 assert.equal(commercialReadiness(q({restrictionsCheckedOn:'2026-12-05'}),day,now).responseReady,false);
 assert.equal(commercialReadiness(q({noticeTimeZone:'Invalid/Zone'}),day,now).responseReady,false);
 assert.equal(commercialReadiness(q({noticeDeadlineAt:'2026-12-11T21:00:00Z'}),day,now).responseReady,false);
 assert.equal(commercialReadiness(q({availableFundingAmount:undefined}),day,now).responseReady,true);
 assert.equal(commercialReadiness(q({availableFundingAmount:undefined}),day,now).quantified,false);
 assert.equal(commercialReadiness(q({availableFundingAmount:0}),day,now).responseReady,false);
 assert.equal(commercialReadiness(q(),'2026-12-07',now+86400000).active,false);
});
test('same-day competition remains open only before its corroborated local deadline',()=>{
 const deadlineAt=day+'T21:00:00Z',deadline=Date.parse(deadlineAt);
 const evidence={noticeDeadline:day,noticeDeadlineAt:deadlineAt};
 const candidate=row(evidence);
 const before=qualifyProviderOpportunities([candidate],day,deadline-1)[0];
 assert.equal(before.stage,'open-competitive-notice');
 assert.equal(before.outcome,'active-competitive');
 assert.equal(commercialReadiness(before,day,deadline-1).responseReady,true);
 assert.equal(commercialProviderPlan([candidate],day,'monitor',deadline-1)[0].band,'respond');
 assert.equal(commercialAction(before,day,deadline).band,'verify');
 for(const checkedAt of [deadline,deadline+1]){
  assert.equal(qualifyProviderOpportunities([candidate],day,checkedAt)[0].outcome,'replacement-research');
  assert.equal(commercialReadiness(before,day,checkedAt).active,false);
 }
 assert.equal(q({...evidence,noticeDeadlineAt:undefined}).outcome,'replacement-research');
 assert.equal(q({...evidence,noticeTimeZone:'Invalid/Zone'}).outcome,'replacement-research');
 assert.equal(q({...evidence,addendaCheckedOn:'2026-12-05'}).outcome,'replacement-research');
});
test('an exact local deadline can remain open after midnight UTC',()=>{
 const asOf='2026-12-07',deadlineAt=asOf+'T02:00:00Z';
 const candidate=row({noticeDeadline:day,noticeDeadlineAt:deadlineAt,officialStatusCheckedOn:asOf,addendaCheckedOn:asOf});
 const before=Date.parse(deadlineAt)-1;
 assert.equal(qualifyProviderOpportunities([candidate],asOf,before)[0].outcome,'active-competitive');
 assert.equal(qualifyProviderOpportunities([candidate],asOf,before+1)[0].outcome,'replacement-research');
});
test('coverage uses canonical population including providers without evidence; outcomes never summed as provider count',()=>{
 const provider=(id:string,state:string,items:ProviderEquipmentEvidence[])=>({ref:{state,source:'registry' as const,id:'usfa:'+state+':'+id},name:id,city:'Example City',kind:'fire' as const,equipment:items});
 const snapshot=buildPortfolioEquipmentPriority([provider('1','FL',[row(),{...row(),category:'aed'}]),provider('2','FL',[]),provider('3','CA',[row({supplierEligibility:'unverified'})])]);
 const c=measureCommercialCoverage(snapshot,day,now)!;
 assert.equal(c.total.providers,3);assert.equal(c.total.activeCompetitive,2);assert.equal(c.total.responseReady,1);assert.equal(c.total.quantified,1);
 assert.equal(c.total.withoutLinkedProject,1);assert.equal(c.total.withoutHistoricalAuthority,3);
 assert.equal(c.total.currentDelegationVerified,0);
 assert.equal(measureCommercialCoverage(snapshot,day,now,[],{state:'FL'})?.total.providers,2);
 assert.equal(measureCommercialCoverage({...snapshot,population:undefined},day,now),undefined);
});
test('a reviewed procurement project counts without a capital-project equipment observation',()=>{
 const brevard=findProviderEvidenceByConfirmedKeys(['FDID:FL:19182']);
 assert.ok(brevard);
 const links=providerAuthorityLinks(brevard);
 assert.ok(links.some(link=>link.projectId==='brevard-legistar-7981'));
 const snapshot=buildPortfolioEquipmentPriority([{
  ref:{state:'FL',source:'registry',id:'usfa:FL:19182'},name:brevard.registryName,city:'Rockledge',kind:'combined',equipment:[],
 }]);
 const result=measureCommercialCoverage(snapshot,day,now,links);
 assert.ok(result);
 assert.equal(result.total.linkedProject,1);
 assert.equal(result.total.withoutLinkedProject,0);
 assert.equal(result.total.equipmentEvidence,0);
 assert.equal(result.total.activeCompetitive,0);
 assert.equal(result.total.currentDelegationVerified,0);
 assert.ok(!result.gaps[0].missing.includes('Exact capital or purchasing project'));
 assert.equal(measureCommercialCoverage(snapshot,day,now,links,{category:'monitor'})?.total.linkedProject,0);
});
test('cooperative source catalog never establishes provider eligibility from past citation or other supplier',()=>{
 const links=providerAuthorityLinks(findProviderEvidenceByConfirmedKeys(['FDID:CA:24030']));
 const routes=cooperativeOptions(links,day);
 assert.equal(routes.length,3);assert.ok(routes.every(r=>r.eligibility==='provider-eligibility-unverified'));
 assert.ok(routes.find(r=>r.id==='041823-STY')?.historicalProjects.length);
 assert.equal(routes.find(r=>r.id==='041823-ZLL')?.historicalProjects.length,0);
 assert.equal(cooperativeOptions(links,'2027-07-01').find(r=>r.id==='041823-ZLL')?.termState,'published-term-elapsed');
});
test('local source expansion preserves the complete previous scope set and rejects arbitrary truncation',()=>{
 assert.equal(localWatches.length,20);
 assert.equal(new Set(localWatches.map(w=>w.state)).size,8);
 const runAt=new Date(now).toISOString(),blank=(id:string,at:string):LocalScope=>({id,status:'unavailable',attemptedAt:at,lastSuccess:null,document:null,awards:[],sourceRows:0,withheld:0,hasMore:false});
 const old=localScopeIds('FL').filter(id=>!['pembroke-2757','flagler-aed-budget'].includes(id));
 const raw={schemaVersion:1,state:'FL',runAt,scopes:old.map(id=>blank(id,runAt))};
 assert.throws(()=>validateLocalSample(raw,'FL',now));
 const prior=validatePriorLocalSample(raw,'FL',now);
 assert.throws(()=>validatePriorLocalSample({...raw,scopes:raw.scopes.slice(1)},'FL',now));
 const nextTime=now+86400000,nextAt=new Date(nextTime).toISOString();
 const next=reconcileLocalSample('FL',prior,localScopeIds('FL').map(id=>blank(id,nextAt)),nextTime);
 assert.equal(next.scopes.length,localScopeIds('FL').length);assert.ok(next.scopes.every(s=>s.lastSuccess===null));
});

test('document-only research is reachable throughout the canonical geography and never qualifies a sale',()=>{
 const provider=(id:string,state:string,county:string,families:('aed'|'monitor'|'cpr'|'ventilator')[],equipment:ProviderEquipmentEvidence[])=>({ref:{state,source:'registry' as const,id:'usfa:'+state+':'+id},name:'Provider '+id,city:'Example',countyFips:county,kind:'fire' as const,documentReferenceFamilies:families,equipment});
 const snapshot=buildPortfolioEquipmentPriority([
  provider('1','FL','12009',['aed','monitor'],[{...row(),category:'monitor'}]),
  provider('2','WA','53033',['monitor','ventilator'],[]),
  provider('3','WA','53061',[],[])
 ]);
 const national=portfolioEquipmentCoverage(snapshot)!;
 const queue=documentaryResearchQueue(snapshot,national.providers);
 assert.equal(queue.length,2);assert.equal(queue.reduce((n,r)=>n+r.families.length,0),3);
 assert.deepEqual(queue[0].families,['monitor','ventilator']);assert.deepEqual(queue[1].families,['aed']);
 assert.equal(national.documentReferenceCoverage.monitor.referenceOnly,1);
 assert.equal(documentaryResearchQueue(snapshot,national.providers,'monitor').length,1);
 assert.deepEqual(documentaryResearchQueue(snapshot,national.providers,'all','Provider 2').map(r=>r.provider.name),['Provider 2']);
 assert.deepEqual(documentaryResearchQueue(snapshot,national.providers,'all','12009').map(r=>r.provider.name),['Provider 1']);
 assert.deepEqual(documentaryResearchQueue(snapshot,national.providers,'all','wa vent').map(r=>r.provider.name),['Provider 2']);
 assert.equal(documentaryResearchQueue(snapshot,portfolioEquipmentCoverage(snapshot,'WA','WA/53033')!.providers).length,1);
 assert.equal(documentaryResearchQueue(snapshot,portfolioEquipmentCoverage(snapshot,'WA','WA/53061')!.providers).length,0);
 assert.equal(documentaryResearchQueue({...snapshot,population:undefined},national.providers).length,0);
 const c=measureCommercialCoverage(snapshot,day,now)!;
 assert.equal(c.total.providers,3);assert.equal(c.total.documentaryReferences,2);assert.equal(c.total.documentaryResearchGap,2);
 assert.equal(c.total.equipmentEvidence,1);assert.equal(c.total.qualified,1);assert.equal(c.total.activeCompetitive,1);
 const only=measureCommercialCoverage(snapshot,day,now,[],{state:'WA'})!;
 assert.equal(only.total.documentaryResearchGap,1);assert.equal(only.total.qualified,0);assert.equal(only.total.activeCompetitive,0);
 assert.ok(only.gaps.some(g=>g.missing.some(m=>m.includes('Verify equipment document references'))));
});

test('documentary queue search never confuses provider numbers, longer numbers or county codes',()=>{
 const provider=(id:string,countyFips:string)=>({ref:{state:'FL',source:'registry' as const,id:'usfa:FL:'+id},name:'Provider '+id,city:'Example',countyFips,kind:'fire' as const,documentReferenceFamilies:['aed' as const],equipment:[]});
 const snapshot=buildPortfolioEquipmentPriority([provider('2','12001'),provider('20','12009'),provider('12','12021')]);
 const names=(query:string)=>documentaryResearchQueue(snapshot,snapshot.population!,'all',query).map(r=>r.provider.name);
 assert.deepEqual(names('Provider 2'),['Provider 2']);
 assert.deepEqual(names('provider 20'),['Provider 20']);
 assert.deepEqual(names('2'),['Provider 2']);
 assert.deepEqual(names('12009'),['Provider 20']);
 assert.deepEqual(names('Example 12 AED'),['Provider 12']);
 assert.equal(names('prov').length,3);
});

test('cached active classification expires identically in coverage and commercial planning',()=>{
 const original=q(),later='2026-12-07',laterTime=Date.parse(later+'T12:00:00Z');
 const flags=qualificationCoverageFlags([original],later,laterTime);
 assert.equal(flags.activeCompetitive,false);assert.equal(flags.replacementResearch,true);
 assert.equal(flags.currentFunding,false);assert.equal(flags.currentRemainingQuantity,false);
 assert.equal(commercialAction(original,later,laterTime).q.outcome,'replacement-research');
});
