import React from 'react';
import {safeSourceUrl} from '../../services/factReviewStore';
import type {ProviderServiceClassification} from '../../services/providerServiceClassification';

/** Shared source-reported service classification for overview and functional operations. */
export function ProviderServiceClassificationView({service,compact=false}:{service:ProviderServiceClassification;compact?:boolean}){
  const Container=compact?'div':'section';
  return <Container className={compact?'flex flex-wrap items-center gap-x-2 gap-y-1 text-sm px-2 py-1':'pr-reported pr-capabilities min-w-0 break-words'} data-testid="provider-service-classification" aria-label="Source-reported provider service classification">
    {!compact&&<h3>Reported clinical and transport classifications</h3>}
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="font-medium">Clinical: {service.clinical.join(' / ')||'Unknown'}</span>
      <span>Transport: {service.transport.join(' / ')||'Unknown'}</span>
      {service.communityParamedicine&&<span>Community paramedicine reported</span>}
      {service.noMedicalReported&&<span>No medical services reported by NERIS</span>}
      {service.conflictingMedicalScope&&<span className="font-medium">Conflicting medical scope</span>}
    </div>
    <details className="w-full text-xs"><summary>Service classification sources</summary>
      {service.observations.length?service.observations.map((o,i)=>{
        const url=safeSourceUrl(o.url);
        return <p key={i} className="break-words">{o.original} · {o.source}{o.date?' · '+o.date:''}{o.credentialId?' · Credential '+o.credentialId:''}{o.issued?' · Issued '+o.issued:''}{o.expires?' · Term ends '+o.expires:''}{o.credentialStatus?' · Reported status '+o.credentialStatus:''}{url&&<> · <a className="pr-source-link" href={url} target="_blank" rel="noreferrer">Source</a></>}</p>;
      }):<p>No recognized clinical or transport designation in the loaded sources.</p>}
      <p>Clinical and transport levels are independent summaries. Only the original source designation establishes a reported pairing. Reported capability or credential, not independent confirmation of active authority or equipment inventory.</p>
    </details>
  </Container>;
}
