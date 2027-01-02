import type {ProviderEquipmentEvidence,ProviderEvidenceSource} from '../data/providerProfileEvidence';
import type {PurchasingLifecycle} from './purchasingLifecycleResolution';
import {assetScopeLabels,equipmentAssetScope} from './equipmentAssetLifecycle';

type Step={stage:string;date:string;source:ProviderEvidenceSource;record:string};
export type PurchaseTrail={title:string;status:string;ask:string;steps:Step[]};
const labels:Record<string,string>={
  ordered:'Order', 'purchase-order':'Purchase order', received:'Receipt',paid:'Payment',
  installed:'Installation',deployed:'Deployment','in-service':'In service',allocated:'Allocation',
  'contract-payment-reported':'Contract payment', 'intent-to-negotiate':'Intent to negotiate',
};
const placement=['installed','deployed','in-service'];
const order=['ordered','purchase-order'];
const readable=(s:string)=>labels[s]??s.replaceAll('-',' ');
function trail(title:string,steps:Step[],boundary?:string):PurchaseTrail {
  const has=(...kinds:string[])=>steps.some(s=>kinds.includes(s.stage));
  const result=(status:string,ask:string)=>({title,status,ask,steps:steps.map(s=>({...s,stage:readable(s.stage)}))});
  if(boundary)return result(boundary,'Which original order and line item identify the equipment, receiving site and assigned units?');
  if(has('cancelled')&&has(...placement))return result('Conflicting project records','Which equipment was deployed and which line was cancelled?');
  if(has('cancelled'))return result('Cancellation on file','Which record confirms the final disposition of this project?');
  // Only compare non-overlapping periods. Never convert year-only evidence into a day.
  const rank=(s:string)=>order.includes(s)?1:s==='received'?2:placement.includes(s)?3:0;
  if(steps.some(a=>steps.some(b=>rank(a.stage)>0&&rank(a.stage)<rank(b.stage)&&
    a.date.slice(0,Math.min(a.date.length,b.date.length))>b.date.slice(0,Math.min(a.date.length,b.date.length)))))
    return result('Check event dates','Can purchasing reconcile the order, receipt and installation dates against the original documents?');
  if(has(...placement))return result('Dated use or deployment','Which serial numbers remain at this location, and who maintains them today?');
  if(has('received'))return result('Receipt documented','Which serial numbers went into service, where and on what date?');
  if(has(...order))return result('Order documented','Can we match this order to a signed receiving record by line item and quantity?');
  if(has('allocated'))return result('Allocation documented','Which devices were installed at the assigned sites?');
  if(has('paid'))return result('Payment documented','Can we match the payment to the purchase order and receiving record?');
  return result('Project record','Was a purchase order issued for this equipment?');
}

// Call only with one provider's reviewed evidence. Transaction and program
// context never supply missing product stages. Unkeyed observations stay separate.
export function purchaseTrails(projects:PurchasingLifecycle[],assets:ProviderEquipmentEvidence[],device:(a:ProviderEquipmentEvidence)=>string){
  const out:PurchaseTrail[]=[];
  for(const project of projects){
    const groups=new Map<string,typeof project.events>();
    for(const event of project.events){
      const key=JSON.stringify([event.relation,event.category,event.scopeId,
        event.relation==='exact-product'&&event.scopeId?.trim()?null:event.recordId]);
      const rows=groups.get(key)??[];
      rows.push(event);
      groups.set(key,rows);
    }
    for(const rows of groups.values()){
      const first=rows[0];
      const scope=project.scopes.find(s=>s.category===first.category);
      const boundary=first.relation==='transaction-only'?'Transaction only':
        first.relation==='program-context'?'Related program only':
        !first.scopeId?.trim()||first.relation!=='exact-product'?'Confirm the line item':
        scope?.state==='conflicting-evidence'?'Conflicting project records':undefined;
      const title=[project.projectId,first.category,first.scopeId].filter(Boolean).join(' · ');
      out.push(trail(title,rows.map(r=>({stage:r.stage,date:r.date,source:r.source,record:r.recordId})),boundary));
    }
  }
  const today=new Date().toISOString().slice(0,10);
  function retainedDate(date:string){
    if(!/^\d{4}(-(?:0[1-9]|1[0-2])(-\d{2})?)?$/.test(date))return false;
    if(date.length<10)return date<today.slice(0,date.length);
    const time=Date.parse(date);
    return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===date&&date<=today;
  }
  for(const a of assets){
    if(a.assetContext?.capitalProject)continue;
    const steps=(a.assetContext?.events??[]).filter(e=>[...placement,...order,'received','paid','allocated'].includes(e.kind)&&retainedDate(e.date))
      .map(e=>({stage:e.kind,date:e.date,record:e.note,source:a.source}));
    if(steps.length)out.push(trail(device(a)+' · '+assetScopeLabels[equipmentAssetScope(a)],steps));
  }
  return out;
}
