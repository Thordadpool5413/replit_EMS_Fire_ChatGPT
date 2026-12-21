import React from 'react';
import type {ProviderSourceKind, ProviderSourceRow} from '@workspace/api-zod/provider-sources';

const percent = new Intl.NumberFormat('en-US',{style:'percent',maximumFractionDigits:2});
const money = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
function fraction(n:unknown,d:unknown) {
  return typeof n==='number' && typeof d==='number' && d>0 && n>=0 && n<=d
    ? n.toLocaleString('en-US')+' of '+d.toLocaleString('en-US')+' ('+percent.format(n/d)+')'
    : undefined;
}

// Receives only the active snapshot after the existing workspace and registry
// checks. Never add these values to public briefs, caches or exports.
export function WorkspaceMeasureSummary({kind,rows}:{kind:ProviderSourceKind;rows:ProviderSourceRow[]}) {
  if(kind!=='clinical' && kind!=='billing')return null;
  const agencyRows = kind==='clinical' ? rows.filter(r=>r.geography==='agency') : rows;
  const children=kind==='clinical'?agencyRows.filter(r=>
    /\b(?:pa?ediatric\w*|children|infants?|neonat\w*)\b/i.test([r.measure,r.cohort].join(' '))):[];
  const groups=kind==='billing' ? [{title:'Billing by payer and period',items:agencyRows}]
    : [{title:'Records mentioning pediatric care',items:children},
       {title:'Other agency measures',items:agencyRows.filter(r=>!children.includes(r))}];
  return <div className="space-y-3" data-testid="workspace-measures">
    {groups.map(({title,items})=>items.length>0 && <section key={title}>
      <h3>{title}</h3>
      <div className="grid gap-2 sm:grid-cols-2">
        {items.slice(0,4).map((row,i)=><article key={i} className="min-w-0 break-words rounded-lg border p-3">
          <strong>{kind==='clinical'?row.measure:row.payerName || row.payer}</strong>
          <p>{row.start} – {row.end}</p>
          {kind==='clinical' ? <>
            {row.cohort && <p>{row.cohort}</p>}
            {typeof row.value==='number' && <p>{row.value} {row.unit}</p>}
            {fraction(row.numerator,row.denominator) && <p>Numerator · {fraction(row.numerator,row.denominator)}</p>}
          </> : <>
            {typeof row.claims==='number' && <p>Claims · {row.claims.toLocaleString('en-US')}</p>}
            {typeof row.billed==='number' && <p>Billed · {money.format(row.billed/100)}</p>}
            {typeof row.paid==='number' && <p>Paid · {money.format(row.paid/100)}</p>}
            {fraction(row.initial,row.adjudicated) && <p>Initially denied · {fraction(row.initial,row.adjudicated)}</p>}
            {fraction(row.final,row.adjudicated) && <p>Finally denied · {fraction(row.final,row.adjudicated)}</p>}
          </>}
        </article>)}
      </div>
      {items.length>4 && <p>Showing 4 of {items.length}. See all periods in the source table.</p>}
    </section>)}
    {kind==='clinical' && rows.length>agencyRows.length && <p>Regional and station measures are listed separately by scope in the table below.</p>}
  </div>;
}
