import assert from 'node:assert/strict';
import test from 'node:test';
import type {EquipmentCapitalProject,ProviderEquipmentEvidence} from '../data/providerProfileEvidence';
import {findProviderEvidenceByConfirmedKeys} from '../data/providerProfileEvidence';
import {qualifyProviderOpportunities,exactProjectTransactions} from './opportunityQualification';
const today='2026-12-06',source={label:'Synthetic official source',date:'2026-12-05',url:'https://example.gov/project'};
const row=(stage:EquipmentCapitalProject['stage'],patch:Partial<EquipmentCapitalProject>={}):ProviderEquipmentEvidence=>({category:'monitor',quantity:10,status:'Proposed purchase',details:'Synthetic procurement observation',source,assetContext:{scope:'department-allocation',quantityBasis:'requested',capitalProject:{projectId:'project',sourceRecordId:stage,relationship:'exact-project',scopeId:'line-1',stage,eventOn:'2026-12-05',...patch}}});
const notice={noticeId:'BID-1',noticeStatus:'open' as const,procurementMethod:'competitive' as const,officialStatusCheckedOn:today,addendaCheckedOn:today,noticeStatusSourceUrl:'https://example.gov/notice',noticeAddendaSourceUrl:'https://example.gov/addenda',noticeAddendaBasis:'Synthetic verified addenda list',noticeDeadline:'2027-01-01'};
const result=(rows:ProviderEquipmentEvidence[],date=today)=>qualifyProviderOpportunities(rows,date)[0];
test('active requires exact unambiguous scope, same-day status and addenda verification',()=>{
 assert.equal(result([row('solicitation-open',notice)]).outcome,'active-competitive');
 assert.equal(result([row('solicitation-open',notice)],'2026-12-07').outcome,'replacement-research');
 assert.equal(result([row('solicitation-open',{...notice,addendaCheckedOn:undefined})]).outcome,'replacement-research');
 assert.equal(result([row('solicitation-open',{...notice,scopeId:undefined})]).outcome,'replacement-research');
 assert.equal(result([row('solicitation-open',{...notice,noticeDeadline:today})]).outcome,'replacement-research');
 assert.equal(result([row('solicitation-open',notice),row('authorization',{scopeId:'line-2',eventOn:'2026-12-04'})]).outcome,'replacement-research');
 assert.equal(result([row('solicitation-open',{...notice,remainingPurchaseQuantity:0,remainingQuantityAsOf:today,remainingQuantityBasis:'Official line balance'})]).outcome,'replacement-research');
});
test('planned scope is not active and later award, receipt or deployment changes classification',()=>{
 const plan=row('proposal',{plannedFiscalYear:2028,eventOn:'2026-01-01',packageAmount:400000});
 assert.equal(result([plan]).outcome,'future-capital');assert.equal(result([plan]).funding,undefined);
 assert.equal(result([plan,row('authorization',{procurementMethod:'cooperative'})]).outcome,'restricted-purchasing');
 assert.equal(result([plan,row('award')]).outcome,'restricted-purchasing');
 assert.equal(result([plan,row('received')]).outcome,'restricted-purchasing');
 assert.equal(result([plan,row('deployed')]).outcome,'completed-cancelled');
 assert.equal(result([plan,row('cancelled')]).outcome,'completed-cancelled');
 assert.equal(result([plan,row('deployed',{relationship:'program-context'})]).outcome,'replacement-research');
});
test('current funds and quantities are explicitly reported, never calculated from contract ceiling or requested quantity',()=>{
 const p=row('proposal',{plannedFiscalYear:2028,packageAmount:100000,availableFundingAmount:0,availableFundingAsOf:today,availableFundingBasis:'Official uncommitted appropriation balance',remainingPurchaseQuantity:3,remainingQuantityAsOf:today,remainingQuantityBasis:'Official unfilled line items'});
 assert.equal(result([p]).funding?.value,0);assert.equal(result([p]).remaining?.value,3);
 assert.equal(result([p],'2026-12-07').remaining?.current,false);
 const conflict=row('proposal',{plannedFiscalYear:2028,availableFundingAmount:100,availableFundingAsOf:today,availableFundingBasis:'Different reported balance'});
 assert.equal(result([p,conflict]).funding,undefined);assert.equal(result([p,conflict]).outcome,'replacement-research');
 assert.equal(result([row('proposal',{plannedFiscalYear:2028,packageAmount:10000})]).remaining,undefined);
 assert.deepEqual(qualifyProviderOpportunities([],today),[]);
});
test('real provider examples and exact transaction linking',()=>{
 const get=(key:string)=>findProviderEvidenceByConfirmedKeys([key])!;
 const brown=get('FDID:TX:BV701'),brownQ=qualifyProviderOpportunities(brown.equipment??[],today);
 assert.ok(brownQ.some(q=>q.projectId==='brownsville-commission-2026-12-01-lp35'&&q.outcome==='restricted-purchasing'));
 assert.equal(exactProjectTransactions(brown,'brownsville-commission-2026-12-01-lp35').length,2);
 const boca=get('STATE-EMS:FL:license:5003');
 assert.ok(qualifyProviderOpportunities(boca.equipment??[],today).some(q=>q.projectId==='boca-cip-1250322'&&q.outcome==='future-capital'&&q.remaining===undefined));
 const north=get('FDID:FL:10132');
 assert.ok(qualifyProviderOpportunities(north.equipment??[],today).some(q=>q.projectId==='north-lauderdale-fy2028-fire-lifepacks'&&q.outcome==='future-capital'));
 const ny=get('FDID:NY:31000');
 assert.ok(qualifyProviderOpportunities(ny.equipment??[],today).some(q=>q.projectId==='nyc-pin-05726W0030001'&&q.outcome==='restricted-purchasing'));
});

test('capital planning windows require explicit scope, valid dates and unambiguous original versions before applying time',()=>{
 const period={plannedProjectStartsOn:'2027-01-01',plannedProjectEndsOn:'2027-06-30'};
 const proposal=row('proposal',period);
 const prior=row('proposal',{sourceRecordId:'older-plan',eventOn:'2025-01-01',plannedProjectStartsOn:'2025-01-01',plannedProjectEndsOn:'2025-12-31'});
 assert.equal(result([proposal]).outcome,'future-capital');
 assert.deepEqual(result([proposal]).plannedPeriod,{kind:'period',startsOn:'2027-01-01',endsOn:'2027-06-30'});
 assert.equal(result([proposal,prior]).outcome,'replacement-research');
 assert.ok(result([proposal,prior]).limitations.some(l=>l.includes('capital planning windows')));
 assert.equal(result([proposal,row('proposal',{sourceRecordId:'incomplete',plannedProjectStartsOn:'2027-01-01'})]).outcome,'replacement-research');
 assert.equal(result([row('proposal',{...period,scopeId:undefined})]).outcome,'replacement-research');
 assert.equal(result([proposal],'2027-06-30').outcome,'replacement-research');
 assert.deepEqual(result([row('proposal',{plannedFiscalYear:2028})]).plannedPeriod,{kind:'fiscal-year',year:2028});
});


test('Boca CIP editions are one capital project, one funding record and no confirmed purchasing authorization or balance',()=>{
 const e=findProviderEvidenceByConfirmedKeys(['STATE-EMS:FL:license:5003'])!;
 const projectId='boca-cip-1250322';
 const observations=e.equipment!.filter(r=>r.assetContext?.capitalProject?.projectId===projectId);
 assert.equal(observations.length,2);
 assert.deepEqual(observations.map(r=>r.assetContext!.capitalProject!.stage),['proposal','proposal']);
 const approved=observations.find(r=>r.assetContext!.capitalProject!.sourceRecordId==='FY2027-approved-P01-1250322')!;
 assert.equal(approved.source.date,'2026-10-01');
 assert.equal(approved.assetContext!.capitalProject!.fundingStatus,'budget-identified');
 assert.equal(approved.assetContext!.capitalProject!.packageAmount,1825000);
 assert.equal(approved.quantity,undefined);
 assert.equal(approved.acquiredOn,undefined);
 assert.equal(approved.warrantyEnds,undefined);
 const funding=e.funding!.filter(r=>r.transactionId===projectId);
 assert.equal(funding.length,1);
 assert.equal(funding[0].status,'Approved');
 assert.equal(funding[0].amount,1825000);
 assert.deepEqual(funding[0].previousReports!.map(r=>r.amount),[1750000,1825000]);
 const qualification=qualifyProviderOpportunities(e.equipment!,'2026-12-13').filter(q=>q.projectId===projectId);
 assert.equal(qualification.length,1);
 assert.equal(qualification[0].outcome,'future-capital');
 assert.equal(qualification[0].funding,undefined);
 assert.equal(qualification[0].remaining,undefined);
 assert.equal(qualification[0].deadline,undefined);
 assert.equal(qualification[0].noticeEvidence,undefined);
 assert.ok(!e.procurement?.some(r=>r.transactionId===projectId));
});


test('retained interstate purchasing documents preserve planned scope and do not manufacture current procurement or inventory',()=>{
 const warwick=findProviderEvidenceByConfirmedKeys(['FDID:RI:03500'])!;
 const projectId='warwick-bid-2025-508';
 const requested=warwick.equipment!.find(r=>r.assetContext?.capitalProject?.projectId===projectId)!;
 assert.equal(requested.status,'Proposed purchase');
 assert.equal(requested.quantity,2);
 assert.equal(requested.assetContext!.quantityBasis,'requested');
 assert.equal(requested.assetContext!.capitalProject!.packageAmount,6018.98);
 assert.equal(requested.assetContext!.capitalProject!.procurementMethod,'cooperative');
 assert.equal(requested.assetContext!.capitalProject!.purpose,'acquisition');
 assert.equal(requested.assetContext!.capitalProject!.noticeDeadline,undefined);
 assert.equal(requested.assetContext!.allocations,undefined);
 const warwickQualification=qualifyProviderOpportunities(warwick.equipment!,'2026-12-13').find(q=>q.projectId===projectId)!;
 assert.equal(warwickQualification.outcome,'restricted-purchasing');
 assert.equal(warwickQualification.funding,undefined);
 assert.equal(warwickQualification.deadline,undefined);
 const ouray=findProviderEvidenceByConfirmedKeys(['NPI:1457336489'])!;
 const ourayProject='ouray-2026-emts-newsflash-945';
 const planned=ouray.equipment!.filter(r=>r.assetContext?.capitalProject?.projectId===ourayProject);
 assert.deepEqual(planned.map(r=>[r.category,r.quantity,r.assetContext!.quantityBasis]).sort(),[['cpr',2,'requested'],['monitor',3,'requested']]);
 assert.ok(planned.every(r=>r.status==='Proposed purchase'&&r.assetContext!.allocations===undefined&&r.acquiredOn===undefined&&r.assetContext!.capitalProject!.availableFundingAmount===undefined));
 assert.ok(planned.find(r=>r.category==='monitor')!.assetContext!.events!.some(e=>e.kind==='replacement-proposed'));
 assert.equal(planned.find(r=>r.category==='cpr')!.assetContext!.capitalProject!.purpose,'acquisition');
 assert.equal(ouray.funding!.filter(r=>r.transactionId===ourayProject).length,1);
 const q=qualifyProviderOpportunities(ouray.equipment!,'2026-12-13').filter(q=>q.projectId===ourayProject);
 assert.equal(q.length,2);
 assert.ok(q.every(r=>r.outcome==='replacement-research'&&r.funding===undefined&&r.deadline===undefined));
});

test('ATLAS historical notice and funds retain linkage but are not current opportunities',()=>{
 const day='2026-12-15';
 const fdny=findProviderEvidenceByConfirmedKeys(['FDID:NY:31000'])!;
 const n=qualifyProviderOpportunities(fdny.equipment??[],day).find(q=>q.projectId==='nyc-pin-05727Y0677')!;
 assert.ok(n);assert.notEqual(n.outcome,'active-competitive');assert.equal(n.noticeEvidence,undefined);
 const history=exactProjectTransactions(fdny,'nyc-pin-05727Y0677');
 assert.equal(history.length,1);assert.equal(history[0].status,'Requested');
 const elgin=findProviderEvidenceByConfirmedKeys(['FDID:IL:KA191'])!;
 const q=qualifyProviderOpportunities(elgin.equipment??[],day).find(q=>q.projectId==='elgin-aed-replacement-289199-2025')!;
 assert.equal(q.funding?.value,40000);assert.equal(q.funding?.current,false);
 const approval=exactProjectTransactions(elgin,'elgin-aed-replacement-289199-2025');
 assert.equal(approval.length,1);assert.equal(approval[0].amount,35151);
 assert.notEqual(q.outcome,'active-competitive');
});
