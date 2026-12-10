import {useSyncExternalStore} from 'react';
import {publicApiSources,publicApiLineageSnapshot,subscribePublicApiLineage} from '../services/publicApiLineage';
const empty:ReturnType<typeof publicApiLineageSnapshot>=[];
const total=(v:Record<string,number>)=>Object.values(v).reduce((a,b)=>a+b,0);
export function PublicApiLineageStatus(){
 const observed=useSyncExternalStore(subscribePublicApiLineage,publicApiLineageSnapshot,()=>empty);
 return <details><summary>Public API response verification in this session</summary>
 <p>Only paths and counts from the most recent processed response per endpoint. No response values, credentials or query parameters are retained. Typed scalar occurrences are compared at the same normalized path; reordered array values can match, so this is not proof of row identity, external completeness or frontend delivery. No API is called by opening this report.</p>
 <table className="w-full text-sm"><thead><tr><th>Endpoint</th><th>Last response</th><th>Shared field paths</th><th>Equal scalar occurrences</th><th>Changed scalar occurrences</th><th>Withheld or transformed occurrences</th><th>Derived occurrences</th></tr></thead><tbody>
 {publicApiSources.map(source=>{const row=observed.find(v=>v.source===source);return <tr key={source}><th scope="row">/api/discovery/{source}</th><td>{row?row.status+(row.truncated?' (bounded trace)':''):'Not observed in this session'}</td><td>{row?Object.keys(row.retained).length:'—'}</td><td>{row?total(row.unchangedValues):'—'}</td><td>{row?total(row.changedValues):'—'}{row&&Object.keys(row.changedValues).length>0&&<details><summary>Changed paths</summary>{Object.entries(row.changedValues).map(([p,n])=><p key={p}>{p} · {n}</p>)}</details>}</td><td>{row?total(row.withheldOrTransformed):'—'}{row&&Object.keys(row.withheldOrTransformed).length>0&&<details><summary>Field paths</summary>{Object.entries(row.withheldOrTransformed).map(([p,n])=><p key={p}>{p} · {n}</p>)}</details>}</td><td>{row?total(row.derived):'—'}</td></tr>})}
 </tbody></table></details>;
}
