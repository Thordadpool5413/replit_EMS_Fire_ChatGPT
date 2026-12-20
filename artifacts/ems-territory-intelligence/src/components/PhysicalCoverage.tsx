import {useQuery} from '@tanstack/react-query';
import {useState} from 'react';
import {plan,nationalCoverage,type CoverageRow} from '../services/physicalCoverage';

const fmt=(n:number)=>n.toLocaleString('en-US');
const pct=(n:number|null)=>n===null?'No records':n.toFixed(2)+'%';
async function loadCoverage(){
 const response=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/physical-coverage.json',{cache:'no-cache',signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('Coverage unavailable');
 const data=await response.json() as {schemaVersion:number;states:Record<string,CoverageRow>;national:CoverageRow};
 if(data.schemaVersion!==1)throw Error('Unknown edition');
 const national=nationalCoverage(data.states);
 for(const k of Object.keys(national) as (keyof CoverageRow)[])if(national[k]!==data.national[k])throw Error('Coverage mismatch');
 return {national,states:data.states};
}

export function CoverageSummary({row,scope}:{row:CoverageRow;scope:string}){
 const [rate,setRate]=useState(100);
 const {source,directory,projection}=plan(row,rate);
 const other=row.replacement+row.conflict+row.missing;
 return <section className="atlas-coverage" data-testid="physical-coverage" aria-label={'Physical location coverage for '+scope}>
  <h4>{scope} · 95% mapping target</h4>
  <div className="coverage-pair">{([['Source locations',source],['Department profiles',directory]] as const).map(([label,m])=>
   <div key={label}><strong>{label}</strong><b>{pct(m.percent)}</b>
    {m.total>0&&<><progress aria-label={label} value={m.usable} max={m.total}/>
    <p>{fmt(m.usable)} of {fmt(m.total)} · {fmt(m.gap)} more needed</p></>}
   </div>)}</div>
  <p>Multiple source records can describe one department. A profile may already have a headquarters point while another address needs review.</p>
  {!!source.total&&<details><summary>Plan the remaining work</summary>
   <p>{fmt(row.street)} source records at {fmt(row.targets)} distinct street targets. Shared streets may have different units or operators.</p>
   <label>What if {rate}% of those records are resolved?
    <input type="range" min="0" max="100" value={rate} onChange={e=>setRate(Number(e.target.value))}/>
   </label>
   <p aria-live="polite">Projected source coverage {pct(projection.percent)} · {fmt(projection.gap)} more usable records needed after that scenario.</p>
   <p>{fmt(row.replacement)} need address review · {fmt(row.conflict)} county conflicts · {fmt(row.missing)} missing addresses · {fmt(row.historical)} historical records.</p>
   {projection.gap>other?<p>Even resolving all {fmt(other)} current exceptions would leave {fmt(projection.gap-other)} more records needed in this scenario.</p>:projection.gap>0&&<p>This scenario requires resolving {fmt(projection.gap)} of {fmt(other)} nonhistorical exceptions ({pct(100*projection.gap/other)}). This is a planning assumption.</p>}
   <p>Confirm the operating site, street, unit, county and coordinates. Mailing addresses, county centers and historical entries cannot establish a current site.</p>
  </details>}
 </section>;
}
export function PhysicalCoverage({state,onSelect}:{state:string;onSelect:(s:string)=>void}){
 const data=useQuery({queryKey:['physical-coverage'],queryFn:loadCoverage,staleTime:300000});
 if(data.isPending)return <p>Loading map coverage…</p>;
 if(data.isError)return <button type="button" onClick={()=>void data.refetch()}>Retry map coverage</button>;
 const {states,national}=data.data;
 if(state!=='all'&&!Object.hasOwn(states,state))return <p>Select a U.S. state or DC for physical coverage.</p>;
 const ranked=Object.entries(states).map(([code,row])=>({code,row,...plan(row)})).sort((a,b)=>b.source.gap-a.source.gap||a.code.localeCompare(b.code));
 return <>
  <CoverageSummary key={state} scope={state==='all'?'United States and DC':state} row={state==='all'?national:states[state]}/>
  {state==='all'&&<details className="atlas-coverage"><summary>States ranked by source locations needed</summary>
   <p>Meeting 95% in every jurisdiction requires {fmt(ranked.reduce((n,r)=>n+r.source.gap,0))} more usable locations. {ranked.filter(r=>r.projection.gap>0).length} jurisdictions need more than their current street lists can supply.</p>
   <ul>{ranked.map(({code,row,source,directory,projection})=><li key={code}>
    <button type="button" className="workspace-button" onClick={e=>{onSelect(code);e.currentTarget.closest('details')!.open=false}}>{code} · Review {fmt(source.gap)} source gaps</button>
    <p>{pct(source.percent)} mapped · {fmt(row.targets)} streets · {fmt(directory.gap)} department points needed</p>
    {!!projection.gap&&<p>At least {fmt(projection.gap)} more records needed beyond the street list.</p>}
   </li>)}</ul>
  </details>}
 </>;
}
