import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { HeartPulse } from 'lucide-react';
import { coverageLabels,loadDepartmentCoverage,loadNationalDepartmentCoverage,type Coverage } from '../services/departmentCoverage';

const fields=Object.keys(coverageLabels) as (keyof typeof coverageLabels)[];
const clinicalFields=['profiles','directorNpi','agencyOutcomes','medicare'] as const;
function Counts({counts,keys=fields}:{counts:Coverage;keys?:readonly (keyof typeof coverageLabels)[]}){
  return <dl className="pr-metrics">{keys.map(key=><div key={key}><dt>{coverageLabels[key]}</dt><dd>{counts[key].toLocaleString('en-US')}</dd></div>)}</dl>;
}
export function ClinicalGeographyCoverage({state='all',county}:{state?:string;county?:string}){
  const query=useQuery({queryKey:['national-department-clinical-coverage'],queryFn:loadNationalDepartmentCoverage,enabled:!county,staleTime:Infinity});
  const countyQuery=useQuery({queryKey:['department-coverage',state],queryFn:()=>loadDepartmentCoverage(state),enabled:Boolean(county&&state!=='all'),staleTime:Infinity});
  const counts=county?countyQuery.data?.[county]:state==='all'?query.data?.national:query.data?.states[state];
  const active=county?countyQuery:query;
  return <section className="pr-panel min-w-0" aria-label="Clinical and billing evidence by geography">
    <h3 className="pr-icon-heading"><HeartPulse size={18} aria-hidden="true"/> Provider intelligence · {county?'County '+county:state==='all'?'United States':state}</h3>
    <p className="pr-muted">Distinct provider profiles with retained evidence. A physician may oversee multiple agencies. Physician billing and MIPS figures are not aggregated as EMS agency outcomes or claims. Missing evidence is not a zero outcome or an eligibility determination.</p>
    {active.isPending?<p role="status">Loading source-linked coverage…</p>:active.isError?<p role="status">Provider evidence coverage unavailable. <button type="button" onClick={()=>void active.refetch()}>Retry</button></p>:counts?<><Counts counts={counts} keys={clinicalFields}/><details><summary>All mapped evidence categories</summary><Counts counts={counts}/></details></>:<p>Coverage for this jurisdiction is unavailable.</p>}
    {!county&&state==='all'&&query.data&&<details><summary>State and DC evidence by category</summary><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>State</th>{fields.map(key=><th key={key}>{coverageLabels[key]}</th>)}</tr></thead><tbody>{Object.entries(query.data.states).sort(([a],[b])=>a.localeCompare(b)).map(([code,c])=><tr key={code}><th scope="row">{code}</th>{fields.map(k=><td key={k}>{c[k].toLocaleString('en-US')}</td>)}</tr>)}</tbody></table></div></details>}
  </section>;
}
