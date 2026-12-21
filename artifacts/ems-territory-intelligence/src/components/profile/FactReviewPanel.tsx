import {directoryReviewFacts,type FieldCheck} from '../../services/providerVerification';
import {useProviderSourceContext} from './useProviderSourceContext';
import type {ProviderRef} from '../../services/providerSourceContextCore';
import { validateCorrection } from '../../services/agencyReviewOverlay';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCheck, ExternalLink, FileCheck2, FileSearch, History, MessageSquareText, PencilLine, TriangleAlert, UserCheck } from 'lucide-react';
import type { Agency, AgencyFactEvidenceKey } from '../../types';
import { appendFactReview, effectiveFactValue, fieldValidationState, loadFactReviews, safeSourceUrl, type FactReviewAction, type FactReviewEntry } from '../../services/factReviewStore';
import {ADDRESS_CANDIDATE_FIELD,candidateReviewSource} from '../../services/addressCandidateValidation';
import type {ProfileAddressReview} from '../../services/multiStateAddressReview';
import type {FieldReviewSource} from '../../services/factReviewStore';
import './FactReviewPanel.css';

type Fact = { id: string; label: string; value: string; sourceKey?: AgencyFactEvidenceKey; check?:FieldCheck; candidateSource?:FieldReviewSource };
const text = (v: unknown): string => v === null || v === undefined || v === '' ? 'Not reported' : String(v);
export function reviewableAgencyFacts(a: Agency,candidate?:ProfileAddressReview): Fact[] {
  const f = a.installedFleet;
  return [...[
    {id:'aed.model',label:'AED model',value:text(f?.aedBrand),sourceKey:'aedFleet'},
    {id:'aed.quantity',label:'AED quantity',value:text(f?.aedUnitsCount),sourceKey:'aedFleet'},
    {id:'monitor.model',label:'Monitor / defibrillator model',value:text(f?.defibBrand),sourceKey:'defibrillatorBiomedicalFleet'},
    {id:'monitor.quantity',label:'Monitor / defibrillator quantity',value:text(f?.defibUnitsCount),sourceKey:'defibrillatorBiomedicalFleet'},
    {id:'monitor.age',label:'Monitor fleet age (years)',value:text(f?.defibAgeYears),sourceKey:'defibrillatorBiomedicalFleet'},
    {id:'monitor.warranty',label:'Monitor warranty status',value:text(f?.defibWarrantyStatus),sourceKey:'maintenanceContracts'},
    {id:'cpr.model',label:'Mechanical CPR model',value:text(f?.mechanicalCPR),sourceKey:'verifiedHardware'},
    {id:'cpr.quantity',label:'Mechanical CPR quantity',value:text(f?.cprUnitsCount),sourceKey:'verifiedHardware'},
    {id:'ventilator.model',label:'Transport ventilator model',value:text(f?.transportVentilator),sourceKey:'verifiedHardware'},
    {id:'ventilator.quantity',label:'Ventilator quantity',value:text(f?.ventUnitsCount),sourceKey:'verifiedHardware'},
    {id:'software.epcr',label:'ePCR / CAD combined record',value:text(f?.epcrCadSoftware),sourceKey:'epcrSystem'},
    {id:'software.cad',label:'Dispatch CAD system',value:text(f?.dispatchCadVendor),sourceKey:'communicationsSystems'},
    {id:'software.billing',label:'Billing software',value:text(f?.billingSoftware),sourceKey:'billingSoftware'},
    {id:'contract.vendor',label:'Recorded contract vendor',value:text(a.competitorContract?.vendor),sourceKey:'maintenanceContracts'},
    {id:'contract.end',label:'Contract end date',value:text(a.competitorContract?.contractEndDate),sourceKey:'maintenanceContracts'},
    {id:'identity.address',label:'Agency address',value:text(a.address),sourceKey:'providerAddress'},
    {id:'identity.phone',label:'Headquarters phone',value:text(a.headquartersPhone),sourceKey:'decisionMakers'},
    {id:'operations.calls',label:'Annual calls received',value:text(a.annualCallVolume),sourceKey:'annualCallsReceived'},
    {id:'operations.transports',label:'Annual 911 transports',value:text(a.annual911Transports),sourceKey:'annualEmergencyVolume'},
    {id:'operations.stations',label:'Stations',value:text(a.stationsCount),sourceKey:'stationCount'},
  ].map(f => ({...f, value: a._reviewOriginalValues?.[f.id] ?? f.value})),...(candidate?[{id:ADDRESS_CANDIDATE_FIELD,label:'Government GIS address evidence (review only)',value:candidate.matchedAddress,sourceKey:'providerAddress',candidateSource:candidateReviewSource(candidate)}]:[])] as Fact[];
}
const labels: Record<FactReviewAction,string> = {review:'Review information',confirm:'Record confirmation',correct:'Correct this value',flag:'Flag a discrepancy',note:'Add note'};
type ReviewProps={agency:Agency;requestedFieldId?:string;addressCandidate?:ProfileAddressReview};
export function SavedFactReviewPanel({record,...props}:ReviewProps&{record?:ProviderRef}){
 const query=useProviderSourceContext(record);
 const extra=useMemo(()=>directoryReviewFacts(query.data,record),[record,query.data]);
 return <FactReviewPanel {...props} extra={extra}/>;
}

export const FactReviewPanel: React.FC<ReviewProps&{extra?:Fact[]}> = ({agency,requestedFieldId,addressCandidate,extra}) => {
  const facts = useMemo(()=>[...reviewableAgencyFacts(agency,addressCandidate),...(extra??[])],[agency,addressCandidate,extra]);
  const [entries,setEntries]=useState<FactReviewEntry[]>([]);
  const [loadError,setLoadError]=useState('');
  const [fieldId,setFieldId]=useState(facts[0].id);
  const [filter,setFilter]=useState('all');
  const [action,setAction]=useState<FactReviewAction>('review');
  const [reviewer,setReviewer]=useState('');
  const [method,setMethod]=useState('');
  const [note,setNote]=useState('');
  const [correction,setCorrection]=useState('');
  const [supportingUrl,setSupportingUrl]=useState('');
  const [dirty,setDirty]=useState(false);
  const draftSource=useRef<string|undefined>(undefined);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  useEffect(()=>{
    setEntries([]); setLoadError(''); setDirty(false);draftSource.current=undefined; setFieldId(facts.some(f=>f.id===requestedFieldId)?requestedFieldId!:facts[0].id);
    setReviewer(''); setMethod('');setNote('');setCorrection('');setSupportingUrl('');setMessage('');setError('');
    try {setEntries([...new Map([...(agency._factReviews ?? []), ...loadFactReviews(agency.id)].map(e => [e.id,e])).values()].sort((a,b) => a.reviewedAt.localeCompare(b.reviewedAt))); } catch(e){setLoadError(e instanceof Error?e.message:'Review history is unavailable.');}
  },[agency.id]);
  useEffect(() => {
    setEntries(previous => [...new Map([...(agency._factReviews ?? []), ...previous].map(e => [e.id,e])).values()].sort((a,b) => a.reviewedAt.localeCompare(b.reviewedAt)));
  }, [agency._factReviews]);
  useEffect(()=>{
    window.dispatchEvent(new CustomEvent('agency-profile-review-dirty',{detail:dirty}));
    return ()=>{window.dispatchEvent(new CustomEvent('agency-profile-review-dirty',{detail:false}));};
  },[dirty]);
  useEffect(()=>{
    if(!dirty)return;
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();};
    window.addEventListener('beforeunload',warn); return()=>window.removeEventListener('beforeunload',warn);
  },[dirty]);
  const selected=facts.find(f=>f.id===fieldId),fact=selected??facts[0];
  const candidateField=fact.id===ADDRESS_CANDIDATE_FIELD;
  const factSource=(f:Fact)=>f.candidateSource??(f.sourceKey?agency.factEvidence?.[f.sourceKey]:undefined);
  const history=entries.filter(e=>e.fieldId===fact.id);
  const source=factSource(fact);
  const sourceUrl=safeSourceUrl(source?.sourceUrl);
  const current=effectiveFactValue(fact.value,history);
  const status=fieldValidationState(fact.value,current,history,source);
  const factState=(f:Fact)=>{const h=entries.filter(e=>e.fieldId===f.id);return fieldValidationState(f.value,effectiveFactValue(f.value,h),h,factSource(f));};
  const changeFact=(id:string)=>{
    if(dirty&&!window.confirm('Discard the unsaved review for this fact?'))return;
    setFieldId(id);setAction(facts.find(f=>f.id===id)?.check?'note':'review');setDirty(false);draftSource.current=undefined;setNote('');setCorrection('');setSupportingUrl('');setMessage('');setError('');
  };
  const save=(e:React.FormEvent)=>{
    e.preventDefault();setError('');setMessage('');
    if(!selected){setError('The selected evidence is no longer current. Select another fact before saving.');return;}
    if(fact.check&&(!['note','flag'].includes(action)||draftSource.current!==source?.sourceRecordId)){
      setError('Select the current directory question and save a note or a flag.');return;
    }
    if(candidateField&&dirty&&draftSource.current!==source?.sourceRecordId){setError('GIS evidence changed while you were reviewing it. Select the fact again and review the current source.');return;}
    if(candidateField&&(!addressCandidate||action==='correct')){setError('GIS evidence is review-only; it cannot overwrite the registry address or map coordinates.');return;}
    if(action==='confirm'&&current==='Not reported'){setError('A missing value cannot be confirmed. Record a correction and its basis first.');return;}
    if((action==='flag'||action==='note'||action==='confirm'||action==='correct')&&!note.trim()){setError('Record the basis for this review, including what you independently checked.');return;}
    if(supportingUrl&&!safeSourceUrl(supportingUrl)){setError('Use a valid http or https supporting link.');return;}
    try {
      if(action==='correct') validateCorrection(fact.id, correction.trim());
      const next=appendFactReview({
        id:crypto.randomUUID(),agencyId:agency.id,fieldId:fact.id,action,
        originalValue:fact.value,previousValue:current,
        ...(action==='correct'?{correctedValue:correction.trim()}:{}),
        reviewer:reviewer.trim(),method:method.trim(),note:note.trim(),
        supportingUrl:supportingUrl.trim()||undefined,
        sourceName:source?.sourceName,sourceUrl,sourceKind:source?.sourceKind,sourcePeriod:source?.reportingPeriod,sourceRecordId:source?.sourceRecordId,
        reviewedAt:new Date().toISOString(),
      });
      setEntries([...new Map([...(agency._factReviews ?? []), ...next].map(e => [e.id,e])).values()]);setDirty(false);draftSource.current=undefined;setNote('');setCorrection('');setSupportingUrl('');
      setMessage(fact.check?'Field response saved on this device. Published classifications and scores are unchanged.':candidateField?'Address evidence review saved on this device and queued for synchronization. No map pin or registry address was changed.':'Saved on this device. Corrections now update the profile and calculations; imported values remain in history.');
    } catch(e){setError(e instanceof Error?e.message:'Review could not be saved.');}
  };
  return <section className="fact-review" data-testid="fact-review-panel" aria-labelledby="fact-review-title">
    <header className="fr-heading"><div><span className="fr-eyebrow"><FileSearch size={16} aria-hidden="true"/>Record details</span><h2 id="fact-review-title">Recorded values and sources</h2><p>Independently validate each individual fact. A source link or an imported verification flag is not an end-user confirmation. Missing values remain not reported.</p></div><span className="fr-local">Change history</span></header>
    {loadError&&<p role="alert" className="fr-error">{loadError} Saving is blocked to protect existing history.</p>}
    <div className="fr-workspace">
      <div className="fr-list">
        <label className="fr-desktop-filter">Show facts<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All facts</option><option value="needs">Requires validation</option><option value="reviewed">User validated or corrected</option></select></label>
        <label className="fr-mobile-picker">Fact to review<select value={fact.id} onChange={e=>changeFact(e.target.value)} data-testid="select-review-fact-mobile">{facts.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
        <div className="fr-facts">{facts.filter(f=>filter==='all'||(filter==='reviewed'?['User confirmed this value','User-reported correction'].includes(factState(f)):!['User confirmed this value','User-reported correction'].includes(factState(f)))).map(f=>{
          const reviews=entries.filter(e=>e.fieldId===f.id);
          const hasSource=Boolean(factSource(f));
           return <button key={f.id} type="button" aria-pressed={f.id===fact.id} onClick={()=>changeFact(f.id)} data-testid={`review-fact-${f.id}`} data-source={hasSource?'yes':undefined}><span className="fr-fact-label">{f.label}</span><strong>{effectiveFactValue(f.value,reviews)}</strong><span className="fr-fact-marks">{hasSource&&<span className="fr-mark fr-mark--source"><FileCheck2 size={13} aria-hidden="true"/>Source</span>}<span className="fr-mark">{factState(f)}</span></span></button>;
        })}</div>
      </div>
      <div className="fr-detail">
         <h3>{fact.label}</h3><p className="fr-hint" data-testid="fact-validation-state">{status}</p><div className="fr-zones"><div className="fr-zone fr-zone--source"><p className="fr-zone-label"><FileCheck2 size={15} aria-hidden="true"/>Record</p><dl className="fr-values"><div><dt>Imported value</dt><dd>{fact.value}</dd></div></dl>
         {source&&<div className="fr-source">{source.sourceKind&&<span>Type <strong>{source.sourceKind}</strong></span>}{source.sourceName&&<span>{source.sourceName}</span>}{source.reportingPeriod&&<span>Period {source.reportingPeriod}</span>}{sourceUrl&&<a href={sourceUrl} target="_blank" rel="noopener noreferrer">View source<ExternalLink size={14} aria-hidden="true"/></a>}</div>}</div><div className="fr-zone fr-zone--review"><p className="fr-zone-label"><UserCheck size={15} aria-hidden="true"/>Entry details</p><dl className="fr-values"><div><dt>Current value</dt><dd>{current}</dd></div></dl></div></div>
        {!selected&&<p role="alert" className="fr-error">Previously selected evidence is no longer available. Select a current fact.</p>}
        {fact.check&&<div className="fr-hint" data-testid="directory-review-question">
          <strong>{fact.check.question}</strong><p>{fact.check.request}</p>
          <p>Include the answer, source and effective date. A note or flag records a field response only. It does not change the directory, map or scores.</p>
        </div>}
        {candidateField&&<p className="fr-hint">Confirm only the independently checked address evidence. This does not confirm a station, suite, operating status or map pin. To correct the registry address, select Agency address instead.</p>}
        <form onSubmit={save} onChange={()=>{if(!dirty)draftSource.current=source?.sourceRecordId;setDirty(true);setMessage('');}}>
          <label>Review action<select value={action} onChange={e=>setAction(e.target.value as FactReviewAction)} data-testid="fact-review-action">{Object.entries(labels).filter(([id])=>fact.check?['note','flag'].includes(id):!candidateField||id!=='correct').map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label>
          <div className="fr-form-grid"><label>Reviewer name<input required maxLength={120} value={reviewer} onChange={e=>setReviewer(e.target.value)} autoComplete="name" data-testid="fact-review-reviewer"/></label><label>Review method<input required maxLength={240} placeholder="e.g. agency phone call, document review" value={method} onChange={e=>setMethod(e.target.value)} data-testid="fact-review-method"/></label></div>
           <p className="fr-hint">Name and method are saved with this entry. Changes save on this device and queue for acknowledgment; reviewer identity is self-entered.</p>
          {action==='correct'&&!candidateField&&!fact.check&&<label>Corrected value<input required maxLength={2000} value={correction} onChange={e=>setCorrection(e.target.value)} data-testid="fact-review-correction"/><span className="fr-hint">Original values and previous corrections remain in history. Valid corrections update the profile, equipment totals, scoring, and exports.</span></label>}
           <label>Independent verification basis / notes<textarea rows={3} maxLength={4000} required={action==='flag'||action==='note'||action==='confirm'||action==='correct'} value={note} onChange={e=>setNote(e.target.value)} data-testid="fact-review-note"/></label>
          <label>Supporting link <span className="fr-hint">(optional)</span><input type="url" maxLength={2000} placeholder="https://" value={supportingUrl} onChange={e=>setSupportingUrl(e.target.value)}/></label>
          {error&&<p role="alert" className="fr-error">{error}</p>}{message&&<p role="status" className="fr-success">{message}</p>}
           <div className="fr-save"><span>{dirty?'Unsaved changes':'Changes apply to this fact only'}</span><button disabled={!!loadError||!selected||candidateField&&action==='correct'} type="submit" data-testid="save-fact-review">{action==='confirm'?<CheckCheck size={16}/>:action==='correct'?<PencilLine size={16}/>:action==='flag'?<TriangleAlert size={16}/>:<MessageSquareText size={16}/>}Save entry</button></div>
        </form>
         <details className="fr-history" open={history.length>0}><summary><History size={16} aria-hidden="true"/>Change history ({history.length})</summary>{history.length===0?<p>No entries recorded for this fact.</p>:<ol>{[...history].reverse().map(e=><li key={e.id}><strong>{labels[e.action]}</strong><span>{e.reviewer} · {new Date(e.reviewedAt).toLocaleString()}</span><span>Method: {e.method}</span><span>Original: {e.originalValue} · Previous: {e.previousValue}</span>{e.correctedValue&&<span>Correction: {e.correctedValue}</span>}<span>Source: {e.sourceName||'Not attached'} · {e.sourceKind||'Type not specified'} · {e.sourcePeriod||'Period not stated'}</span>{safeSourceUrl(e.sourceUrl)&&<a href={safeSourceUrl(e.sourceUrl)} target="_blank" rel="noopener noreferrer">Original source ↗</a>}{e.note&&<p>{e.note}</p>}{safeSourceUrl(e.supportingUrl)&&<a href={safeSourceUrl(e.supportingUrl)} target="_blank" rel="noopener noreferrer">Supporting record ↗</a>}</li>)}</ol>}</details>
      </div>
    </div>
  </section>;
};
