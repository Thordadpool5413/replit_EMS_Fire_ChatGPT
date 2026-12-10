import React,{useEffect,useRef,useState} from 'react';
import {exactFederalAwardId,type FederalAwardDetails,type FederalCandidate,type FederalPage} from '../services/federalDiscoveryContract';
import {loadFederalDiscovery} from '../services/federalSpendingDiscovery';

const currency=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
export function FederalAwardDetailsFields({details:d}:{details?:FederalAwardDetails}){
 if(!d)return null;
 const values:[string,string|null][]=[
  ['Legal recipient UEI',d.recipientUei],['Historical DUNS',d.recipientDuns],['USAspending recipient ID',d.recipientId],
  ['Recipient-address county',d.recipientCounty],['Recipient-address county code',d.recipientCountyCode],
  ['Primary place of performance country',d.performanceCountry],['Primary place of performance state',d.performanceState],['Primary place of performance city',d.performanceCity],['Primary place of performance county',d.performanceCounty],['Primary place of performance county code',d.performanceCountyCode],
  ['Awarding subagency',d.awardingSubAgency],['Funding agency',d.fundingAgency],['Funding subagency',d.fundingSubAgency],['Assistance listing',d.assistanceListing],['NAICS code',d.naicsCode],['Product or service code',d.pscCode],
  ['Reported total outlays',d.totalOutlays===null?null:currency.format(d.totalOutlays)],['Last modified by source',d.lastModifiedDate],
 ];
 return <details data-testid="federal-award-native-details" className="min-w-0 break-words"><summary>Federal recipient, geography and financial evidence</summary>
  <dl>{values.map(([label,value])=><React.Fragment key={label}><dt>{label}</dt><dd>{value??'Not reported'}</dd></React.Fragment>)}</dl>
  <p className="pr-muted">Recipient address and primary place of performance are distinct source-reported locations. Neither establishes provider ownership, service territory or installed equipment. Outlays are not available funds or local purchasing authority.</p>
 </details>;
}
export function FederalAwardCandidateEvidence({candidate:c,sourceState,sourceRecipient}:{candidate:FederalCandidate;sourceState?:string;sourceRecipient?:string}){
 return <article className="pr-source-tile min-w-0 break-words" data-testid="exact-federal-award-candidate">
  <h4>{c.recipient} · {c.city?c.city+', ':''}{c.state}</h4>
  <p>Exact returned award: {c.awardNumber} · {c.kind==='grant'?'Federal assistance award':'Federal contract award'}</p><p>Native award identity: {c.id}</p>
  <p>Reported USAspending amount: {c.awardAmount===null?'Not reported':currency.format(c.awardAmount)}</p>
  <p>Performance dates: {c.startDate??'Not reported'} to {c.endDate??'Not reported'}</p>
  {sourceState&&c.state!==sourceState&&<p role="status">Recipient state differs from the retained source. Review before associating.</p>}
  {sourceRecipient&&<p>Retained recipient: {sourceRecipient}. Federal legal recipient: {c.recipient}. Confirm their historical relationship.</p>}
  <p>{c.awardingAgency??'Awarding agency not reported'}</p>
  {c.description&&<p>{c.description}</p>}
  <FederalAwardDetailsFields details={c.details}/>
  <a href={c.sourceUrl} target="_blank" rel="noreferrer">Open original USAspending award</a>
  <p className="pr-muted">Award identity research only. No verified operating-provider relationship, open bid, available balance, inventory or current purchasing opportunity is inferred.</p>
 </article>;
}
// Explicitly requested live research, never an automatic lookup for every rendered ledger row.
export function FederalAwardEvidenceLookup({awardNumber,sourceState,sourceRecipient}:{awardNumber:string;sourceState?:string;sourceRecipient?:string}){
 const awardId=exactFederalAwardId(awardNumber);
 const [result,setResult]=useState<FederalPage>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const request=useRef<AbortController|undefined>(undefined);
 useEffect(()=>{setResult(undefined);setError('');setBusy(false);return()=>{request.current?.abort();request.current=undefined;};},[awardId]);
 useEffect(()=>{if(!result)return;const timer=window.setTimeout(()=>{setResult(undefined);setError('Source retrieval expired. Check again.');},Math.max(0,Date.parse(result.fetchedAt)+16*60_000-Date.now()));return()=>window.clearTimeout(timer);},[result]);
 async function run(page=1){
  if(!awardId)return;
  request.current?.abort();const controller=new AbortController();request.current=controller;
  setResult(undefined);setError('');setBusy(true);
  try{const p=await loadFederalDiscovery({state:'all',fromYear:2008,topic:'grants',page,awardId},controller.signal);
   if(request.current===controller&&!controller.signal.aborted)setResult(p);
  }catch{if(request.current===controller&&!controller.signal.aborted)setError('Federal award lookup unavailable or invalid. No evidence was inferred.');}
  finally{if(request.current===controller)setBusy(false);}
 }
 if(!awardId)return null;
 return <div className="min-w-0 space-y-2" data-testid="federal-exact-award-lookup">
  <button type="button" className="workspace-button" disabled={busy} onClick={()=>void run()}>{busy?'Checking federal award…':'Check exact federal award'}</button>
  {error&&<p role="alert">{error}</p>}
  {result&&<div>
   <p>USAspending · {new Date(result.fetchedAt).toLocaleString()} · page {result.query.page}. AFG listing 97.044; domestic state/DC recipients; activity since January 2008. Older awards require separate historical acquisition.</p>
   <p>{result.sourceRows} source rows · {result.withheld} withheld · {result.duplicates} duplicates · {result.warnings} source messages.</p>
   {(result.nextPage!==null||result.scopeCapped||result.warnings>0||result.withheld>0)&&<p role="status">Incomplete or limited source scope. Do not treat a returned candidate as unique.</p>}
   {!result.candidates.length&&<p>No validated exact matches on this page. This does not establish absence of an award or funding.</p>}
   {result.candidates.map(candidate=><FederalAwardCandidateEvidence key={candidate.id} candidate={candidate} sourceState={sourceState} sourceRecipient={sourceRecipient}/>)}
   {result.query.page>1&&<button type="button" className="workspace-button" onClick={()=>void run(result.query.page-1)}>Previous source page</button>}
   {result.nextPage!==null&&<button type="button" className="workspace-button" onClick={()=>void run(result.nextPage!)}>Next source page</button>}
  </div>}
 </div>;
}
