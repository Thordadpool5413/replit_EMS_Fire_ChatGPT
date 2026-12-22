import {directoryChecks,type DirectoryChecks} from '../../services/providerVerification';
import {rosterIdentity} from '../../services/rosterOperatingNames';
import React from 'react';
import {safeSourceUrl} from '../../services/factReviewStore';
import {useQuery} from '@tanstack/react-query';
import {mergeReportedCredentialServices,type ProviderServiceClassification} from '../../services/providerServiceClassification';
import type {ProviderProfileRef} from '../../navigation/providerProfileUrl';
import {departmentProfile} from '../../services/departmentIdentity';
import {officialIndex} from '../../services/supplementalPublicEvidence';
import {loadClassifiedProviderCatalog,exactDirectoryProvider} from '../../services/providerCatalog';

/** Shared source-reported service classification for overview and functional operations. */
type Props={service:ProviderServiceClassification;compact?:boolean;record?:ProviderProfileRef|null};
// Sources, overview and directory cards already have the canonical edition.
// Render the same match basis there without requesting the directory again.
export function PublishedClassification({service,compact=false,record}:Props){
 return <>
  <ClassificationContent service={service} compact={compact}/>
  {record&&service.observations.map(o=>rosterIdentity(record,o)).filter(Boolean).map(label=>
   <p className="text-sm break-words" data-testid="roster-operating-name" key={label}>{label}</p>)}
 </>;
}
export function ProviderServiceClassificationView({service,compact=false,record}:Props){
  const ref=record&&departmentProfile(record);
  return ref?<CanonicalClassification service={service} compact={compact} record={ref}/>:<ClassificationContent service={service} compact={compact}/>;
}
/** Every canonical profile uses the same complete classification as its
 * state/county directory and account preparation. Independently available local
 * evidence remains visible if the canonical edition cannot be retrieved. */
function CanonicalClassification({service,compact,record}:{service:ProviderServiceClassification;compact:boolean;record:ProviderProfileRef}){
 const query=useQuery({queryKey:['canonical-service-classification',record.state],staleTime:5*60000,queryFn:async()=>{
  const rows=await loadClassifiedProviderCatalog(record.state);
  if(rows.some(row=>!row.serviceClassification))throw Error('Canonical service classification unavailable');
  return rows;
 }});
 const provider=exactDirectoryProvider(query.data,record);
 const effective=provider?.serviceClassification;
 if(provider&&effective)return <>
  <PublishedClassification record={record} service={effective} compact={compact}/>
  <ProviderServiceQuestions checks={directoryChecks(provider)}/>
 </>;
 const credentialState=query.isPending?'Loading canonical service classification…':'Canonical service classification unavailable; only independently loaded source designations are shown.';
 const retry=query.isPending?undefined:()=>void query.refetch();
 return record.state==='MO'?<MissouriCredentialClassification service={service} compact={compact} record={record} canonicalState={credentialState} retry={retry}/>:<ClassificationContent service={service} compact={compact} credentialState={credentialState} partial retry={retry}/>;
}
function MissouriCredentialClassification({service,compact,record,canonicalState,retry}:{service:ProviderServiceClassification;compact:boolean;record:ProviderProfileRef;canonicalState:string;retry?:()=>void}){
  const query=useQuery({queryKey:['official-eligibility',record.state],staleTime:15*60000,queryFn:()=>officialIndex(record.state)});
  const entry=query.data?.byProfile[record.source+'/'+record.id];
  const effective=entry&&query.data?mergeReportedCredentialServices(service,entry.credentials,query.data.credentialObservedOn):service;
  return <ClassificationContent service={effective} compact={compact} partial retry={retry} credentialState={[canonicalState,query.isError?'Missouri credential snapshot unavailable; other reported classifications remain visible.':query.isPending?'Checking retained Missouri credential evidence…':''].filter(Boolean).join(' ')}/>;
}
function ClassificationContent({service,compact,credentialState,partial=false,retry}:{service:ProviderServiceClassification;compact:boolean;credentialState?:string;partial?:boolean;retry?:()=>void}){
  const Container=compact?'div':'section';
  return <Container className={compact?'flex flex-wrap items-center gap-x-2 gap-y-1 text-sm px-2 py-1':'pr-reported pr-capabilities min-w-0 break-words'} data-testid="provider-service-classification" aria-label="Source-reported provider service classification">
    {!compact&&<h3>Reported clinical and transport classifications</h3>}
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="font-medium">Clinical: {service.clinical.join(' / ')||(partial?'Not established in loaded sources':'Unknown')}</span>
      <span>Transport: {service.transport.join(' / ')||(partial?'Not established in loaded sources':'Unknown')}</span>
      {service.communityParamedicine&&<span>Community paramedicine reported</span>}
      {service.noMedicalReported&&<span>No medical services reported by NERIS</span>}
      {service.conflictingMedicalScope&&<span className="font-medium">Conflicting medical scope</span>}
    </div>
    {credentialState&&<p className="w-full text-xs" role="status">{credentialState} {retry&&<button type="button" onClick={retry}>Retry classification</button>}</p>}
    <details className="w-full text-xs"><summary>Service classification sources</summary>
      {service.observations.length?service.observations.map((o,i)=>{
        const url=safeSourceUrl(o.url),scopeUrl=o.scopeSourceUrl?safeSourceUrl(o.scopeSourceUrl):undefined;
        return <p key={i} className="break-words">{o.original} · {o.source}{o.date?' · '+o.date:''}{o.credentialId?' · '+(o.basis==='oh-roster-clinical-scope'?'Agency code ':'Credential ')+o.credentialId:''}{o.credentialScope?' · Reported scope '+o.credentialScope:''}{o.issued?' · Issued '+o.issued:''}{o.expires?' · Term ends '+o.expires:''}{o.credentialStatus?' · Reported status '+o.credentialStatus:''}{url&&<> · <a className="pr-source-link" href={url} target="_blank" rel="noreferrer">Source</a></>}{scopeUrl&&<> · <a className="pr-source-link" href={scopeUrl} target="_blank" rel="noreferrer">{o.basis==='oh-roster-clinical-scope'?'Clinical scope definition':o.basis==='ma-ambulance-license-scope'?'Ambulance license scope':'Registration scope'}</a></>}</p>;
      }):<p>No recognized clinical or transport designation in the loaded sources.</p>}
      <p>Clinical and transport levels are independent summaries. Only the original source designation establishes a reported pairing. Reported capability or credential, not independent confirmation of active authority or equipment inventory. Missouri Ground Ambulance is a reported transport designation; EMRA alone establishes neither clinical level nor transport status.</p>
      {service.observations.some(o=>o.basis==='oh-roster-clinical-scope')&&<p>Ohio EMS agency-list service levels are normalized using the state treatment-scope definitions. The original level is retained; this is not a license, transport designation or confirmation of current operating authority.</p>}
      {service.observations.some(o=>o.basis==='ma-ambulance-license-scope')&&<p>Massachusetts ambulance-license scope supports transport capability at the reported roster date. It does not establish actual transport activity, vehicle mode, exclusive service model or present operating authority.</p>}
      {service.observations.some(o=>o.basis==='ky-native-license')&&<p>Kentucky's dated licensing directory reports the permit level and service transport capability. These are source-reported designations, not confirmation of present authority, actual transport activity or exclusive service scope.</p>}
 {service.observations.some(o=>o.basis==='tx-provider-license')&&<p className="block">Texas EMS provider license on file. Confirm clinical level and transport separately.</p>}
      {service.observations.some(o=>o.basis==='tx-first-responder-registration')&&<p>Texas first-responder registration supports nontransport scope for that registration only; it does not rule out separate transport operations or establish an ALS/BLS level.</p>}
    </details>
  </Container>;
}

export function ProviderServiceQuestions({checks}:{checks:DirectoryChecks}){
 const lead=checks.review?.followUp;
 if(!lead&&!checks.items.length)return null;
 return <details className="min-w-0 break-words rounded-lg border border-current/20 px-3 py-1 text-sm" data-testid="service-account-questions">
  <summary className="cursor-pointer min-h-11 py-3 font-semibold">{lead?.title??'Service and location questions'}</summary>
  {lead&&<div className="pb-2"><p>{lead.question}</p><p>{lead.planning}</p></div>}
  {checks.items.map(item=><div key={item.id} className="border-t py-2">
   <strong>{item.label}</strong><p>{item.question}</p><p className="text-xs">{item.request}</p>
  </div>)}
  {!!checks.review?.basis.length&&<details><summary className="cursor-pointer min-h-11 py-2">Source records behind these questions</summary>
   {checks.review.basis.map((line,i)=><p key={i} className="pb-2">{line}</p>)}
  </details>}
 </details>;
}
