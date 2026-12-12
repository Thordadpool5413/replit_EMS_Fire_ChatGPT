import React, { useEffect, useState } from 'react';
import { Banknote } from 'lucide-react';
import {loadRetainedMedicaidYears,retainedMedicaidRows,retainedMedicaidSource} from '../services/retainedOrganizationBilling';
import {loadMedicaidArea} from '../services/medicaidAreaEvidence';

type Annual = Record<string, [number, number, number?]>;
const source = retainedMedicaidSource;
export function MedicaidAmbulanceTotals({ npi, area }: { npi?: string; area?: string }) {
  const key = npi || area;
  const scope = npi ? 'billing-npi' : 'area';
  const [data, setData] = useState<{ key: string; rows?: Annual; failed?: boolean }>();
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    if(npi){
      loadRetainedMedicaidYears(npi).then(rows=>{
        if(!controller.signal.aborted)setData({key,rows:Object.keys(rows).length?rows:undefined});
      }).catch(()=>{if(!controller.signal.aborted)setData({key,failed:true});});
      return ()=>controller.abort();
    }
    loadMedicaidArea(key,controller.signal)
      .then(rows => {
        if (!controller.signal.aborted) setData({ key, rows: rows&&Object.keys(rows).length?rows:undefined });
      }).catch(() => { if (!controller.signal.aborted) setData({ key, failed: true }); });
    return () => controller.abort();
  }, [key, scope, npi]);
  if (!key) return null;
  const current = data?.key === key ? data : undefined;
  const providerRows=npi&&current?.rows?retainedMedicaidRows(current.rows as Record<string,[number,number]>):undefined;
  const fmtChange=(v:number|undefined)=>v===undefined?'—':v.toLocaleString('en-US',{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'});
  return <section className="pr-panel">
    <h3 className="pr-icon-heading"><Banknote size={18} aria-hidden="true" /> Medicaid ambulance payments</h3>
    <p className="pr-muted">{npi ? 'Billing NPI ' + npi : 'Matched billing organizations by registry location · '+(area==='US'?'United States and D.C.':/^\d{5}$/.test(area??'')?'County FIPS '+area:area)} · Transport and mileage · 2018–2024</p>
    {!current ? <p role="status">Loading payment history…</p> : current.failed ? <p role="alert">Payment history could not be loaded.</p> :
      current.rows ? <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Year</th><th>Claim lines</th><th>Reported paid</th>{npi && <><th>Annual line change</th><th>Annual payment change</th></>}{!npi && area && <th>Billing NPIs</th>}</tr></thead>
        <tbody>{(providerRows?providerRows.map(r=>[r.year,[r.claimLines,r.paidCents]] as [string,[number,number,number?]]):Object.entries(current.rows).sort(([a],[b])=>b.localeCompare(a))).map(([year, [lines, cents, providers]]) => <tr key={year} data-medicaid-year={year} data-claim-lines={lines} data-paid-cents={cents}><th>{year}</th>
          <td>{lines.toLocaleString()}</td><td>{(cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })}</td>
          {npi && <><td>{fmtChange(providerRows?.find(r=>r.year===year)?.lineChange)}</td><td>{fmtChange(providerRows?.find(r=>r.year===year)?.paymentChange)}</td></>}{!npi && area && <td>{providers?.toLocaleString()}</td>}</tr>)}</tbody></table></div> : <p>No published rows matched this selection.</p>}
    <p className="text-xs">HHS suppresses small cells. Claim lines can include mileage on the same trip. Billing organization payments are not verified operating agency revenue. Annual change is shown only against a positive immediately preceding year. Figures cover published Medicaid and CHIP records. <a className="underline" href={source} target="_blank" rel="noreferrer">HHS source and methodology</a></p>
  </section>;
}
