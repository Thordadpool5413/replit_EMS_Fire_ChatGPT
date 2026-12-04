import React from 'react';
import type {ProviderEvidence} from '../../data/providerProfileEvidence';
import {providerTransactionRelationships,equipmentRelationshipContext} from '../../services/providerTransactionRelationships';
import {ProviderSourceLink} from './ProviderSourceLink';
import {providerCurrency} from '../../services/providerCardIntelligence';

export function ProviderTransactionRelationships({evidence}:{evidence?:ProviderEvidence}){
 const transactions=providerTransactionRelationships(evidence);
 const context=equipmentRelationshipContext(evidence);
 if(!transactions.length&&!context.observations.length)return null;
 return <section className="pr-panel" aria-label="Equipment and transaction relationships">
  <h2>Equipment and transaction relationships</h2>
  <p className="pr-muted">Only exact reported transaction references are joined. Approvals, ceilings, awards and payments remain separate; no amounts are added together. An equipment observation or station directory does not establish installed inventory.</p>
  {!!context.categories.length&&<p>Evidence priority: {context.priorityDecision.label}. This is the existing portfolio category ordering, not a predicted sales probability. Supported by {context.priorityDecision.supportingObservations.length} source observations.</p>}
  {!!context.observations.length&&<details><summary>Equipment deployment evidence ({context.observations.length})</summary>
   <p>{context.stations.length} source station directory editions; no station assignment is inferred.</p>
   <ul>{context.observations.map((row,i)=><li key={i}><strong>{[row.manufacturer??row.brand,row.model].filter(Boolean).join(' ')||row.category}</strong> · {row.status}
    <p>{row.deployment||'Deployment location not explicitly reported'}</p>
    {context.sourceContext[i].relatedTransactionIds.length>0&&<p>Same document as transaction {context.sourceContext[i].relatedTransactionIds.join(', ')}; item-level transaction relationship not established.</p>}
    <ProviderSourceLink source={row.source}/></li>)}</ul>
  </details>}
  {transactions.map(t=><details key={t.transactionId} data-transaction-id={t.transactionId}><summary>Transaction {t.transactionId} · {t.procurement.length+t.funding.length} source observations</summary>
   <ul>{t.procurement.map((r,i)=><li key={'p'+i}>{r.eventDate} · {r.status} · {r.title} · {r.amountBasis} {providerCurrency.format(r.amount)}<ProviderSourceLink source={r.source}/></li>)}
   {t.funding.map((r,i)=><li key={'f'+i}>{r.source.date} · {r.status} · {r.title}{r.amount!==undefined&&' · '+providerCurrency.format(r.amount)}<ProviderSourceLink source={r.source}/></li>)}</ul>
  </details>)}
 </section>;
}
