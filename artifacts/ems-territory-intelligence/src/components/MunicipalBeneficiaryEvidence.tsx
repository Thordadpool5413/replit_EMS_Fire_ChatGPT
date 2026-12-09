import React from 'react';
import {municipalBeneficiaryReviews} from '../services/municipalBeneficiaryEvidence';
import type {FederalGrantArchiveRow} from '../services/retainedFederalGrantArchive';
export function MunicipalBeneficiaryEvidence({rows}:{rows:readonly FederalGrantArchiveRow[]}){
 const reviews=municipalBeneficiaryReviews(rows);
 if(!reviews.length)return null;
 return <section className="space-y-2 min-w-0 break-words" data-testid="municipal-beneficiary-evidence">
  <h4>Municipal beneficiary and purchasing context</h4>
  <p className="text-xs">Corroborated program research, not a verified award-specific equipment allocation or provider assignment. Neither a legal recipient nor a named beneficiary establishes current purchasing authority or an open opportunity.</p>
  {reviews.map(r=><article key={r.nativeTransactionKey} className="border-t pt-2" data-beneficiary-native-record={r.nativeTransactionKey}>
    <p><strong>Legal recipient:</strong> {r.recipientName} · UEI {r.recipientUei} · {r.awardNumber}</p>
    <p><strong>Reported purpose:</strong> {r.purpose}</p>
    <p>{r.matchBasis}</p>
    <p><strong>Commercial disposition:</strong> {r.commercialStatus.replaceAll('_',' ')}. No active opportunity authorized.</p>
    <ul>{r.reportedBeneficiaries.map(b=><li key={b.name}><strong>{b.name}</strong> · {b.role} · Exact award beneficiary unverified. {b.allocation&&<>Reported allocation {b.allocation.amount.toLocaleString('en-US',{style:'currency',currency:'USD'})}: {b.allocation.basis}; payment not verified.</>}</li>)}</ul>
    <p>Actual end user, delivery, current authority and remaining funds require separate evidence.</p>
    <ul>{r.decisionSources.map((url,i)=><li key={url}><a href={url} target="_blank" rel="noreferrer">Original municipal evidence {i+1}</a></li>)}</ul>
  </article>)}
 </section>;
}
