import {useQuery} from '@tanstack/react-query';
import type {ProviderProfileRef} from '../../navigation/providerProfileUrl';
import {departmentProfile} from '../../services/departmentIdentity';
import {parseOfficialEligibility} from '../../services/officialEligibilityEvidence';
import {ProviderSourceLink} from './ProviderEquipmentFunding';
import {ProviderWaAmbulanceRates} from './ProviderWaAmbulanceRates';

export function ProviderOfficialEligibility({record,kind}:{record?:ProviderProfileRef;kind:'enrollment'|'credential'}){
  const ref=record&&departmentProfile(record);
  const query=useQuery({
    queryKey:['official-eligibility',ref?.state],
    enabled:!!ref,
    staleTime:15*60000,
    queryFn:async()=>{
      const state=ref!.state;
      if(!/^[A-Z]{2}$/.test(state))throw Error('Invalid jurisdiction');
      const response=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/official-eligibility-'+state+'.json',{signal:AbortSignal.timeout(20000)});
      if(!response.ok)throw Error('Official eligibility snapshot unavailable');
      return parseOfficialEligibility(await response.json(),state);
    }
  });
  if(!ref)return null;
  const entry=query.data?.byProfile[ref.source+'/'+ref.id];
  if(kind==='credential'&&ref.state!=='MO')return null;
  const title=kind==='enrollment'?'Medicare enrollment evidence':'Independent Missouri EMS credential evidence';
  return <><section className="pr-panel">
    <h3 className="pr-icon-heading">{title}</h3>
    {query.isPending&&<p role="status">Checking the official source snapshot…</p>}
    {query.isError&&<p role="status">Source snapshot unavailable. Eligibility is unverified.</p>}
    {query.data&&kind==='enrollment'&&<>
      <p className="pr-muted">CMS primary Part B ambulance supplier enrollment extract, {query.data.enrollmentExtractDate}. An enrollment record is not a state operating license, payment, or proof of current operations.</p>
      {entry?.enrollments.length?<ul className="pr-source-grid">{entry.enrollments.map(e=><li className="pr-source-tile" key={e.enrollmentId}>
        <h4>{e.organization}</h4><p>Enrollment state {e.enrollmentState} · NPI {e.npi}</p>
        <p>Enrollment ID {e.enrollmentId}</p>
        {e.multipleNpi&&<p className="pr-muted">CMS reports additional NPIs; subfile not reconciled.</p>}
      </li>)}</ul>:<p>No uniquely matched primary enrollment in this extract. Enrollment status remains unresolved.</p>}
      <ProviderSourceLink source={{label:'CMS public provider enrollment extract',date:query.data.enrollmentExtractDate,url:query.data.enrollmentSourceUrl}}/>
    </>}
    {query.data&&kind==='credential'&&<>
      <p className="pr-muted">State directory observed {query.data.credentialObservedOn}. Active status and expiration are not reported in this source.</p>
      {entry?.credentials.length?<ul className="pr-source-grid">{entry.credentials.map(c=><li className="pr-source-tile" key={c.scope+':'+c.credential}>
        <h4>{c.organization}</h4><p>{c.classification} · Credential {c.credential}</p>
        <p>{[c.street,c.city,'MO',c.zip].filter(Boolean).join(', ')}</p>
        {c.matchBasis==='reviewed_source_native_credential'&&<p className="pr-muted">Matched using the same source-native credential and previously reviewed provider relationship in the retained medical direction directory.</p>}
        <ProviderSourceLink source={{label:'Missouri Bureau of EMS directory',date:query.data!.credentialObservedOn,url:c.sourceUrl}}/>
      </li>)}</ul>:<p>No uniquely matched credential in the retained state directory. Operating eligibility remains unresolved.</p>}
    </>}
  </section>{kind==='enrollment'&&<ProviderWaAmbulanceRates record={record}/>}</>;
}
