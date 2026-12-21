import {providerStationDirectories} from './reconcileProviderEvidence';
import {retainedMunicipalPurchasingRows} from './retainedMunicipalPurchasing';
import {commercialProviderPlan,commercialActionText} from './commercialTerritoryPlanning';
import {qualificationText} from './opportunityQualification';
import {authorityLinkText,providerAuthorityLinks} from './procurementAuthorityInventory';
import {purchasingLifecycleFacts} from './purchasingLifecycleResolution';
import {capitalProjectFacts} from './equipmentCapitalPlanning';
import {equipmentQuantityLabel} from './equipmentAssetLifecycle';
import type { RegistryIdentity } from './registryAccountLink';
import type { ProviderEvidence, ProviderEvidenceSource } from '../data/providerProfileEvidence';
import { formatProviderMetric, providerCurrency } from './providerCardIntelligence';
import { providerContactReviewText, providerContactCorroboration } from './professionalContacts';

export type DiscoveryFact = { topic:string; detail:string; source:ProviderEvidenceSource; commercialBasis?:'qualification' };
export function discoveryFacts(e?:ProviderEvidence, identity?:RegistryIdentity,now=Date.now()):DiscoveryFact[] {

  const facts:DiscoveryFact[]=[];
  function add(topic:string, detail:string, source:ProviderEvidenceSource, commercialBasis?:'qualification') { facts.push({topic,detail,source,...(commercialBasis?{commercialBasis}:{})}); }
  if (identity) add('Registry',[identity.name,identity.identifier,identity.serviceLevel,identity.address,identity.city,identity.stateCode].filter(Boolean).join(' · '),{label:identity.sourceAuthority || identity.sourceName,date:identity.sourceDate || 'Source date unreported',url:identity.sourceUrl});
  if (!e) return facts;
  for(const l of providerAuthorityLinks(e))add('Purchasing authority',authorityLinkText(l),l.source);
  for(const fact of purchasingLifecycleFacts(e))add('Purchasing lifecycle',fact.detail,fact.source);
  for(const row of retainedMunicipalPurchasingRows(e)){
    for(const source of row.sources)add('Original purchasing source context',[row.recordType,row.status,row.transactionId,row.eventDate,row.manufacturer,row.model,row.supplier,String(row.quantity),providerCurrency.format(row.amount),row.amountBasis,row.details,row.hold,row.limitations,'Existing project '+row.linkedProjectId,'Historical context only; not an additional purchase or opportunity.'].join(' · '),source);
  }
  const day=new Date(now).toISOString().slice(0,10);
  for(const action of commercialProviderPlan(e.equipment??[],day,'all',now))for(const source of action.q.sources.slice(0,1))add('Capital planning',commercialActionText(action,now)+' · '+qualificationText(action.q),source,'qualification');
  for(const project of capitalProjectFacts(e.equipment??[],day,now))add('Capital planning',project.detail,project.source);
  for (const r of e.equipment ?? []) add('Equipment', [r.manufacturer,r.model ?? r.category,r.status,equipmentQuantityLabel(r),r.deployment,r.supplier && 'Supplier '+r.supplier,r.lastPurchasedOn && 'Purchased '+r.lastPurchasedOn,r.details].filter(Boolean).join(' · '),r.source);
  for (const r of e.funding ?? []) add('Funding',[r.title,r.status,r.amount!=null && providerCurrency.format(r.amount),r.spendBy && 'Spend by '+r.spendBy,r.basis].filter(Boolean).join(' · '),r.source);
  for (const r of e.contacts ?? []) {
    const corroboration=providerContactCorroboration(r);
    add('People',[r.name,r.role,r.phone,r.email,providerContactReviewText(r),corroboration && 'Retained corroborating directory: '+corroboration.url].filter(Boolean).join(' · '),r.source);
  }
  for (const [topic,metrics] of [['Quality',e.quality],['Operations',e.operations],['Billing',e.billing],['Payer mix',e.payerMix],['Denials',e.billingDenials]] as const)
    for (const r of metrics ?? []) add(topic,[r.label,formatProviderMetric(r),r.reportingPeriod,r.context].filter(Boolean).join(' · '),r.source);
  for (const r of e.accountContext ?? []) add(r.area,r.title+' · '+r.detail,r.source);
  for(const directory of providerStationDirectories(e)){
    if(directory.visitContact){
      const r=directory.visitContact;
      add('Stations',['Directory visit contact',r.role,r.name,r.phone,r.email].filter(Boolean).join(' · '),r.source);
    }
    for(const r of directory.stations){
      add('Stations',['Station '+r.number,r.name,r.category,r.address,r.apparatus,r.activity&&'Reported station activity '+r.activity.period+': EMS calls '+r.activity.emsCalls+'; primary calls '+r.activity.primaryCalls+'; responses with valid enroute time '+r.activity.responses].filter(Boolean).join(' · '),directory.source);
      if(r.contact){
        const c=r.contact;
        add('Stations',['Station '+r.number,r.name,'Published station contact',c.role,c.name,c.phone,c.email].filter(Boolean).join(' · '),c.source);
      }
    }
  }
  const date=(f:DiscoveryFact)=>f.source.date.match(/\d{4}(?:-\d{2}){0,2}/)?.[0] ?? '';
  return facts.sort((a,b)=>date(b).localeCompare(date(a)));
}
