import { useQuery } from '@tanstack/react-query';
import { parseProviderProfileRef, providerProfileHref, type ProviderProfileRef } from '../../navigation/providerProfileUrl';
import { departmentProfile } from '../../services/departmentIdentity';
import { parseWaRateShard, WA_RATE_CODES } from '../../services/waAmbulanceRates';
import { ProviderSourceLink } from './ProviderEquipmentFunding';

const currency=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
export function ProviderWaAmbulanceRates({record}:{record?:ProviderProfileRef}){
  const ref=record&&departmentProfile(record);
  const query=useQuery({
    queryKey:['wa-ambulance-rates'],
    enabled:ref?.state==='WA',
    staleTime:15*60000,
    queryFn:async()=>{
      const response=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/wa-ambulance-rates.json',{signal:AbortSignal.timeout(20000)});
      if(!response.ok)throw Error('Washington rate snapshot unavailable');
      return parseWaRateShard(await response.json());
    },
  });
  if(ref?.state!=='WA')return null;
  const route=ref.source+'/'+ref.id;
  const rows=query.data?.byProfile[route]??[];
  const contractorRows=query.data?.byContractorProfile[route]??[];
  return <section className="pr-panel" aria-label="Washington locally set ambulance rates">
    <h3 className="pr-icon-heading">Washington locally set ambulance rates</h3>
    <p className="pr-muted">Source-reported local or contracted rates, not actual payments, payer mix, denial rates or current contract verification. Contractor relationships are matched separately by exact organizational NPI and remain source-reported, not independent proof of a current contract. When the rate-setting and contractor roles resolve to the same provider, the contractor is displayed on the original rate record rather than duplicating the schedule. Service counties and ZIP codes are not headquarters locations.</p>
    {query.isPending&&<p role="status">Checking the official rate snapshot…</p>}
    {query.isError&&<p role="status">Rate snapshot unavailable. Rates remain unverified.</p>}
    {query.data&&<>
      <p>{rows.length} matched source records; snapshot observed {query.data.observedOn}.</p>
      {!rows.length&&<p>No rate-setting organization record uniquely matched to this provider; its own rates are unresolved, not zero.</p>}
      {rows.length>0&&<details><summary>View source rates by effective date and rate type</summary>
        <ul className="pr-source-grid">{[...rows].sort((a,b)=>b.effective_date.localeCompare(a.effective_date)||a.sourceRow-b.sourceRow).map(row=><li className="pr-source-tile" key={row.sourceRow}>
          <h4>{row.rate_type==='contract1'?'Contracted rate':row.rate_type==='nonresident'?'Nonresident rate':'Resident rate'} · {row.effective_date.slice(0,10)}</h4>
          <p>{row.gaso_name} · NPI {row.gaso_npi}</p>
          <p>Recorded {row.recorded_date.slice(0,10)} · Source row {row.sourceRow}</p>
          {row.service_counties&&<p>Reported service counties: {row.service_counties}</p>}
          {row.service_zips&&<p>Reported service ZIPs: {row.service_zips}</p>}
          {(row.contracted_ambulance_provider||row.contracted_ambulance_provider_name)&&<p>Reported contractor: {row.contracted_ambulance_provider_name??'Name unavailable'} · {row.contracted_ambulance_provider??'NPI unavailable'}</p>}
          <dl className="pr-evidence-fields">{(Object.keys(WA_RATE_CODES) as (keyof typeof WA_RATE_CODES)[]).map(code=>row[code]!==undefined?<div key={code}><dt>{WA_RATE_CODES[code]}</dt><dd>{currency.format(Number(row[code]))}</dd></div>:null)}</dl>
        </li>)}</ul></details>}
      {contractorRows.length>0&&<details open><summary>Reported ambulance contractor relationships ({contractorRows.length} source records)</summary>
        <p className="pr-muted">These rates were reported by other rate-setting organizations naming this provider's billing NPI as contractor. They are not this provider's own charges, revenue, awarded contract value or verified current service area.</p>
        <ul className="pr-source-grid">{[...contractorRows].sort((a,b)=>b.row.effective_date.localeCompare(a.row.effective_date)||a.row.sourceRow-b.row.sourceRow).map(({row,rateSettingProfile})=>{
          const owner=rateSettingProfile&&parseProviderProfileRef('WA/'+rateSettingProfile);
          return <li className="pr-source-tile" key={row.sourceRow}>
            <h4>{row.gaso_name} · {row.effective_date.slice(0,10)}</h4>
            <p>Reported rate-setting NPI: {row.gaso_npi}</p>
            {owner?<a className="pr-source-link" href={providerProfileHref(owner)+'#claims'}>Open rate-setting provider</a>:<p>Rate-setting provider identity unresolved in this directory.</p>}
            <p>Reported contractor: {row.contracted_ambulance_provider_name??'Name unavailable'} · NPI {row.contracted_ambulance_provider}</p>
            <p>Recorded {row.recorded_date.slice(0,10)} · Source row {row.sourceRow}</p>
            {row.service_counties&&<p>Source-reported service counties: {row.service_counties}</p>}
            {row.service_zips&&<p>Source-reported service ZIPs: {row.service_zips}</p>}
            <p>Published schedule established by the rate-setting organization:</p>
            <dl className="pr-evidence-fields">{(Object.keys(WA_RATE_CODES) as (keyof typeof WA_RATE_CODES)[]).map(code=>row[code]!==undefined?<div key={code}><dt>{WA_RATE_CODES[code]}</dt><dd>{currency.format(Number(row[code]))}</dd></div>:null)}</dl>
          </li>;
        })}</ul>
      </details>}
      <ProviderSourceLink source={{label:'Washington Office of the Insurance Commissioner rate dataset',date:query.data.observedOn,url:query.data.sourceUrl}}/>
    </>}
  </section>;
}
