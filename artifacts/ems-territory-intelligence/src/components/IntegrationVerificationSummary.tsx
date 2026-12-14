import {PublicApiLineageStatus} from './PublicApiLineageStatus';
import {useQuery} from '@tanstack/react-query';
import {useState} from 'react';
type Totals={profiles:number;rows:Record<string,number>;mapped:number;unmapped:number;reviewPaths:Record<string,number>};
type Nation={schemaVersion:1;scope:string;national:Totals;states:Record<string,Totals>};
type State={schemaVersion:1;state:string;summary:Totals;counties:Record<string,Totals>};
const labels:Record<string,string>={'official-enrollments':'Official Medicare enrollment','official-credentials':'Official operating credentials','wa-rate-owner':'Washington rate setting','wa-contractor':'Washington contracted rates','historical-station-details':'Archived station measurements','historical-station-identity-only':'Original archived station identities (no current measures)','secondary-practice-details':'Retained NPPES practice addresses'};
async function load<T>(scope:string):Promise<T>{
 const r=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/integration-verification-'+scope+'.json',{cache:'no-cache',signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('Integration verification unavailable');
 const d=await r.json();if(d.schemaVersion!==1)throw Error('Invalid integration edition');return d as T;
}
export function IntegrationVerificationSummary({state,county}:{state:string;county?:string}){
 const [open,setOpen]=useState(false);
 const national=useQuery({queryKey:['integration-verification','national'],queryFn:()=>load<Nation>('national'),enabled:open,staleTime:Infinity});
 const local=useQuery({queryKey:['integration-verification',state],queryFn:()=>load<State>(state),enabled:open&&!!county&&state!=='all',staleTime:Infinity});
 const summary=county?local.data?.counties[county]:state==='all'?national.data?.national:national.data?.states[state];
 return <details onToggle={e=>setOpen(e.currentTarget.open)}><summary>Source to destination verification</summary>{open&&<>
  <p>{national.data?.scope??'Retained public evidence only. This is build verification, not live browser or private database verification.'}</p>
  {national.isError||local.isError?<p role="alert">Verification data unavailable. <button onClick={()=>{void national.refetch();if(county)void local.refetch();}}>Retry</button></p>:!national.data||county&&!local.data?<p role="status">Loading integration verification…</p>:!summary?<p>No provider records in this scope.</p>:<>
  <p>{summary.profiles.toLocaleString()} canonical profiles checked · {summary.mapped.toLocaleString()} supplemental mapped field occurrences · {summary.unmapped.toLocaleString()} occurrences requiring review.</p>
  <p>These are distinct source relationships, not unique providers, actual payments or installed equipment. County totals may overlap.</p>
  <table className="w-full text-sm"><thead><tr><th>Source family</th><th>Projected rows</th></tr></thead><tbody>{Object.entries(labels).map(([id,label])=><tr key={id}><th scope="row">{label}</th><td>{(summary.rows[id]??0).toLocaleString()}</td></tr>)}</tbody></table>
  {Object.keys(summary.reviewPaths).length>0&&<details><summary>Unregistered source field paths</summary><ul>{Object.entries(summary.reviewPaths).map(([id,n])=><li key={id}>{id} · {n.toLocaleString()}</li>)}</ul></details>}
  </>}
 <PublicApiLineageStatus/>
 </>}</details>;
}
