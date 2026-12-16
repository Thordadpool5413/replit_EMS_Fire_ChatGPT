import React from 'react';
import type {UsfaGeographicSummary} from '../services/usfaGeographicOperations';

export function UsfaGeographicOperations({summary,population,onRetry}:{summary?:UsfaGeographicSummary;population:number;onRetry?:()=>void}){
 return <section aria-label="USFA registry staffing and station figures" data-testid="usfa-geographic-operations">
  <h4>USFA registry staffing and station figures</h4>
  {!summary?<p role="status">USFA geographic figures unavailable in this edition. {onRetry&&<button type="button" onClick={onRetry}>Retry</button>}</p>:<>
    <p>{summary.profilesWithEvidence.toLocaleString('en-US')} of {population.toLocaleString('en-US')} associated directory profiles have reported registry figures.{summary.retrievedAt&&<> Registry snapshot retrieved {summary.retrievedAt}.</>} <a className="pr-source-link" href={summary.sourceUrl} target="_blank" rel="noreferrer">Registry source</a></p>
    <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th scope="col">Registry measurement</th><th scope="col">Reported subtotal</th><th scope="col">Reporting profiles</th></tr></thead><tbody>
      {summary.metrics.map(m=><tr key={m.label}><th scope="row">{m.label}</th><td>{m.total===null?'Not reported':m.total.toLocaleString('en-US')}</td><td>{m.reportedProfiles.toLocaleString('en-US')}</td></tr>)}
    </tbody></table></div>
    <p className="pr-muted">These are source-reported department-wide figures, not confirmed current staffing, unique personnel or individual station locations. A county includes associated directory providers and may overlap other counties. Subtotals are not a count of assets physically located in the county. Missing figures are excluded; reported zero is retained.</p>
  </>}
 </section>;
}
