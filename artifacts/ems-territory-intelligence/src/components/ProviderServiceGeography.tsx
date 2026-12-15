import React from 'react';
import {useQuery} from '@tanstack/react-query';
import {loadServiceSegmentation,serviceSegmentationForArea} from '../services/providerSegmentationCoverage';
export function ProviderServiceGeography({state,county}:{state:string;county?:string}){
 const q=useQuery({queryKey:['geographic-service-segmentation',state],queryFn:()=>loadServiceSegmentation(state),staleTime:Infinity});
 const counts=q.data&&serviceSegmentationForArea(q.data,state,county);
 if(q.isPending)return <p role="status">Loading reported service classifications…</p>;
 if(q.isError)return <p role="status">Reported service classifications unavailable. <button type="button" onClick={()=>void q.refetch()}>Retry</button></p>;
 if(!counts)return <p>No directory provider associations in this published geographic service summary. This is not proof of no service.</p>;
 const metrics:[string,number][]=[['Directory profiles',counts.providers],['Fire organization',counts.organization.fire],['EMS organization',counts.organization.ems],['Combined fire/EMS organization',counts.organization.combined],['ALS reported',counts.clinical.ALS],['BLS reported',counts.clinical.BLS],['Transport reported',counts.transport.Transport],['Nontransport reported',counts.transport.Nontransport],['Clinical level not reported',counts.clinicalUnreported],['Transport not reported',counts.transportUnreported]];
 const details:[string,number][]=[['ALS transport',counts.pairs['ALS/Transport']],['ALS nontransport',counts.pairs['ALS/Nontransport']],['BLS transport',counts.pairs['BLS/Transport']],['BLS nontransport',counts.pairs['BLS/Nontransport']],['Air transport',counts.transport['Air transport']],['No medical services reported',counts.noMedicalReported],['Conflicting medical scope',counts.conflictingMedicalScope],['No recognized service designation',counts.noSourceClassification],['Community paramedicine',counts.communityParamedicine]];
 const dl=(rows:[string,number][])=> <dl className="cg-coverage__metrics">{rows.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value.toLocaleString('en-US')}</dd></div>)}</dl>;
 return <section aria-label="Reported provider service classifications" data-testid="geographic-service-segmentation"><h4>Organization, ALS, BLS and transport classifications</h4>{dl(metrics)}<details><summary>Reported service pairings and evidence gaps</summary>{dl(details)}</details><p className="pr-muted">Distinct directory providers with retained source-reported designations. Organization kind is the directory category, not clinical capability or operating status. Reported service segments and county memberships can overlap. A provider's designation is not proof of county-wide service or current operating authority. Unknown is not absence.</p></section>;
}
