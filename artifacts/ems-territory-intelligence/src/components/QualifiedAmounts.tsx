import React from 'react';
import type {summarizeQualifiedCommercialValues} from '../services/workingPipeline';

type Props = {
 commercial: ReturnType<typeof summarizeQualifiedCommercialValues>;
 unavailable: number;
};

export function QualifiedAmounts({commercial,unavailable}:Props){
 return (
  <div className="rounded border p-3 space-y-1 min-w-0" aria-label="Confirmed selected working amounts">
   <h5 className="font-semibold">Confirmed qualified amounts</h5>
   <p className="text-xs">{commercial.reported}/{commercial.active} active working records with a reported value · {commercial.unreported} without a value. {unavailable?unavailable+' selected record'+(unavailable===1?'':'s')+' unavailable. Subtotal only.':''}</p>
   {commercial.totals.map(t=><p key={t.currency} className="tabular-nums break-words">{t.currency}: <strong>{t.cents===null?'Not reported':new Intl.NumberFormat('en-US',{style:'currency',currency:t.currency,currencyDisplay:'code'}).format(t.cents/100)}</strong> ({t.reported} {t.reported===1?'record':'records'})</p>)}
   <p className="text-xs">Current selected accounts only. Each currency is separate. These working amounts exclude grants, forecasts and recognized revenue.</p>
  </div>
 );
}
