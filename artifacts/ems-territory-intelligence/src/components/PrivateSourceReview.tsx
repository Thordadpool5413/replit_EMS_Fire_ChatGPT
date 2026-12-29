import {PrivateProviderPanel} from './PrivateProviderPanel';
import {providerPanel,type Register,type Panel,type Core,type ReviewRow} from '../services/privateProviderPanel';
import {useEffect,useState} from 'react';
import {parseProviderProfileRef} from '../navigation/providerProfileUrl';
import {authorizedMember,workspaceId} from '../services/privateSession';
import {readSourceHistory} from '../services/privateSourceHistory';

type History=Awaited<ReturnType<typeof readSourceHistory>>;
const usd=(value:number|null)=>value===null?'Unreported':value.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:4});
export function HistoryView({history:h}:{history:History}){
 const {registry,scope,medicare,medicaid,operations,department}=h;
 const org=scope.status==='fulfilled'?scope.value:undefined;
 const usfa=operations.status==='fulfilled'?operations.value:null;
 const neris=department.status==='fulfilled'?department.value:null;
 return <div className="space-y-3 break-words">
  {h.npi&&<section className="rounded-lg border p-3 space-y-2">
   <h4 className="font-bold">Billing organization · {h.npi}</h4>
   <p>{!org?'Profile overlap unresolved. Keep these observations at the NPI level.':org.shared?
    'Shared across '+org.count+' profiles. Do not divide or add these payments across accounts. Confirm the billing arrangement for each year.':
    'One profile in the retained billing ledger. Confirm who operated the service during each period.'}</p>
   <h5 className="font-semibold">Medicaid and CHIP · published ambulance lines</h5>
   {medicaid.status==='rejected'?<p>Medicaid source unavailable.</p>:medicaid.value?.length?
    <table className="w-full text-sm"><thead><tr><th scope="col">Year</th><th scope="col">Claim lines</th><th scope="col">Paid</th></tr></thead>
    <tbody>{medicaid.value.map(r=><tr className="text-center" key={r.year}><td>{r.year}</td><td>{r.claimLines.toLocaleString()}</td><td>{usd(r.paidCents/100)}</td></tr>)}</tbody></table>:
    <p>No annual Medicaid rows in this snapshot.</p>}
   <p>HHS provider spending includes mileage and suppresses small cells. Lines do not equal trips.</p>
   <h5 className="font-semibold">Original Medicare · 2024</h5>
   {medicare.status==='rejected'?<p>Medicare source unavailable.</p>:medicare.value?.rows.length?
    <><p>CMS Part B · retained {medicare.value.retrievedAt.slice(0,10)}</p>
    {medicare.value.rows.map(row=><details key={row.rowKey}>
      <summary className="cursor-pointer">{row.hcpcs} · {row.services??'Unreported'} service units · {row.placeOfService}</summary>
      <p>{row.description} · {row.organizationName}</p>
      <p>Average per service · submitted {usd(row.averageSubmittedCharge)} · allowed {usd(row.averageAllowedAmount)} · paid {usd(row.averageMedicarePayment)}</p>
    </details>)}</>:<p>No published Medicare rows in this snapshot.</p>}
   <p>Missing rows do not establish zero billing. Codes alone cannot establish current service authority, transport status or agency revenue.</p>
  </section>}
  {registry.status==='fulfilled'&&registry.value?<section>
   <h4 className="font-bold">{registry.value.source.name} · {registry.value.source.date||'Date unavailable'}</h4>
   <dl>{registry.value.fields.map((f,i)=><div key={i} className="border-b py-1"><dt className="text-sm">{f.label}</dt><dd className="font-semibold">{f.value}</dd></div>)}</dl>
  </section>:<p>Exact registry record unavailable. Check the original profile evidence.</p>}
  {h.candidates.status==="rejected"?<p>Regional crosswalk unavailable.</p>:h.candidates.value.length>0&&<section>
   <h4 className="font-bold">Possible registry matches · {h.candidates.value.length}</h4>
   {h.candidates.value.map((candidate,i)=><p key={i}>{candidate.label} · {candidate.value}</p>)}
   <p>Compare the original identifiers with the roster issuer before linking. Do not transfer facts from these candidates.</p>
  </section>}
  {usfa&&<section><h4 className="font-bold">USFA staffing · retrieved {usfa.retrievedAt.slice(0,10)}</h4>
   <p>{usfa.departmentType}</p>{usfa.metrics.map(m=><p key={m.label}>{m.label} · {m.value}</p>)}</section>}
  {neris&&<section><h4 className="font-bold">NERIS department reporting</h4>
   {neris.metrics.map(m=><p key={m.label}>{m.label} · {String(m.value)} · {m.reportingPeriod}</p>)}
   {neris.capabilities.map(c=><p key={c.label}>{c.label} · {String(c.value)} · {c.source.date}</p>)}
   <p>Registered units do not establish device inventory.</p></section>}
  {(operations.status==='rejected'||department.status==='rejected')&&<p>Additional department evidence unavailable.</p>}
 </div>;
}

export function PrivateSourceReview({state,slug,principal,register,core,readReports}:{state:string;slug:string;principal:string;register:Register;core:Core[];readReports:(state:string,slug:string,principal:string,signal:AbortSignal)=>Promise<ReviewRow[]|null>}){
 const [extra,save]=useState<{panel:Panel;reviews:ReviewRow[]|null}>();
 const [history,set]=useState<History>(),[failed,fail]=useState(false),[retry,refresh]=useState(0);
 useEffect(()=>{
   const ctrl=new AbortController();
   async function read(){
     const [id,role]=JSON.parse(principal);
     const ref=parseProviderProfileRef(state+'/'+slug);
     if(!ref||ref.state!==state||ref.source+'/'+ref.id!==slug||workspaceId()!==id)throw Error();
     const [values,reviews]=await Promise.all([readSourceHistory(ref,ctrl.signal),readReports(state,slug,principal,ctrl.signal)]);
     if(ctrl.signal.aborted)return;
     const panel=await providerPanel(ref,values).catch(()=>undefined);
     if(ctrl.signal.aborted)return;
     const member=await authorizedMember();
     if(member?.userId!==id||member?.role!==role||workspaceId()!==id)throw Error();
     if(!ctrl.signal.aborted){save(panel?{panel,reviews}:undefined);set(values)}
   }
   read().catch(()=>{if(!ctrl.signal.aborted)fail(true)});
   return ()=>ctrl.abort();
 },[principal,state,slug,retry,readReports]);
 const regional=slug.startsWith('regional-ems/');
 const site=slug.startsWith('registry/usfa:'+state+':location-');
 return <section className="my-3 rounded-lg bg-white p-3">
  <h3 className="font-bold">Retained source history</h3>
  {(regional||site)&&<p>{regional?'Regional listing · compare the issuing authority, legal name and license or agency code.':'Location record · request the parent department FDID and station roster.'} Keep separate until a documented crosswalk is available.</p>}
  {history?<>{extra?<PrivateProviderPanel panel={extra.panel} context={{register,core,reviews:extra.reviews}} history={history}/>:<p role="status">Field coverage unavailable.</p>}<HistoryView history={history}/></>:failed?<p role="alert">Unable to validate this source or session.</p>:<p role="status">Reading retained records…</p>}
  {(failed||history&&(!extra||extra.panel.issues.length>0||extra.reviews===null||Object.values(history).some(v=>typeof v==='object'&&v.status==='rejected')))&&
   <button className="underline" type="button" onClick={()=>{set(undefined);fail(false);refresh(v=>v+1)}}>Retry sources</button>}
 </section>;
}
