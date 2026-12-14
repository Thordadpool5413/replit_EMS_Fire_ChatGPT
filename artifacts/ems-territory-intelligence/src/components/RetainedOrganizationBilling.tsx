import React,{useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {loadOrganizationBillingSource,loadProviderBillingSourceRecords,type RetainedBillingPayer,type OrganizationBillingReference,type OrganizationBillingValues} from '../services/retainedOrganizationBilling';
import {departmentProfile} from '../services/departmentIdentity';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
const native=(v:string|number|null|undefined)=>v==null||v===''?'Not reported':String(v);
const centsText=(v:number)=>(v/100).toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:2});
export function OrganizationBillingSourceFields({values:v}:{values:OrganizationBillingValues}){
 return <div data-source-grain="organization-billing-values" className="break-words">
 <p>Billing NPI {v.npi}. Published organizational billing observations, not individual physician claims, confirmed agency revenue, unique transports, denial rates or clinical outcomes.</p>
 {v.medicare&&<><h4>Original Medicare Part B · CY2024</h4><p>Organization: {native(v.medicare.provider[0])} · Reported address city/state: {native(v.medicare.provider[1])}, {native(v.medicare.provider[2])} · CMS provider type: {native(v.medicare.provider[3])}</p><p>Retained dataset: {v.medicare.dataset} · Checked: {v.medicare.checked}</p>
 <p>Native retained numeric values. Amounts are averages per service in USD. Service units may include mileage; beneficiary counts cannot be added across codes. Values were rounded to four decimals in the retained source extract.</p>
 <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['HCPCS','Description','Place of service','Beneficiaries','Service units','Beneficiary-day services','Average submitted charge','Average allowed amount','Average Medicare payment'].map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{v.medicare.provider[4].map((r,i)=><tr key={i} data-billing-source-row={'medicare/'+v.npi+'/'+r[0]+'/'+r[1]}>{[r[0],v.medicare!.codes[r[0]],...r.slice(1)].map((value,j)=><td key={j}>{native(value)}</td>)}</tr>)}</tbody></table></div><p><a href={'https://data.cms.gov/data-api/v1/dataset/'+encodeURIComponent(v.medicare.dataset)+'/data?'+new URLSearchParams({'filter[Rndrng_NPI]':v.npi})} target="_blank" rel="noreferrer">Official CMS exact NPI query</a></p></>}
 {v.medicaid&&<><h4>Published Medicaid and CHIP ambulance payments</h4><p>Retained annual transport and mileage claim-line counts and paid cents. Small cells are suppressed; claim lines are not unique trips. No annual source address is retained in these records. A Medicare address or provider directory association does not establish Medicaid service location for any reporting year.</p>
 <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Year</th><th>Claim lines</th><th>Paid cents (retained)</th><th>Reported paid (USD)</th></tr></thead><tbody>{Object.entries(v.medicaid).sort(([a],[b])=>a.localeCompare(b)).map(([year,[lines,cents]])=><tr key={year} data-billing-source-row={'medicaid/'+v.npi+'/'+year}><th>{year}</th><td>{lines}</td><td>{cents}</td><td>{centsText(cents)}</td></tr>)}</tbody></table></div><p><a href="https://opendata.hhs.gov/datasets/medicaid-provider-spending" target="_blank" rel="noreferrer">Official HHS Medicaid provider spending source</a></p></>}
 <p className="pr-muted">Source and provider geography are separate. Do not add the same billing identity's values across linked agencies or counties. Missing observations do not establish zero activity.</p>
 </div>;
}
export function RetainedOrganizationBilling({reference:r}:{reference:OrganizationBillingReference}){
 const [open,setOpen]=useState(false);
 const medicare=useQuery({queryKey:['retained-organization-billing-source',r.npi,'medicare',r.medicare],queryFn:()=>loadOrganizationBillingSource(r,'medicare'),enabled:open&&!!r.medicare,staleTime:Infinity,retry:false});
 const medicaid=useQuery({queryKey:['retained-organization-billing-source',r.npi,'medicaid',r.medicaid],queryFn:()=>loadOrganizationBillingSource(r,'medicaid'),enabled:open&&!!r.medicaid,staleTime:Infinity,retry:false});
 const base=import.meta.env?.BASE_URL??'/';
 const values:OrganizationBillingValues={npi:r.npi,medicare:medicare.data?.medicare,medicaid:medicaid.data?.medicaid};
 const status=(payer:RetainedBillingPayer,q:typeof medicare,label:string)=>{
  const state=q.isFetching&&!q.data?'loading':q.isError?'unavailable':q.data?'available':'loading';
  return <div data-billing-payer={payer} data-billing-status={state}>
   {state==='loading'&&<p role="status">Loading retained {label} values…</p>}
   {state==='unavailable'&&<p role="alert">Retained {label} values unavailable or edition mismatch. The other payer source remains independent. <button type="button" onClick={()=>void q.refetch()}>Retry {label}</button></p>}
  </div>;
 };
 return <details data-billing-reference={r.npi} open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
 <summary>Inspect original Medicare / Medicaid billing values</summary>
 <p>Billing NPI {r.npi} · {r.medicare?.rowCount??0} retained Medicare service rows · {r.medicaid?.years.length??0} retained Medicaid years. Counts describe this snapshot, not claims volume.</p>
 {r.medicare&&<p><a href={base+r.medicare.shard}>Retained Medicare source shard</a></p>}
 {r.medicaid&&<p><a href={base+r.medicaid.shard}>Retained Medicaid source shard</a></p>}
 {open&&<>
  {r.medicare&&status('medicare',medicare,'Medicare')}
  {r.medicaid&&status('medicaid',medicaid,'Medicaid')}
  {!r.medicare&&!r.medicaid&&<p role="alert">No retained payer source established for this reference.</p>}
  {(values.medicare||values.medicaid)&&<OrganizationBillingSourceFields values={values}/>}
 </>}
 </details>;
}

/** Direct original payer values on both public and saved Claims routes. */
export function ProviderRetainedOrganizationBilling({record}:{record:ProviderProfileRef}){
 const ref=departmentProfile(record),route=ref.source+'/'+ref.id;
 const [open,setOpen]=useState(false);
 const query=useQuery({queryKey:['provider-retained-billing',ref.state,route],queryFn:({signal})=>loadProviderBillingSourceRecords(ref.state,route,signal),enabled:open,staleTime:Infinity});
 return <details className="pr-panel min-w-0" data-testid="provider-retained-organization-billing" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>Original billing organizations and payer observations</summary>
  <p className="pr-muted">All retained billing NPIs with a verified relationship to this provider. A billing identity is not an operating agency, verified service area, current revenue or purchasing authority. Do not add shared NPI values across accounts.</p>
  {open&&(query.isError?<p role="alert">Original billing relationships unavailable. <button type="button" onClick={()=>void query.refetch()}>Retry</button></p>:query.isPending?<p role="status">Loading retained billing relationships…</p>:<>
   <p>{query.data.length.toLocaleString('en-US')} retained billing identities with verified provider relationships.</p>
   {!query.data.length&&<p>No retained linked payer observations found. This does not establish zero claims or no billing relationship.</p>}
   {query.data.map(row=><article key={row.id} className="pr-source-tile min-w-0 break-words" data-provider-billing-npi={row.id}>
     <h4>Billing organization NPI {row.id}</h4>
     <p>{(row.routes?.length??0)>1?'Shared billing identity; do not sum across linked providers.':'Verified billing relationship; payer observations remain scoped to the NPI.'}</p>
     <RetainedOrganizationBilling reference={row.billingReference!}/>
   </article>)}
  </>)}
 </details>;
}
