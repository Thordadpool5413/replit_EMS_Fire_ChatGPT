import test from 'node:test';
import assert from 'node:assert/strict';
import {providerProfileEvidence,findProviderEvidenceByConfirmedKeys,type ProviderEvidence} from '../data/providerProfileEvidence';
import {providerAuthorityLinks,authorityCoverage,reviewedAuthorityBindings,stateAuthorityInventory} from './procurementAuthorityInventory';
import {reconcilePurchasingLifecycle} from './purchasingLifecycleResolution';
import {resolveMonitoredLifecycle,type MonitoringMatch} from './procurementLifecycleMonitoring';
import {resolveLocalDocument} from './localProcurementResolution';
import {feedSourceUrl} from './recurringDiscoveryContract';
const date='2026-12-06',get=(key:string)=>findProviderEvidenceByConfirmedKeys([key])!;
test('state directory coverage is separate from exact historical authority relationships',()=>{
 const coverage=authorityCoverage(providerProfileEvidence);
 assert.equal(coverage.states.length,51);assert.equal(coverage.states.reduce((n,s)=>n+s.portalEntries,0),138);
 assert.equal(reviewedAuthorityBindings.length,32);
 assert.ok(providerAuthorityLinks(get('FDID:CA:07090')).some(l=>l.role==='authorized-executing-role'));
 assert.ok(stateAuthorityInventory('AK').portals.every(p=>p.classification==='navigation-only'));
 assert.equal(stateAuthorityInventory('AK').registeredBindings.length,0);
 const durham=providerAuthorityLinks(get('NPI:1437159613'));
 assert.ok(durham.some(l=>l.authorityId==='durham-bocc'&&l.projectId==='durham-county-26-0145'));
 assert.ok(durham.every(l=>l.currentDelegationVerified===false));
 const merced=providerAuthorityLinks(get('FDID:CA:24030'));
 assert.ok(merced.some(l=>l.authorityId==='sourcewell'&&l.role==='cooperative-vehicle'));
 const ny=providerAuthorityLinks(get('FDID:NY:31000'));
 assert.ok(ny.some(l=>l.authorityId==='nyc-dcas'&&l.role==='contracting-office'));
 const original=get('FDID:CA:24030');
 assert.equal(providerAuthorityLinks({...original,registryKey:'FDID:CA:99999'}).length,0);
 assert.equal(providerAuthorityLinks({...original,equipment:[],procurement:original.procurement?.map(p=>({...p,source:{...p.source,url:'https://example.gov/wrong'}}))}).length,0);
});
test('exact transactions preserve authorization, award, expenditure, payment and product scope separately',()=>{
 const c=reconcilePurchasingLifecycle(get('FDID:IL:CS931'),date).find(p=>p.projectId==='chicago-243444')!;
 assert.ok(c.transactionStages.includes('award'));assert.ok(c.transactionStages.includes('contract-payment-reported'));
 assert.equal(c.events.filter(e=>e.stage==='contract-payment-reported').length,3);
 assert.ok(c.events.every(e=>e.relation==='transaction-only'));assert.equal(c.scopes.length,0);
 const flagler=reconcilePurchasingLifecycle(get('FDID:FL:61091'),date).find(p=>p.projectId==='flagler-2026-public-aed-program')!;
 assert.ok(flagler.relatedStages.includes('deployed'));assert.ok(flagler.scopes.every(s=>s.unresolved.includes('Deployment or installation')));
 const d=reconcilePurchasingLifecycle(get('NPI:1437159613'),date).find(p=>p.projectId==='durham-county-26-0145')!;
 assert.equal(d.scopes.length,2);assert.ok(d.scopes.every(s=>s.unresolved.includes('Issued purchase order')));
 const ny=reconcilePurchasingLifecycle(get('FDID:NY:31000'),date);
 assert.ok(ny.find(p=>p.projectId==='nyc-pin-85726B0014001')?.transactionStages.includes('award'));
 assert.ok(ny.find(p=>p.projectId==='nyc-pin-05727Y0677')?.transactionStages.includes('intent-to-negotiate'));
 assert.deepEqual(reconcilePurchasingLifecycle(undefined,date),[]);
 const unrelated:ProviderEvidence={...get('FDID:IL:CS931'),registryKey:'FDID:IL:OTHER'};
 assert.ok(reconcilePurchasingLifecycle(unrelated,date).every(p=>!p.transactionStages.includes('contract-payment-reported')));
});
test('preserves exact payment evidence independently and requires exact scope for funding context',()=>{
 const {registryKey,registryName,funding}=get('FDID:IL:CS931');
 const payments=funding?.filter(row=>row.transactionId==='chicago-243444'&&row.status==='Reported expenditure');
 const subjects={registryKey,registryName,funding:payments};
 const [payment]=reconcilePurchasingLifecycle(subjects,date);
 assert.equal(payment.projectId,'chicago-243444');
 assert.equal(payment.events.filter(event=>event.stage==='contract-payment-reported').length,3);
 assert.deepEqual(payment.transactionStages,['reported-expenditure','contract-payment-reported']);
 assert.deepEqual(reconcilePurchasingLifecycle({...subjects,registryKey:'FDID:IL:OTHER'},date),[]);

 const flagler=get('FDID:FL:61091');
 const program=flagler.equipment?.find(row=>row.assetContext?.capitalProject?.relationship==='program-context');
 assert.ok(program?.assetContext?.capitalProject);
 const [context]=reconcilePurchasingLifecycle({
  registryKey:flagler.registryKey,registryName:flagler.registryName,equipment:[program],
  funding:[{transactionId:program.assetContext.capitalProject.projectId,title:'Reported funding',status:'Awarded',basis:'Program funding only',source:program.source}]
 },date);
 assert.deepEqual(context.transactionStages,[]);
 assert.ok(context.relatedStages.includes('deployed'));
});
test('recent historical record matches do not qualify bids; stale, changed and reference-only records require review',()=>{
 const time=date+'T12:00:00.000Z';
 const match:MonitoringMatch={providerKey:'FDID:NY:31000',reference:'05726W0030001',label:'AED award',relation:'same-native-record',sourceState:'recent-sample',baselineUrl:'https://a856-cityrecord.nyc.gov/RequestDetail/20251218027',item:{candidate:{source:'nyc-city-record',nativeId:'20251218027',recordNumber:'05726W0030001',organization:'Fire Department',state:'NY',kind:'municipal-award',title:'AED bundles',amount:122991,fiscalYear:null,publishedDay:'2025-12-26',periodStart:null,periodEnd:null,deadlineLocal:null,vendor:'Wingglee LLC',sourceUrl:feedSourceUrl('nyc-city-record','20251218027')},scopes:['nyc-cardiac'],firstSeen:time,lastSeen:time,lastChanged:time,event:'baseline'}};
 assert.equal(resolveMonitoredLifecycle(match).resolution,'historical-metadata-match');
 assert.equal(resolveMonitoredLifecycle({...match,item:{...match.item,event:'changed'}}).resolution,'revision-review');
 assert.equal(resolveMonitoredLifecycle({...match,sourceState:'partial-or-stale'}).resolution,'stale-or-partial');
 assert.equal(resolveMonitoredLifecycle({...match,relation:'same-reference-review'}).resolution,'reference-only');
 assert.equal(resolveLocalDocument(undefined).state,'unavailable');
});
