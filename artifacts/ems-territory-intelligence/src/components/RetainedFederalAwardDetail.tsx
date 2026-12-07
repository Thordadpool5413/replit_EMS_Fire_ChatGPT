import React from 'react';
import {useQuery} from '@tanstack/react-query';
import {federalRetainedFields,federalMoneyFields,federalGeographicDetails,loadRetainedFederalAwardDetails,type RetainedFederalAwardDetail} from '../services/retainedFederalAwardDetail';
const money=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const labels:Partial<Record<typeof federalRetainedFields[number],string>>={recipientUei:'Legal recipient UEI',recipientDuns:'Historical DUNS',recipientId:'Native recipient ID',recipientCountyFips:'Recipient address county FIPS',performanceCountyFips:'Place of performance county FIPS',totalObligation:'Reported award obligations',totalOutlay:'Reported total award outlay',accountObligation:'Reported account obligations',accountOutlay:'Reported account outlays',baseAllOptions:'Base and all options value',psc:'Product or service code',naics:'NAICS code'};
export function RetainedFederalAwardFields({record}:{record:RetainedFederalAwardDetail}){
 return <details className="pr-panel min-w-0 break-words" data-testid="retained-federal-award-detail"><summary>Retained federal award detail · {record.observedOn}</summary>
 <p>Federal contract recipient / supplier. Exact award ID: {record.id}</p>
 <dl>{federalRetainedFields.map(k=>{const v=record.fields[k];return <React.Fragment key={k}><dt>{labels[k]??k.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase())}</dt><dd data-federal-detail-field={k}>{v===null?'Not reported':typeof v==='number'&&(federalMoneyFields as readonly string[]).includes(k)?money.format(v):String(v)}</dd></React.Fragment>})}</dl>
 <p className="pr-muted">Award and account outlays are separate source values; a null is not zero. Recipient address and place of performance are different relationships. The contract does not establish an open bid, current local inventory, equipment delivery, available funding or a qualified sales opportunity.</p>
 <a href={record.sourceUrl} target="_blank" rel="noreferrer">Original federal award detail</a>
 <p className="text-xs break-all">Retained payload digest: {record.payloadSha256}</p></details>;
}
const useEdition=()=>useQuery({queryKey:['retained-federal-award-details'],queryFn:({signal})=>loadRetainedFederalAwardDetails(signal),staleTime:Infinity,retry:false});
export function RetainedFederalAwardById({id}:{id:string}){
 const q=useEdition(),record=q.data?.records.find(r=>r.id===id);return record?<RetainedFederalAwardFields record={record}/>:null;
}
export function RetainedFederalGeography({state,county}:{state:string;county?:string}){
 const q=useEdition(),rows=q.data?federalGeographicDetails(q.data,state,county):[];
 return <details><summary>Retained federal award evidence · {rows.length} matching records</summary>
 {q.isPending&&<p role="status">Loading retained federal evidence…</p>}{q.isError&&<p role="alert">Retained federal detail source unavailable. <button onClick={()=>void q.refetch()}>Retry</button></p>}
 {q.data&&<><p>{q.data.records.length} exact award details retained from {q.data.retainedContractRows} prior contract search records nationally. Partial source coverage; no local spending total inferred.</p>
 {!rows.length&&<p>No retained detailed awards for this source geography. This is not evidence of no federal spending.</p>}
 {rows.map(({record,recipient,performance})=><article key={record.id}><p>{recipient?'Recipient address in this geography. ':''}{performance?'Reported place of performance in this geography.':''}</p><RetainedFederalAwardFields record={record}/></article>)}</>}
 </details>;
}
