import React from 'react';
import {safeSourceUrl} from '../../services/factReviewStore';
import {useQuery} from '@tanstack/react-query';
import {mergeReportedCredentialServices,type ProviderServiceClassification} from '../../services/providerServiceClassification';
import type {ProviderProfileRef} from '../../navigation/providerProfileUrl';
import {departmentProfile} from '../../services/departmentIdentity';
import {officialIndex} from '../../services/supplementalPublicEvidence';

/** Shared source-reported service classification for overview and functional operations. */
type Props={service:ProviderServiceClassification;compact?:boolean;record?:ProviderProfileRef|null};
export function ProviderServiceClassificationView({service,compact=false,record}:Props){
  const ref=record&&departmentProfile(record);
  return ref?.state==='MO'?<MissouriCredentialClassification service={service} compact={compact} record={ref}/>:<ClassificationContent service={service} compact={compact}/>;
}
function MissouriCredentialClassification({service,compact,record}:{service:ProviderServiceClassification;compact:boolean;record:ProviderProfileRef}){
  const query=useQuery({queryKey:['official-eligibility',record.state],staleTime:15*60000,queryFn:()=>officialIndex(record.state)});
  const entry=query.data?.byProfile[record.source+'/'+record.id];
  const effective=entry&&query.data?mergeReportedCredentialServices(service,entry.credentials,query.data.credentialObservedOn):service;
  return <ClassificationContent service={effective} compact={compact} credentialState={query.isError?'Missouri credential snapshot unavailable; other reported classifications remain visible.':query.isPending?'Checking retained Missouri credential evidence…':undefined}/>;
}
function ClassificationContent({service,compact,credentialState}:{service:ProviderServiceClassification;compact:boolean;credentialState?:string}){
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
    {credentialState&&<p className="w-full text-xs" role="status">{credentialState}</p>}
    <details className="w-full text-xs"><summary>Service classification sources</summary>
      {service.observations.length?service.observations.map((o,i)=>{
        const url=safeSourceUrl(o.url);
        return <p key={i} className="break-words">{o.original} · {o.source}{o.date?' · '+o.date:''}{o.credentialId?' · Credential '+o.credentialId:''}{o.credentialScope?' · Reported scope '+o.credentialScope:''}{o.issued?' · Issued '+o.issued:''}{o.expires?' · Term ends '+o.expires:''}{o.credentialStatus?' · Reported status '+o.credentialStatus:''}{url&&<> · <a className="pr-source-link" href={url} target="_blank" rel="noreferrer">Source</a></>}</p>;
      }):<p>No recognized clinical or transport designation in the loaded sources.</p>}
      <p>Clinical and transport levels are independent summaries. Only the original source designation establishes a reported pairing. Reported capability or credential, not independent confirmation of active authority or equipment inventory. Missouri Ground Ambulance is a reported transport designation; EMRA alone establishes neither clinical level nor transport status.</p>
    </details>
  </Container>;
}
