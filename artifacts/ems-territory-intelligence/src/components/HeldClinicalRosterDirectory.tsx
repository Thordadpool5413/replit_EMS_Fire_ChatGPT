import React,{useMemo,useState} from 'react';
import {scopedHeldClinicalRoster,type HeldClinicalRosterRecord,type ResolvedClinicalRosterRecord} from '../services/clinicalRosterEvidence';
import {providerProfileHref} from '../navigation/providerProfileUrl';
export function HeldClinicalRosterFields({row}:{row:HeldClinicalRosterRecord}){
 const url=/^https:\/\/(data\.mo\.gov|ohiohealthems\.com)\//.test(row.sourceUrl)?row.sourceUrl:undefined;
 return <article className="pr-source-tile" data-source-row={row.id}>
  <h4>{row.agency||'Agency not reported'}</h4>
  <p><strong>{row.person||'Physician not reported'}</strong> · {row.role||'Role not reported'}</p>
  <p>{[row.street,row.city,row.reportedState??(row.state==='OH'?'OH':undefined),row.zip].filter(Boolean).join(', ')}</p>
  {row.credential&&<p>Source credential: {row.credential} · {row.classification??row.rosterScope}</p>}
  {row.reportedCounty&&<p>Source-listed county: {row.reportedCounty}{row.sourceCounty?' · County FIPS '+row.sourceCounty:' · County association unresolved'}</p>}
  <p>Source observed: {row.observedOn} · {row.disposition.replaceAll('_',' ')}</p>
  <p className="pr-muted">Source-reported relationship only. Canonical provider assignment, physician NPI, appointment tenure and clinical outcomes are not verified by this record.</p>
  {url&&<a href={url} target="_blank" rel="noreferrer">Original medical direction roster</a>}
 </article>;
}
export function HeldClinicalRosterDirectory({rows,resolved,state,county}:{rows?:HeldClinicalRosterRecord[];resolved?:ResolvedClinicalRosterRecord[];state:string;county?:string}){
 const [open,setOpen]=useState(false);
 const [search,setSearch]=useState('');
 const [limit,setLimit]=useState(25);
 const scoped=useMemo(()=>scopedHeldClinicalRoster(rows??[],state,county),[rows,state,county]);
 const delivered=(resolved??[]).filter(row=>(state==='all'||row.state===state)&&(!county||row.sourceCounty===county));
 const matches=useMemo(()=>scoped.filter(r=>!search.trim()||[r.agency,r.person,r.credential,r.city,r.reportedCounty].join(' ').toLowerCase().includes(search.trim().toLowerCase())),[scoped,search]);
 return <details className="pr-panel min-w-0" open={open} onToggle={e=>setOpen(e.currentTarget.open)} data-testid="held-clinical-roster">
  <summary>Retained medical direction roster observations awaiting provider reconciliation</summary>
  <p className="pr-muted">These independently sourced roster observations are not counted as verified provider relationships. County filtering uses the source-reported county, not an unverified candidate or service area.</p>
  {open&&(!rows?<p role="status">Retained roster observations unavailable in this edition.</p>:<>
   <p>{scoped.length.toLocaleString('en-US')} held source observations in this scope</p>
   {delivered.length>0&&<details><summary>{delivered.length} subsequently reconciled provider relationships</summary><p>Verified operating organization relationships, not physician NPIs or clinical outcomes.</p><ul>{delivered.map(row=><li key={row.id}><a href={providerProfileHref(row.providerRef)+'#people'}>{row.agency}</a> · {row.person} · credential {row.credential}</li>)}</ul></details>}
   <label>Find agency, physician or credential <input value={search} onChange={e=>{setSearch(e.target.value);setLimit(25);}}/></label>
   <p>{matches.length.toLocaleString('en-US')} matching observations</p>
   <div className="pr-source-grid">{matches.slice(0,limit).map(row=><HeldClinicalRosterFields key={row.id} row={row}/>)}</div>
   {!matches.length&&<p>No retained held observations match this selection. This does not establish absence of medical direction.</p>}
   {matches.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+25)}>Show more observations</button>}
  </>)}
 </details>;
}
