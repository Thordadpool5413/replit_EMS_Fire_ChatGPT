import {ProviderFieldChecks} from './ProviderFieldChecks';
import {ProductAccountQualificationPanel} from './ProductAccountQualificationPanel';
import stationArt from '../../assets/provider-station-art.webp';
import fireArt from '../../assets/provider-fire-art.webp';
import emsArt from '../../assets/provider-ems-art.webp';
import { DiscoveryEvidenceChart, factsInCategory } from './DiscoveryEvidenceChart';
import { DiscoveryPractice, practiceRoles, type PracticeRole } from './DiscoveryPractice';
import { useAuth } from '@workspace/replit-auth-web';
import './DiscoveryCoach.css';
import { useDiscoverySources } from '../../services/useDiscoverySources';
import { linkedBillingOrganization, providerEvidenceNerisId } from '../../data/providerProfileEvidence';
import type { RegistryIdentity } from '../../services/registryAccountLink';
import type { ProviderEvidence } from '../../data/providerProfileEvidence';
import { discoveryFacts } from '../../services/discoveryEvidence';
import {discoveryInputBinding,mergeDiscoverySourceContext,serializeDiscoveryCoachFacts,matchesDiscoverySourceSearch,equipmentComparisonFacts,type DiscoveryContextFact} from '../../services/discoverySourceContext';
import {useProviderSourceContext} from './useProviderSourceContext';
import {sameProvider} from '../../services/providerSourceContextCore';
import {CommercialOpportunitySummary} from './CommercialOpportunitySummary';
import {useOpportunityClock} from '../../hooks/useOpportunityDay';
import {safeLineageLink} from '../../services/publicFieldLineage';
import type {ProviderProfileRef} from '../../navigation/providerProfileUrl';
import { ZOLL_PRODUCTS } from '../../data/zollProducts';
import React, { useEffect, useState } from 'react';
import { MessagesSquare, FileSearch, Scale, Quote, Send, Headphones, UserRound } from 'lucide-react';
import { discoveryLibrary } from '../../data/discoveryLibrary';

type Turn = {role:'user'|'assistant'; content:string};
type Mode = 'ask' | 'practice' | 'coach';
function Session({facts,agency, stakeholder, topic, objection, mode, onUnavailable}: {facts:DiscoveryContextFact[];agency:string;stakeholder:string;topic:string;objection:string;mode:Mode;onUnavailable:()=>void}) {
  const [history,setHistory]=useState<Turn[]>([]);
  const [input,setInput]=useState(''), [busy,setBusy]=useState(false), [error,setError]=useState('');
  async function send(message:string) {
    if (!message.trim() || busy) return;
    const turns:Turn[]=[...history,{role:'user',content:message.trim()}];
    setBusy(true);setError('');
    try {
      const response=await fetch('/api/discovery/coach',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({facts:serializeDiscoveryCoachFacts(facts,message),agency,stakeholder,topic,objection,mode,history:turns.slice(-15)})});
      if (response.status===401 || response.status===403) {onUnavailable();return;}
      const data=await response.json();
      if (!response.ok || !data.text) throw Error(data.error || 'Coaching unavailable.');
      setHistory([...turns,{role:'assistant',content:data.text}]);setInput('');
    } catch(e) {setError(e instanceof Error?e.message:'Unable to reach coach.');} finally {setBusy(false);}
  }
  return <div className="space-y-2"><p>{mode==='practice'?'Fictional role-play. Respond as yourself or ask for listening feedback.':mode==='ask'?'Ask about the public evidence shown here.':'Ask for one question or describe what the stakeholder said.'} Messages are sent to OpenAI. Leave patient information out.</p>
    <div className="discovery-transcript" aria-live="polite">{history.map((turn,i)=><p data-speaker={turn.role} key={i}><strong>{turn.role==='user'?'You':mode==='practice'?stakeholder:'Coach'}</strong> · {turn.content}</p>)}</div>
    {!history.length && <button className="workspace-button" disabled={busy} onClick={()=>send(mode==='practice'?'Start the scenario.':mode==='ask'?'Summarize the latest supplied evidence with dates and sources.':'Suggest an opening question.')}>{mode==='practice'?'Start role-play':mode==='ask'?'Summarize evidence':'Suggest an opener'}</button>}
    <label className="block">Your message<textarea className="block w-full" maxLength={2500} value={input} onChange={e=>setInput(e.target.value)}/></label>
    <button className="workspace-button" disabled={busy||!input.trim()} onClick={()=>send(input)}><Send size={15} aria-hidden="true"/> {busy?'Thinking…':'Send'}</button>
    {error && <p role="alert">{error}</p>}
  </div>;
}
export function DiscoveryCoach({agency,evidence,identity,billingNpi,providerRef}:{agency:string;billingNpi?:string|null;evidence?:ProviderEvidence;identity?:RegistryIdentity;providerRef?:ProviderProfileRef}) {
  const [index,setIndex]=useState(0),[role,setRole]=useState<PracticeRole>('Training captain'),[mode,setMode]=useState<Mode>('ask');
  const {isAuthenticated,isLoading}=useAuth();
  const [unavailable,setUnavailable]=useState(false);
  const live=isAuthenticated && !unavailable;
  const binding=discoveryInputBinding(providerRef,identity,evidence);
  const {ref,key}=binding;
  const safeIdentity=binding.identity,safeEvidence=binding.evidence;
  const npi=binding.identityConflict||binding.evidenceConflict?undefined:billingNpi === undefined ? (safeIdentity?.sourceName==='NPPES' ? safeIdentity.identifier : linkedBillingOrganization(key,safeEvidence)) : billingNpi;
  const sources=useDiscoverySources(npi || undefined,binding.identityConflict?undefined:safeEvidence?.registryKey ?? key,safeIdentity?.sourceName==='NERIS'?safeIdentity.identifier:providerEvidenceNerisId(safeEvidence),ref);
  const sourceContext=useProviderSourceContext(ref);
  const boundContext=sourceContext.data&&ref&&sameProvider(sourceContext.data.provider.ref,ref)?sourceContext.data:undefined;
  const {now}=useOpportunityClock(boundContext?.commercialQualification?.map(q=>q.noticeEvidence?.deadlineAt)??[]);
  const allFacts=mergeDiscoverySourceContext([...discoveryFacts(safeEvidence,safeIdentity,now),...sources.facts],ref,boundContext,now);
  const [category,setCategory]=useState('');
  const facts=factsInCategory(allFacts,category) as DiscoveryContextFact[];
  const artwork=safeEvidence?.combinedServices?stationArt:safeIdentity?.sourceName==='NERIS'||safeIdentity?.sourceName==='USFA NFDR'?fireArt:safeIdentity?.sourceName==='NPPES'?emsArt:stationArt;
  const factKey=(f:DiscoveryContextFact)=>f.sourceContext?.observationId??JSON.stringify([f.topic,f.source.url,f.source.date,f.detail]);

  const [selected,setSelected]=useState('all'),[evidenceSearch,setEvidenceSearch]=useState('');
  const catalogMatches=evidenceSearch.trim()?facts.filter(f=>matchesDiscoverySourceSearch(f,evidenceSearch)):facts;
  useEffect(()=>{if(selected!=='all'&&!facts.some(f=>factKey(f)===selected))setSelected('all');},[facts,selected]);
  const [deviceKey,setDevice]=useState(''),[product,setProduct]=useState(''),[task,setTask]=useState('');
  const comparisonFacts=equipmentComparisonFacts(allFacts);
  const selectedDevice=comparisonFacts.find(f=>factKey(f)===deviceKey);
  const device=selectedDevice?.detail??'';
  const [topic,question,objection,more,empathy]=discoveryLibrary[index];
  return <section className="pr-panel space-y-3 discovery-room"><header className="discovery-banner"><div><MessagesSquare size={28} aria-hidden="true"/><h2>Discovery</h2><p>{agency}</p></div><img src={artwork} alt="" /></header>
    <h3 className="discovery-heading"><FileSearch aria-hidden="true"/>{live?'Ask this profile':'Explore profile evidence'}</h3>
    <DiscoveryEvidenceChart facts={allFacts} category={category} select={value=>{setCategory(value);setSelected('all');}}/>
    {(binding.identityConflict||binding.evidenceConflict)&&<p role="status">Some source records were withheld because their provider identity did not agree with this profile.</p>}
    {sources.loading && <p role="status">Loading matched sources…</p>}
    {ref&&sourceContext.isPending&&<p role="status">Loading the provider's retained source evidence…</p>}
    {ref&&sourceContext.isError&&<p role="status">Retained provider evidence could not be loaded. <button onClick={()=>void sourceContext.refetch()}>Retry</button></p>}
    {!!sourceContext.data?.unavailable.length&&<p role="status">Some retained sources could not be loaded: {sourceContext.data.unavailable.join('; ')}.</p>}
    {sources.unavailable && <p role="status">Sources currently unavailable: {sources.unavailable}.</p>}
    {sources.partial && <p>Partial purchasing results.</p>}
    <label className="block">Find retained evidence <input value={evidenceSearch} maxLength={180} placeholder="Source ID, model, contract, field or value" onChange={e=>{setEvidenceSearch(e.target.value);setSelected('all');}} /></label>
    <label className="block">Public evidence <select value={selected} onChange={e=>setSelected(e.target.value)}><option value="all">{category || 'All available records'} ({facts.length})</option>{catalogMatches.map((f,i)=><option key={i} value={factKey(f)}>{f.topic} · {f.detail.slice(0,70)} · {f.source.date}</option>)}</select></label>
    {evidenceSearch.trim()&&<p role="status">{catalogMatches.length} matching records. Select a record to review its source fields.</p>}
    {facts.length ? <section key={selected} aria-label={selected==='all'?(evidenceSearch.trim()?'Matching source evidence':'Latest dated evidence'):'Selected public evidence'} data-testid="discovery-visible-source-evidence" className="space-y-2 min-w-0"><h4>{selected==='all'?(evidenceSearch.trim()?'Matching source evidence':'Latest dated evidence'):'Selected record'}</h4>{(selected==='all'?catalogMatches.slice(0,5):facts.filter(f=>factKey(f)===selected)).map((f,i)=>{
      const link=safeLineageLink(f.source.url),context=f.sourceContext;
      return <div key={factKey(f)+':'+i} className="space-y-1 break-words" data-discovery-source-record={context?.sourceRecordId} data-observation-id={context?.observationId} data-revision-id={context?.revisionId}>
        <p>{f.detail}</p><small>{f.source.label} · {f.source.date}{link&&<> · <a href={link} target="_blank" rel="noreferrer">Original source</a></>}</small>
        {context&&<p className="text-xs">{context.limitation}</p>}
        {selected!=='all'&&!!f.fields?.length&&<details open><summary>Retained source values</summary><dl>{f.fields.map(field=><div key={field.path} data-source-field={field.field}><dt>{field.path}</dt><dd className="break-all">{String(field.value)}</dd></div>)}</dl></details>}
      </div>;
    })}</section>:<p>No matched public evidence is loaded for this profile.</p>}
    {boundContext&&<p><a href={boundContext.provider.route+'#sources'}>Open all provider source observations</a>. Related physician records, billing identities and geographic context retain their own scope.</p>}

    <ProviderFieldChecks record={ref} context={boundContext}/>
    {boundContext&&<ProductAccountQualificationPanel key={boundContext.provider.key} context={boundContext}/>}
    {boundContext?.commercialQualification&&<CommercialOpportunitySummary items={boundContext.commercialQualification} showEmpty={false}/>}
    <details className="discovery-fold"><summary><Scale aria-hidden="true"/>Compare equipment for a crew evaluation</summary>
    <p className="text-xs">Structured equipment records only; the dated record may be historical or proposed, not a current installed device. Funding and procurement document mentions remain in the public evidence catalog for research.</p>
    <label className="block">Structured equipment record <select value={selectedDevice?deviceKey:''} onChange={e=>setDevice(e.target.value)}><option value="">Select equipment record</option>{comparisonFacts.map((f,i)=><option key={i} value={factKey(f)}>{f.detail.slice(0,90)}</option>)}</select></label>
    <label className="block">ZOLL model to evaluate <select value={product} onChange={e=>setProduct(e.target.value)}><option value="">Select model</option>{Object.values(ZOLL_PRODUCTS).map(p=><option key={p.id}>{p.name}</option>)}</select></label>
    <label className="block">Task the crew wants to evaluate <input value={task} onChange={e=>setTask(e.target.value)} maxLength={200}/></label>
    {device && product && <div className="grid gap-2 sm:grid-cols-2">
      <article className="pr-panel"><strong>Department record for verification</strong><p>{device}</p>{selectedDevice&&<><small>{selectedDevice.source.label} · {selectedDevice.source.date}</small><p>{selectedDevice.sourceContext?.limitation??'Verify the current ownership, configuration and status against the original source before comparing.'}</p></>}
      {/\bLIFEPAK 15\b/i.test(device.split(' · ').slice(0,2).join(' ')) && <p>Stryker lists 18.5 lb fully featured with two batteries and roll paper. Source: LIFEPAK 15 data sheet.</p>}</article>
      <article className="pr-panel"><strong>{product}</strong>
      {product===ZOLL_PRODUCTS['x-series-advanced'].name ? <p>ZOLL lists 10.6 lb without battery and paper. The factory-refurbished package lists a SurePower II battery. Source: X Series Advanced Operator’s Guide, appendix A, and ZOLL ExpertCare package list.</p>:<p>Configuration-specific accessory requirements need confirmation.</p>}</article>
      <p>Compare weights with the same installed accessories. Confirm mount, power supply and cables for each vehicle.</p></div>}
    {task && product && device && <p>Use the same setup and crew-defined task on both configurations: <strong>{task}</strong>. Record the steps, accessories required, and crew observations for each. Confirm installed options on both devices.</p>}</details>
    <label className="block">Conversation topic <select value={index} onChange={e=>setIndex(Number(e.target.value))}>{discoveryLibrary.map(([label],i)=><option value={i} key={label}>{label}</option>)}</select></label>
    <h3 className="discovery-question"><Quote aria-hidden="true"/>{question}</h3>
    <label className="block"><UserRound size={16} aria-hidden="true"/> Stakeholder <select value={role} onChange={e=>setRole(e.target.value as PracticeRole)}>{practiceRoles.map(r=><option key={r}>{r}</option>)}</select></label>
    {isLoading?<p role="status">Preparing practice…</p>:live?<><details className="discovery-fold"><summary><Headphones aria-hidden="true"/>Practice objection · “{objection}”</summary>
    <p><strong>Tell me more</strong> · {more}</p><p><strong>Feel, felt, found</strong> · {empathy}</p></details>
    <label className="block">AI mode <select value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="ask">Ask this profile</option><option value="coach">Ask a discovery coach</option><option value="practice">Practice with a stakeholder</option></select></label>
    <Session facts={selected==='all'?facts:facts.filter(f=>factKey(f)===selected)} key={[agency,role,index,mode,category,selected].join('|')} agency={agency} stakeholder={role} topic={topic} objection={objection} mode={mode} onUnavailable={()=>setUnavailable(true)}/>
    </>:<DiscoveryPractice key={[agency,key,role,index].join('|')} role={role} scenario={discoveryLibrary[index]} source={facts.find(f=>factKey(f)===selected)?.source}/>}
  </section>;
}
