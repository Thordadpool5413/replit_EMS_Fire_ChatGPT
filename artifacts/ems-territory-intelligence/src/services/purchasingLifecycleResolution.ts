import type {ProviderEvidence,ProviderEvidenceSource} from '../data/providerProfileEvidence';
import {buildCapitalProjects} from './equipmentCapitalPlanning';
import {uniqueObservations} from './reconcileProviderEvidence';
import {providerAuthorityLinks} from './procurementAuthorityInventory';
export type LifecycleEvent={projectId:string;category:string|null;scopeId:string|null;relation:'exact-product'|'project-category'|'transaction-only'|'program-context';stage:string;recordId:string;date:string;source:ProviderEvidenceSource;detail:string;amount?:number;quantity?:number};
const day=(x:string)=>/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
function available(date:string,asOf:string){
 if(day(date))return date<=asOf;
 const m=date.match(/^(?:CY|FY)?(\d{4})(?:-(0[1-9]|1[0-2]))?$/);
 if(m)return m[1]+(m[2]?'-'+m[2]:'-12')<asOf.slice(0,7);
 const through=date.match(/^through (\d{4}-\d{2}-\d{2})$/);return !!through&&day(through[1])&&through[1]<=asOf;
}
function sourceOK(s:ProviderEvidenceSource){try{const u=new URL(s.url);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
// These original municipal notices are retained in funding records even though
// they directly document a procurement stage.
const reviewedNycNotices:Record<string,{url:string;date:string;status:string;stage:string}>={
 'nyc-pin-05726S0005001':{url:'https://a856-cityrecord.nyc.gov/RequestDetail/20260610056',date:'2026-06-16',status:'Awarded',stage:'award'},
 'nyc-pin-85726B0014001':{url:'https://a856-cityrecord.nyc.gov/RequestDetail/20261008007',date:'2026-10-15',status:'Awarded',stage:'award'},
 'nyc-pin-05727Y0677':{url:'https://a856-cityrecord.nyc.gov/RequestDetail/20261112022',date:'2026-11-19',status:'Requested',stage:'intent-to-negotiate'}
};
export function reconcilePurchasingLifecycle(e:ProviderEvidence|undefined,asOf=new Date().toISOString().slice(0,10)){
 if(!day(asOf))throw Error('Invalid lifecycle evaluation date');
 if(!e)return [];
 const events:LifecycleEvent[]=[];
 const projectRows=buildCapitalProjects(e.equipment??[],asOf);
 for(const p of projectRows)for(const o of p.observations){
  const x=o.project,r=o.equipment;
  if(!sourceOK(r.source)||!available(x.eventOn,asOf)||!available(r.source.date,asOf))continue;
  const base={projectId:p.projectId,category:r.category,scopeId:x.scopeId??null,relation:x.relationship==='exact-project'?(x.scopeId?'exact-product' as const:'project-category' as const):'program-context' as const,recordId:x.sourceRecordId,source:r.source};
  events.push({...base,stage:x.stage,date:x.eventOn,detail:r.details,amount:x.packageAmount,quantity:r.quantity});
  if(x.documentKind&&['capital-plan','budget-amendment','addendum','purchase-order','status-check'].includes(x.documentKind))events.push({...base,stage:x.documentKind,date:x.eventOn,detail:x.limitation??r.details});
  for(const ev of r.assetContext?.events??[])if(available(ev.date,asOf))events.push({...base,stage:ev.kind,date:ev.date,detail:ev.note});
 }
 for(const x of e.procurement??[])if(x.transactionId?.trim()&&sourceOK(x.source)&&available(x.eventDate,asOf)&&available(x.source.date,asOf))events.push({projectId:x.transactionId,category:null,scopeId:null,relation:'transaction-only',stage:x.status==='Approved'?'authorization':'award',recordId:x.evidenceId,date:x.eventDate,source:x.source,detail:x.details,amount:x.amount});
 const purchasingProjects=new Set(events.filter(event=>event.relation!=='program-context').map(event=>event.projectId));
 for(const x of e.funding??[])if(x.transactionId?.trim()&&sourceOK(x.source)&&available(x.source.date,asOf)){
  const notice=reviewedNycNotices[x.transactionId];
  const nycStage=e.registryKey==='FDID:NY:31000'&&notice
   &&x.source.url===notice.url&&x.source.date===notice.date&&x.status===notice.status?notice.stage:undefined;
  const chicagoPayment=e.registryKey==='FDID:IL:CS931'
   &&x.transactionId==='chicago-243444'&&x.status==='Reported expenditure'
   &&x.source.url==='https://webapps1.chicago.gov/vcsearch/city/vendors/31286790H/contracts/243444/payments'
   &&['CY2024','CY2025','through 2026-10-15'].includes(x.source.date);
  const reviewedStage=chicagoPayment?'contract-payment-reported':nycStage;
  // A grant or other funding identifier can group funding revisions. It only
  // contributes purchasing context when it matches an independently supported project.
  if(!purchasingProjects.has(x.transactionId)&&!reviewedStage)continue;
  const stage=x.status==='Requested'?'funding-requested':x.status==='Approved'?'funding-approved':x.status==='Awarded'?'funding-awarded':x.status==='Reported expenditure'?'reported-expenditure':'funding-de-obligation';
  const event:LifecycleEvent={projectId:x.transactionId,category:null,scopeId:null,relation:'transaction-only',stage,recordId:x.evidenceId??x.transactionId+'|'+x.source.date+'|'+x.title,date:x.source.date,source:x.source,detail:x.basis,amount:x.amount};
  events.push(event);
  if(reviewedStage)events.push({...event,stage:reviewedStage});

 }
 const authorities=providerAuthorityLinks(e).filter(l=>available(l.source.date,asOf));
 return [...new Set(events.map(x=>x.projectId))].sort().map(projectId=>{
  const rows=uniqueObservations(events.filter(x=>x.projectId===projectId));
  const p=projectRows.find(x=>x.projectId===projectId);
  const scopes=p?.scopes.map(scope=>{
   const exact=rows.filter(x=>x.category===scope.category&&['exact-product','project-category'].includes(x.relation));
   const scopeIds=new Set(exact.map(x=>x.scopeId)),ambiguous=scopeIds.size>1;
   const stages=new Set(exact.map(x=>x.stage));
   return {...scope,ambiguous,documentedStages:[...stages].sort(),unresolved:ambiguous?['Resolve distinct native purchasing scopes before attributing completion']:[
    ...(!exact.length||scopeIds.has(null)?['Exact native purchasing line or quantity scope']:[]),
    ...(!stages.has('ordered')&&!stages.has('purchase-order')?['Issued purchase order']:[]),
    ...(!stages.has('received')?['Receiving record']:[]),
    ...(!stages.has('paid')?['Product-specific payment']:[]),
    ...(!stages.has('deployed')&&!stages.has('installed')?['Deployment or installation']:[])
   ]};
  })??[];
  const transaction=rows.filter(x=>x.relation==='transaction-only'),related=rows.filter(x=>x.relation==='program-context');
  const links=authorities.filter(x=>x.projectId===projectId);
  const nextAction=p?.nextAction??(transaction.some(x=>x.stage==='award'||x.stage==='authorization')?'Verify purchase scope, execution, delivery and current eligibility; do not treat this transaction as open competition.':'Resolve exact purchasing scope and authority; do not infer an acquisition from funding alone.');
  return {projectId,events:rows,scopes,transactionStages:[...new Set(transaction.map(x=>x.stage))],relatedStages:[...new Set(related.map(x=>x.stage))],authorities:links,nextAction,limitation:'Amounts and quantities describe independent reported stages. No sum, available balance, delivery or project closure inferred from funding or payment.'};
 });
}
export type PurchasingLifecycle=ReturnType<typeof reconcilePurchasingLifecycle>[number];
export function lifecycleText(p:PurchasingLifecycle){
 return [p.projectId,...p.scopes.map(s=>s.category+': '+s.label+'; unresolved '+(s.unresolved.join(', ')||'none listed')),p.transactionStages.length?'Transaction records: '+p.transactionStages.join(', '):'',p.relatedStages.length?'Related program evidence only: '+p.relatedStages.join(', '):'',...p.authorities.map(l=>l.name+' ('+l.role+')'),p.nextAction,p.limitation].filter(Boolean).join(' · ');
}
export function purchasingLifecycleFacts(e?:ProviderEvidence,asOf?:string){
 return reconcilePurchasingLifecycle(e,asOf).flatMap(p=>p.events.map(event=>({projectId:p.projectId,source:event.source,detail:lifecycleText(p)+' · '+event.relation+' · '+(event.category??'transaction')+' · '+event.stage+' · '+event.date+' · '+event.detail})));
}
