import {PrivateSourceReview} from "./PrivateSourceReview";
import { useEffect, useState, type FormEvent } from 'react';
import { workspaceHeaders, workspaceId, authorizedMember } from '../services/privateSession';
import { parseProviderProfileRef, providerProfileHref } from '../navigation/providerProfileUrl';

const topics:Record<string,string>={
 departmentregistry:'Registry key',provideraddress:'Reported address',
 organization:'Organization',operations:'Operations',vehicles:'Fleet count',finance:'Financial period',purchasing:'Purchasing authority',
 operator:'Staffing agency',medical:'Medical oversight',leadership:'Operations leadership',fleet:'Equipment',outcome:'Clinical outcome',grant:'Grant recipient'};
const fields:Record<string,string[]>={
 departmentregistry:['value'],provideraddress:['value'],
 organization:['parent','relationship','site','effective'],operations:['service','level','transport','staffing','area'],
 vehicles:['apparatus','units','assignment'],finance:['entity','category','amount','currency','start','end'],
 purchasing:['leader','role','scope','effective'],operator:['operator','site'],medical:['director','base'],leadership:['leader','role'],grant:['recipient','award'],fleet:['equipment','custodian','units','replacement'],outcome:['measure','start','end','numerator','denominator']};
const supplements:Record<string,string[]>={
 "fleet": [
  "manufacturer",
  "owner",
  "purchased",
  "deployed",
  "warranty",
  "replaceDate",
  "model",
  "competitor",
  "price",
  "currency",
  "serviceEnd",
  "station",
  "apparatusId",
  "deployment"
 ],
 "outcome": [
  "cohort",
  "population",
  "definition",
  "unit",
  "registry"
 ],
 "medical": [
  "contact",
  "effective",
  "through",
  "authority"
 ],
 "leadership": [
  "contact",
  "authority",
  "effective",
  "through"
 ],
 "purchasing": [
  "contact",
  "through",
  "limitAmount",
  "currency"
 ],
 "operations": [
  "crew",
  "calls",
  "transports",
  "year",
  "mutualAid",
  "station"
 ],
 "finance": [
  "payer",
  "billingId",
  "basis",
  "fiscalYear"
 ],
 "grant": [
  "amount",
  "currency",
  "awarded",
  "purpose"
 ],
 "organization": [
  "through",
  "legalId"
 ],
 "vehicles": [
  "station",
  "frontline",
  "reserve"
 ]
};
const labels:Record<string,string>={
 value:'Reported value',
model:"Model",
competitor:"Competing manufacturer",
price:"Unit purchase price",
serviceEnd:"Service contract ends",
station:"Assigned station",
apparatusId:"Apparatus identifier",
deployment:"Deployment status",
crew:"Crew size",
calls:"Annual EMS calls",
transports:"Annual transports",
year:"Reporting year",
mutualAid:"Mutual aid arrangement",
payer:"Payer",
billingId:"Billing organization ID",
basis:"Budget, award, claim or payment",
fiscalYear:"Fiscal year",
population:"Age group",
definition:"Measure definition",
unit:"Reported unit",
registry:"Registry or program",
authority:"Oversight scope",
through:"Relationship ends",
limitAmount:"Approval limit",
awarded:"Award date",
purpose:"Approved purpose",
legalId:"Legal entity identifier",
frontline:"Frontline count",
reserve:"Reserve count",
 parent:'Legal entity',relationship:'Relationship to this site',effective:'Effective from',service:'Service designation',
 level:'Clinical level',transport:'Transport capability',staffing:'Staffing and crew size',area:'Service area',
 apparatus:'Vehicle type',assignment:'Frontline or reserve',entity:'Reporting entity',category:'Financial measure',
 amount:'Reported amount',currency:'Currency code (USD or CAD, etc.)',scope:'Purchasing scope',contact:'Business contact',
 manufacturer:'Manufacturer',owner:'Owner',deployed:'Deployment date',purchased:'Purchase date',warranty:'Warranty end',
 replaceDate:'Confirmed replacement date',cohort:'Population and cohort',due:'Follow-up date',
 operator:'Agency staffing this location',site:'Station or service area',director:'Medical director',base:'Licensed service and base',leader:'Operations contact',role:'Position',recipient:'Legal recipient',award:'Award identifier',equipment:'Equipment type or reported model',custodian:'Current custodian and location',units:'Units in service',replacement:'Approved replacement year or unknown',measure:'Outcome and case definition',start:'Period start',end:'Period end',numerator:'Cases meeting outcome',denominator:'Eligible cases',source:'Source or contact role',observed:'Date verified',note:'Evidence or next step'};
const prompts:Record<string,string>={
 departmentregistry:'Check the registry and state. Use the complete comparison key including its prefix.',
 provideraddress:'Verify the address as recorded for the organization. Keep station and mailing addresses separate.',
 operator:'Ask the station chief who staffs this site today and when the agreement started.',
 medical:'Ask clinical leadership which service and base the appointment covers.',
 grant:'Ask purchasing who received the award and whether equipment was delivered.',
 fleet:'Ask the fleet manager which units are in service and which replacements are approved.',
 outcome:'Ask the quality lead for the cohort, reporting period and eligible case count.',
 finance:'Ask finance for the reporting entity, currency and period.',
 purchasing:'Ask procurement who can approve this purchase and within what scope.'
};
const control='block w-full min-w-0 rounded-lg border border-slate-400 bg-white p-2 text-sm text-slate-900';
const action='rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white disabled:opacity-50';
const box='my-3 space-y-3 rounded-xl border border-teal-300 bg-teal-50 p-3 text-sm text-slate-900 break-words';
type Item={state:string;slug:string;name:string;label:string;task:string;topic:string;priority:number;status?:string;due?:string};
type Review={task:string;revision:number;recorded:string;entry:Record<string,string>};
type Provider={state:string;slug:string;name:string;sites:number;reports:{task:string;entry:Record<string,string>}[]};
type DirectoryPage={fieldCounts?:{state:string;topic:string;field:string;providers:number}[];coverage:{state:string;providers:number;confirmed:number}[];items:Provider[];total:number;mapped:number;locations:number;reviewed:number};
type ShowMap=(state:string,slug:string)=>void;
type Sections={title:string;items:string[]}[];
const reviewTopics=new Map([
 ['Station staffing · operator unconfirmed','operator'],
 ['Fleet review · dates and custody','fleet'],
 ['Outcome review · questions for quality','outcome'],
 ['Grant recipient · identity check','grant'],
 ['Medical oversight · base to verify','medical']
]);
type Results={items:Item[];reviews:Review[];total:number;done:number;flagged:number};
async function request(path:string,principal:string,body?:string,signal?:AbortSignal){
 const [id,role]=JSON.parse(principal);
 if(workspaceId()!==id)throw Error();
 const res=await fetch(path,{method:body?'POST':'GET',body,signal,cache:'no-store',credentials:'same-origin',redirect:'error',headers:{...workspaceHeaders(),...(body?{'Content-Type':'application/json'}:{})}});
 if(!res.ok)throw Error(String(res.status));
 const result=await res.json();
 const member=await authorizedMember();
 if(signal?.aborted||member?.userId!==id||member?.role!==role||workspaceId()!==id)throw Error();
 return result;
}

function Load({path,principal,profile,move,sections}:{sections?:Sections;move?:(page:number)=>void;path:string;principal:string;profile?:boolean}){
 const [result,set]=useState<Results>(),[failed,fail]=useState(false),[version,refresh]=useState(0);
 const [active,remember]=useState<string>();
 const [saved,notice]=useState('');
 useEffect(()=>{
  const ctrl=new AbortController();
  request(path,principal,undefined,ctrl.signal).then(r=>{
    if(!Array.isArray(r?.items)||(profile&&!Array.isArray(r.reviews)))throw Error();
    if(!ctrl.signal.aborted)set(r);
  }).catch(()=>{if(!ctrl.signal.aborted)fail(true)});
  return ()=>ctrl.abort();
 },[path,principal,version,profile]);
 function reload(message:string,task?:string){remember(task);notice(message);set(undefined);fail(false);refresh(v=>v+1)}
 if(failed)return <div role="alert"><p>Review records could not be loaded. No completion count is available. Existing source material is separate.</p><button type="button" className={action} onClick={()=>reload('')}>Checks unavailable · Retry</button></div>;
 if(!result)return <p role="status">Loading checks…</p>;
 if(profile)return <>{saved&&<p role="status">{saved}</p>}<Profile sections={sections||[]} active={active} result={result} path={path} principal={principal} reload={reload}/></>;
 const {done,total,flagged,items}=result;
 const page=Number(new URLSearchParams(path.split('?')[1]).get('page'));
 return <>
 <p role="status"><strong>{total-done} open</strong> · {flagged} need follow-up · {done} of {total} confirmed</p>
 <progress className="w-full accent-teal-700" aria-label="Checks and reports confirmed" value={done} max={total||1}/>
 <p>Assigned checks and additional workspace reports. Confirmations leave the source records intact.</p>
 {items.map(i=>{
 const ref=parseProviderProfileRef(i.state+'/'+i.slug);
 return ref&&<a key={i.state+i.slug+i.task} className="block rounded-lg border bg-white p-3 hover:underline" href={providerProfileHref(ref)+'&check='+encodeURIComponent(i.task)+'#overview'}>
 <strong>{i.name} · {i.state}</strong><br/>{i.priority===1?'Priority · ':''}{topics[i.topic]}{i.status==='follow-up'?' · Follow up':''}<br/>{i.label}<br/>{prompts[i.topic]||'Ask operations for the current dated record.'}{i.due&&<strong> · Due {i.due}</strong>}{i.status==='disputed'&&' · Disputed'}</a>
 })}
 {total===done?<p>{total?'All checks and reports confirmed.':'No checks assigned for these filters.'}</p>:<p>Showing {items.length?page*20+1:0}–{page*20+items.length} of {total-done} open checks</p>}
 <div className="flex flex-wrap gap-2"><button type="button" className={action} disabled={!page} onClick={()=>move?.(page-1)}>Previous</button>
 <button type="button" className={action} disabled={page*20+items.length>=total-done} onClick={()=>move?.(page+1)}>Next 20</button></div> </>;
}
function ReportCounts({data,topic}:{data:DirectoryPage;topic:string}){
 if(!data.fieldCounts)return <p>Field counts unavailable in this deployment.</p>;
 const counts=new Map<string,number>();
 for(const r of data.fieldCounts){
   const key=r.topic+'.'+r.field;
   counts.set(key,(counts.get(key)||0)+r.providers);
 }
 const total=data.coverage.reduce((sum,b)=>sum+Number(b.providers),0);
 if(!total)return <p>No eligible search results.</p>;
 return <details><summary>Fields reported across {total.toLocaleString()} providers</summary>
  <p>Before filtering by review status. Each provider counts once per reported field. Dated reports can be historical. A missing report does not mean zero.</p>
  {Object.keys(fields).filter(t=>topic==='all'||topic===t).map(t=>
   <details key={t} className="my-2 rounded border bg-white p-2"><summary>{topics[t]}</summary>
    {[...fields[t],...(supplements[t]||[])].map(k=>{
      const value=counts.get(t+'.'+k)||0;
      return <div className="flex flex-wrap justify-between gap-1 border-t py-1" key={k}><span>{labels[k]}</span>
       <span>{value.toLocaleString()} reported · {(total-value).toLocaleString()} missing</span></div>;
    })}
   </details>)}
 </details>;
}
function Directory({state,principal,onMap}:{state:string;principal:string;onMap:ShowMap}){
 const [page,move]=useState(0),[params,search]=useState(''),[error,warn]=useState('');
 const [data,set]=useState<DirectoryPage>();
 useEffect(()=>{
   const update=()=>{if(params){set(undefined);warn('');const next=new URLSearchParams(params);next.set('refresh',String(Date.now()));search(next.toString())}};
   window.addEventListener('atlas-review-updated',update);
   window.addEventListener('focus',update);
   return ()=>{window.removeEventListener('atlas-review-updated',update);window.removeEventListener('focus',update)};
 },[params]);
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  const form=new FormData(e.currentTarget);
  const value=(k:string)=>String(form.get(k)||'').trim();
  const from=value('from'),to=value('to');
  if(value('attribute')&&!value('q')){warn('Enter a search value for the selected field.');return}
  if((from||to)&&(!from||!to||from>to)){warn('Enter both replacement years in order.');return}
  if(value('scope')==='missing'&&(from||to||value('q'))){warn('Clear the search text and replacement years to find gaps.');return}
  warn('');move(0);set(undefined);
  search(new URLSearchParams({attribute:value('attribute'),county:value('county'),scope:value('scope'),q:value('q'),topic:value('topic'),from,to,refresh:String(Date.now())}).toString());
 }
 useEffect(()=>{
  if(!params)return;
  const ctrl=new AbortController();
  request('/api/agencies/retained/field/directory/'+state+'?'+params+'&page='+page,principal,undefined,ctrl.signal)
    .then(r=>{if(!ctrl.signal.aborted)set(r)})
    .catch(()=>{if(!ctrl.signal.aborted)warn('Search unavailable. Submit again to retry.')});
  return ()=>ctrl.abort();
 },[params,page,principal,state]);
 return <details className="rounded-lg bg-white p-3">
 <summary className="cursor-pointer font-bold">Find providers and confirmed reports</summary>
 <form onSubmit={submit} className="my-3 grid gap-2 sm:grid-cols-2">
 <label>Search within<select className={control} name="attribute"><option value="">Provider or any confirmed value</option>
 {['model','manufacturer','role','level','service','measure','start','end','population','station','payer','authority','deployment'].map(k=><option key={k} value={k}>{labels[k]}</option>)}</select></label>
 <label>Provider or confirmed value<input className={control} name="q" type="search" maxLength={100} autoComplete="off" placeholder="Name, device, role or year"/></label>
 <label>Confirmed topic<select name="topic" className={control}><option value="all">All providers</option>{Object.entries(topics).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <label>Review status<select className={control} name="scope"><option value="">All providers or confirmed topic</option><option value="missing">No current confirmation</option><option value="confirmed">Confirmed only</option></select></label>
 <label>Site county FIPS<input className={control} name="county" inputMode="numeric" maxLength={5} pattern="[0-9]{5}" placeholder="Five digits, optional"/></label>
 <label>Replacement from<input className={control} name="from" type="number" min="2000" max="2099"/></label>
 <label>Through year<input className={control} name="to" type="number" min="2000" max="2099"/></label>
 <button className={action}>Search {state==='ALL'?'all territories':state}</button></form>
 {error?<p role="alert">{error}</p>:params&&!data?<p role="status">Searching…</p>:null}
 {data&&<>
 <p role="status">{data.total} providers · {data.reviewed} with matching confirmations · {data.mapped} mapped · {data.locations} locations</p>
 <ReportCounts data={data} topic={new URLSearchParams(params).get("topic")||"all"}/>
 <details><summary>Confirmation coverage by state</summary>
 <p>Each profile counts once. A confirmation means at least one current report meets the submitted filters. Missing confirmation does not establish absence. County filters use explicit site codes only.</p>
 {data.coverage.map(b=><p key={b.state}><strong>{b.state}</strong> · {b.confirmed} of {b.providers} confirmed · {b.providers-b.confirmed} without matching reports</p>)}
 </details>
 {data.items.map(row=>{
   const ref=parseProviderProfileRef(row.state+'/'+row.slug);
   return <article className="my-2 border-t py-2" key={row.state+row.slug}>
    {ref?<a className="font-semibold underline" href={providerProfileHref(ref)+'&check='+encodeURIComponent(row.reports[0]?.task||'')+'#overview'}>{row.name} · {row.state}</a>:row.name}
    {row.reports.map(({task,entry})=><p key={task}>{topics[entry.topic]} · {Object.entries(entry).filter(([k])=>labels[k]&&!['source','note','observed'].includes(k)).map(([k,v])=>labels[k]+' '+v).join(' · ')} · Verified {entry.observed}</p>)}
    {row.sites?<button type="button" className="underline" onClick={()=>onMap(row.state,row.slug)}>Show {row.sites} on workspace map</button>:<p>No mapped site</p>}
   </article>
 })}
 <div className="flex gap-3"><button className={action} disabled={!page} onClick={()=>{set(undefined);move(page-1)}}>Previous</button>
 <button className={action} disabled={(page+1)*20>=data.total} onClick={()=>{set(undefined);move(page+1)}}>Next 20</button></div>
 </>}
 </details>;
}
const registryGuide:Record<string,{label:string;role:string;question:string;terms:RegExp}>={
 NPI:{label:'NPPES',role:'Billing lead',question:'Which service and sites billed under this NPI in each reporting year? Who operates them today?',terms:/payer|billing|medicare|medicaid|claim|taxonomy|npi/i},
 'STATE-EMS':{label:'State EMS',role:'Licensing coordinator',question:'Which bases and dates does the credential cover? Confirm the current care level and transport authority separately.',terms:/licen|credential|service level|transport|base|designation/i},
 FDID:{label:'USFA',role:'Fire chief',question:'Which stations report under this FDID? Who staffs medical responses and who transports patients?',terms:/station|staff|rescue|apparatus|operat|fdid/i},
 NERIS:{label:'NERIS',role:'Operations chief',question:'Which reporting units are active? Confirm station assignments and fleet ownership separately from response history.',terms:/unit|station|apparatus|incident|response|neris/i},
 other:{label:'Other routes',role:'Records coordinator',question:'Which original registry and jurisdiction identify this organization?',terms:/registry|identity/i}
};
function RegistryBrief({identifier,sections}:{identifier:string;sections:Sections}){
 const guide=registryGuide[identifier.split(':')[0]]||registryGuide.other;
 const npi=identifier.startsWith('NPI:')?identifier.slice(4):undefined;
 const leads=sections.flatMap(section=>section.items.filter(item=>guide.terms.test(section.title+' '+item))
   .map(item=>({title:section.title,item})));
 if(npi){
   const direct=(item:string)=>Number(!!item.match(/\d+/g)?.includes(npi)&&/\b(?:19|20)\d{2}\b/.test(item));
   leads.sort((a,b)=>direct(b.item)-direct(a.item));
 }
 return <div className="my-2 rounded-lg bg-white p-3 break-words">
   <strong>{guide.label} · {identifier}</strong>
   <p>Start with the {guide.role.toLowerCase()}. {guide.question}</p>
   {leads.length?<details className="mt-2"><summary className="cursor-pointer">Related evidence by keyword ({leads.length})</summary>
    <p>Check dates and scope. A mention alone does not confirm the relationship.</p>
    {leads.slice(0,5).map((lead,i)=><p className="mt-2" key={i}><strong>{lead.title}</strong> · {lead.item}</p>)}
    {leads.length>5&&<p>Showing the first five. Search the full evidence below for more.</p>}
   </details>:<p>No matching keywords. Review the full evidence below.</p>}
 </div>;
}
type IdentityList={state:string;counts:Record<string,number>;unresolved:Record<string,number>;total:number;profiles:number;saved:number;unmatched:number;
 items:{slug:string;name:string;status:string;family:string;key?:string;summary:{yearMentions:string[]|null;sites:number|null;sections:{title:string;count:number}[]|null}|null}[]};
function IdentityQueue({state,principal}:{state:string;principal:string}){
 const [family,selectFamily]=useState('all');
 const [filter,choose]=useState('exceptions'),[page,move]=useState(0);
 const [open,toggle]=useState(false),[data,set]=useState<IdentityList>(),[error,warn]=useState(false);
 useEffect(()=>{
   if(!open)return;
   const ctrl=new AbortController();
   request('/api/agencies/retained/field/directory/'+state+'?identity='+filter+'&family='+family+'&page='+page,principal,undefined,ctrl.signal)
    .then(r=>{
      if(r?.state!==state||!Array.isArray(r.items)||!r.counts||!r.unresolved)throw Error();
      if(!ctrl.signal.aborted)set(r);
    }).catch(()=>{if(!ctrl.signal.aborted)warn(true)});
   return ()=>ctrl.abort();
 },[state,principal,filter,family,page,open]);
 return <div className="rounded-lg bg-white p-3">
  <button type="button" className="font-semibold underline" aria-expanded={open} onClick={()=>{set(undefined);warn(false);toggle(!open)}}>Compare {state} directory and saved identifiers</button>
  {open&&<>
    <label className="block py-2">Registry<select className={control} value={family} onChange={e=>{selectFamily(e.target.value);move(0);set(undefined);warn(false)}}>
      <option value="all">All registries</option><option value="priority">Structured identifiers only</option>
      {Object.entries(registryGuide).map(([value,g])=><option key={value} value={value}>{g.label}</option>)}
    </select></label>
    <label className="block py-2">Match review<select className={control} value={filter} onChange={e=>{choose(e.target.value);move(0);set(undefined);warn(false)}}>
      <option value="exceptions">All unresolved</option>
      <option value="unlinked">No saved claim</option><option value="unsupported">Needs a crosswalk</option>
      <option value="held">Conflicting identity</option><option value="ambiguous">Multiple saved claims</option>
      <option value="duplicate">Repeated directory identifier</option><option value="exact">Unique candidates</option>
    </select></label>
    {error?<p role="alert">Identity comparison unavailable. Close and retry.</p>:!data?<p role="status">Comparing identifiers…</p>:<>
     <p>{data.counts.exact||0} unique candidates among {data.profiles} routes. {data.unmatched} of {data.saved} saved accounts have no unique match. A candidate still needs review.</p>
     <p className="mt-2">Unresolved across {state} · {Object.entries(registryGuide).map(([k,g])=>g.label+' '+data.unresolved[k]).join(' · ')}</p>
     <p className="my-2 font-semibold">{data.total} results · Verify the original registry identifier and jurisdiction.</p>
     {data.items.map(row=>{
       const ref=parseProviderProfileRef(state+'/'+row.slug);
       const guide=registryGuide[row.family]||registryGuide.other;
       const sections=row.summary?.sections;
       return <div key={row.slug} className="border-t py-2 break-words">{ref?<a className="underline" href={providerProfileHref(ref)+'&compare=1#overview'}>{row.name}</a>:row.name} · {row.status}
         <p>{row.key||guide.label} · {row.summary?.sites==null?'Map unavailable':row.summary.sites+' linked map points'}</p>
         {row.family==='NPI'&&row.summary?.yearMentions&&<p>{row.summary.yearMentions.length?
           'Years mentioned alongside this NPI in billing text · '+row.summary.yearMentions.join(', '):'No year found alongside this NPI in billing text.'}</p>}
         <p>{guide.role} · {guide.question}</p>
         {sections?.length?<details><summary className="cursor-pointer">Evidence sections ({sections.length})</summary>
          {sections.map((s,i)=><p key={i}>{s.title} · {s.count} entries</p>)}</details>:<p>{sections?'No populated sections':'Evidence summary unavailable'}</p>}
       </div>;
     })}
     <div className="flex gap-2"><button type="button" className={action} disabled={!page} onClick={()=>{set(undefined);move(page-1)}}>Previous</button>
     <button type="button" className={action} disabled={(page+1)*20>=data.total} onClick={()=>{set(undefined);move(page+1)}}>Next 20</button></div>
    </>}
  </>}
 </div>;
}

export function FieldQueue({principal,states,initial,onMap}:{onMap:ShowMap;principal:string;states:string[];initial:string}){
 const [open,toggle]=useState(false),[state,select]=useState(states.includes(initial)?initial:'ALL'),[topic,filter]=useState('all'),[page,move]=useState(0);
 const path='/api/agencies/retained/field/queue/'+state+'?topic='+topic+'&page='+page;
 return <div><button type="button" className={action} aria-expanded={open} onClick={()=>toggle(!open)}>Field verification</button>
 {open&&<section aria-label="Field verification queue" className={box}>
 <h3 className="text-lg font-bold">Who to verify next</h3>
 <div className="grid gap-2 sm:grid-cols-2">
 <label>Territory<select className={control} value={state} onChange={e=>{select(e.target.value);move(0)}}><option value="ALL">All territories</option>{states.map(s=><option key={s}>{s}</option>)}</select></label>
 <label>Check<select className={control} value={topic} onChange={e=>{filter(e.target.value);move(0)}}><option value="all">All checks</option>{Object.keys(topics).map(k=><option key={k} value={k}>{topics[k]}</option>)}</select></label>
 </div>{state==='ALL'?<p>Select a state to compare saved identifiers.</p>:<IdentityQueue key={state} state={state} principal={principal}/>}<Directory key={state} principal={principal} state={state} onMap={onMap}/><Load move={move} key={path} path={path} principal={principal}/>
</section>}</div>;
}
type SourceRow={domain:string;field:string;source:string;reference:string;period:string;scope:string;date:string;reviewed:boolean};
type CoreRow={field:string;candidate?:string;reported?:string;source?:string;observed?:string;conflict:boolean;confirmed:boolean};
type Identity={coverage?:{rows:CoreRow[];denominator:number;supported:number;confirmed:number|null};reason?:string;token?:string;action:string;decision:string;revision:number;summary:{state:string;routes:number;saved:number;unmatched:number;counts:Record<string,number>};status:string;key?:string;sources:SourceRow[]};
const register={fields,supplements,labels,topics};
async function readReports(state:string,slug:string,principal:string,signal:AbortSignal):Promise<Review[]|null>{
 try{
   const data=await request('/api/agencies/retained/field/profile/'+state+'/'+encodeURIComponent(slug),principal,undefined,signal);
   return Array.isArray(data?.reviews)?data.reviews:null;
 }catch{return null}
}
function AccountEvidence({principal,state,slug,sections}:{sections:Sections;principal:string;state:string;slug:string}){
 const [busy,lock]=useState(false),[version,refresh]=useState(0);
 const [open,toggle]=useState(()=>new URLSearchParams(location.search).get('compare')==='1'),[data,set]=useState<Identity>(),[failed,fail]=useState(false);
 useEffect(()=>{
   if(!open)return;
   const ctrl=new AbortController();
   request('/api/agencies/retained/identity/'+state+'/'+encodeURIComponent(slug),principal,undefined,ctrl.signal)
     .then(value=>{if(!ctrl.signal.aborted)set(value)})
     .catch(()=>{if(!ctrl.signal.aborted)fail(true)});
   return ()=>ctrl.abort();
 },[open,state,slug,principal,version]);
 useEffect(()=>{
   const update=()=>{set(undefined);fail(false);refresh(v=>v+1)};
   window.addEventListener('atlas-review-updated',update);
   return ()=>window.removeEventListener('atlas-review-updated',update);
 },[]);
 async function decideLink(){
   if(!data?.token||busy)return;
   lock(true);
   try{
     await request('/api/agencies/retained/identity/'+state+'/'+encodeURIComponent(slug),principal,JSON.stringify({token:data.token,action:data.action}));
     set(undefined);refresh(v=>v+1);
   }catch{fail(true)}finally{lock(false)}
 }
 return <div className="my-2">
 <button type="button" className="underline" aria-expanded={open} onClick={()=>{toggle(!open);fail(false);set(undefined)}}>
 {open?'Hide saved account comparison':'Compare saved account and sources'}</button>
 {open&&(failed?<p role="alert">Comparison unavailable. Close and retry.</p>:!data?<p role="status">Checking identifiers…</p>:
 <section className={box}>
 <h3 className="font-bold">{data.status==='exact'?'One exact identifier match · '+data.key:'Review needed · '+data.status}</h3>
 {data.key&&<RegistryBrief identifier={data.key} sections={sections}/>}
 <PrivateSourceReview register={register} core={data.coverage?.rows??[]} readReports={readReports} key={JSON.stringify([principal,state,slug])} state={state} slug={slug} principal={principal}/>
 {data.coverage&&<section className="rounded-lg border bg-white p-3">
   <h4 className="font-semibold">Registry and address</h4>
   <p>{data.coverage.supported} of {data.coverage.denominator} supported · {data.coverage.confirmed===null?'TM review unavailable':data.coverage.confirmed+' of '+data.coverage.denominator+' TM confirmed'}</p>
   {data.coverage.rows.map(row=><div key={row.field} className="mt-2 border-t pt-2">
     <strong>{topics[row.field.toLowerCase()]} · {row.conflict?'Resolve dispute':row.confirmed?'TM confirmed':row.candidate?'Source only':'Needs evidence'}</strong>
     {row.candidate&&<p>Saved record · {row.candidate}</p>}
     {row.reported&&<p>Field report · {row.reported} · {row.source} · {row.observed}</p>}
     {row.conflict&&<p>Check the original source before using this field.</p>}
   </div>)}
   <p className="mt-2">Use Verify this provider to record or dispute these fields. A registry address alone cannot establish a station or operating agency.</p>
 </section>}
 {data.reason&&<p>{data.reason}</p>}
 <p>Association · {data.decision} · revision {data.revision}</p>
 {data.token&&JSON.parse(principal)[1]==='editor'&&<button disabled={busy} className={action} type="button" onClick={decideLink}>{data.action==='linked'?'Save exact association':'Withdraw association'}</button>}
 {data.decision==='withdrawn'||data.decision==='held'?<p>Association inactive. Source references withheld.</p>:data.status!=='exact'?<p>Saved evidence withheld. Verify the original agency identifier and jurisdiction before linking.</p>:
 <><p>Source references from the matching account. Review dates and geographic scope before using them as provider facts.</p>
 {!data.sources.length&&<p>No source references recorded.</p>}
 {data.sources.map(r=><details key={r.field}><summary>{r.domain} · {r.field} · {r.reviewed?'Reviewed source':'Needs review'}</summary>
 <p>{r.source||'Source missing'} · {r.reference||'Record ID missing'}</p>
 <p>Period {r.period||'unknown'} · Scope {r.scope||'unknown'} · Reviewed {r.date||'date unavailable'}</p></details>)}</>}
 <details><summary>{state} · {data.summary.counts.exact||0} of {data.summary.routes} retained profiles matched</summary>
 {Object.entries(data.summary.counts).map(([k,v])=><p key={k}>{k} · {v}</p>)}
 <p>{data.summary.unmatched} of {data.summary.saved} saved records without a unique link. Identity counts only.</p></details>
 </section>)}</div>;
}
export function ProfileChecks({principal,state,slug,sections=[]}:{sections?:Sections;principal:string;state:string;slug:string}){
 const [open,toggle]=useState(()=>new URLSearchParams(location.search).has('check'));
 return <div><AccountEvidence key={JSON.stringify([principal,state,slug])} sections={sections} principal={principal} state={state} slug={slug}/><button type="button" className={action} aria-expanded={open} onClick={()=>toggle(!open)}>{open?'Close field checks':'Verify this provider'}</button>
 {open&&<section className={box} aria-label="Provider field checks"><Load profile sections={sections} path={'/api/agencies/retained/field/profile/'+state+'/'+encodeURIComponent(slug)} principal={principal}/></section>}</div>;
}
function Profile({result,path,principal,reload,active,sections}:{sections:Sections;active?:string;result:Results;path:string;principal:string;reload:(message:string,task?:string)=>void}){
 const [added,add]=useState<{topic:string;task:string;label:string}[]>([]);
 const extra=result.reviews.filter((r,n,rows)=>r.task.startsWith('extra-')&&!result.items.some(i=>i.task===r.task)&&rows.findIndex(v=>v.task===r.task)===n)
  .map(r=>({topic:r.entry.topic,task:r.task,label:[r.entry.equipment||r.entry.measure||r.entry.category||r.entry.role||r.entry.note,r.entry.observed].join(' · ')}));
 const options=[...result.items,...extra,...added,...Object.keys(topics).filter(t=>!result.items.some(i=>i.topic===t)&&!extra.some(i=>i.task==='extra-'+t)).map(topic=>({topic,task:'extra-'+topic,label:'Additional field note'}))];
 const [key,pick]=useState(active||new URLSearchParams(location.search).get('check'));
 const leads=sections.filter(s=>s.items.length&&reviewTopics.has(s.title));
 const item=options.find(i=>i.task===key)||options.find(i=>leads.some(s=>reviewTopics.get(s.title)===i.topic)&&!result.reviews.some(r=>r.task===i.task))||options[0];
 const prior=result.reviews.find(r=>r.task===item.task);
 const [decision,decide]=useState('follow-up');
 const confirmed=decision==='confirmed';
 const optional=confirmed?(supplements[item.topic]??[]):decision==='follow-up'?['due']:[];
 const [busy,lock]=useState(false),[error,warn]=useState('');
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(busy)return;
  const form=new FormData(e.currentTarget);
  const entry={...Object.fromEntries(Array.from(form.entries(),([k,v])=>[k,String(v).trim()]).filter(([,v])=>v)),topic:item.topic,status:decision};
  lock(true);warn('');
  try{
   await request(path,principal,JSON.stringify({task:item.task,revision:prior?.revision||0,entry}));
   window.dispatchEvent(new Event('atlas-review-updated'));
   reload('Review saved.',item.task);
  }catch(err){
   warn(err instanceof Error&&err.message==='409'?'This check changed. Reopen it before saving.':err instanceof Error&&err.message==='400'?'Check dates and counts. Include currency with amounts, a year with volumes and a start date with appointment end dates.':'Save unverified. Reopen to check before retrying.');
   lock(false);
  }
 }
 const today=new Date().toISOString().slice(0,10);
 return <>
 <p className="font-semibold">{prompts[item.topic]||'Confirm the reporting entity, date and scope before saving.'}</p>
 {leads.filter(s=>reviewTopics.get(s.title)===item.topic).map((s,n)=>
   <details key={item.task+n} open className="rounded-lg bg-white p-3">
    <summary>Retained lead · {s.title}</summary>
    <p>Verify before using. This lead gives no confirmation credit.</p>
    <ul>{s.items.map((v,i)=><li key={i}>{v}</li>)}</ul>
   </details>)}
 <details className="rounded-lg bg-white p-3"><summary>Provider review checklist</summary>
 <p>Open a topic to see its source, dates and history. Confirmations apply to individual reports only.</p>
 {Object.entries(topics).map(([topic,title])=>{
   const rows=options.filter(i=>i.topic===topic);
   const pending=rows.find(i=>result.reviews.find(r=>r.task===i.task)?.entry.status!=='confirmed');
   const target=pending||rows[0];
   return target&&<button key={topic} type="button" className="block w-full border-t py-2 text-left" disabled={busy} onClick={()=>{pick(target.task);decide('follow-up');warn('')}}>{title}{leads.some(s=>reviewTopics.get(s.title)===topic)?' · Evidence to review':''} · {pending?'Needs review':'Report recorded'}</button>;
 })}
 </details>
 <label>What are you checking?<select className={control} disabled={busy} value={item.task} onChange={e=>{pick(e.target.value);decide('follow-up');warn('')}}>{options.map(i=><option key={i.task} value={i.task}>{topics[i.topic]} · {i.label}</option>)}</select></label>
 <p>{item.label}</p>
 {!['departmentregistry','provideraddress'].includes(item.topic)&&JSON.parse(principal)[1]==='editor'&&<button type="button" className="underline" disabled={busy} onClick={()=>{
  const task='extra-'+item.topic+'-'+crypto.randomUUID().replaceAll('-','').slice(0,16);
  add([...added,{task,topic:item.topic,label:'New report'}]);pick(task);decide('follow-up');warn('');
 }}>Add separate {topics[item.topic].toLowerCase()} report</button>}
 {prior?<div className="rounded-lg bg-white p-3"><strong>{prior.entry.status} · revision {prior.revision}</strong>
 {Object.entries(prior.entry).map(([k,v])=>labels[k]&&<p key={k}><b>{labels[k]}</b> · {v}</p>)}</div>:<p>No field entry yet.</p>}
 {prior?.entry.topic==='outcome'&&prior.entry.status==='confirmed'&&Number(prior.entry.denominator)>0&&
  <p>Reported proportion · {(100*Number(prior.entry.numerator)/Number(prior.entry.denominator)).toFixed(1)}% of eligible cases</p>}
 {prior&&<details><summary>Review history</summary>{result.reviews.filter(r=>r.task===item.task).map(r=><div className="my-2 border-t" key={r.revision}>
 <b>Revision {r.revision} · {r.entry.status} · {r.recorded}</b>
 {Object.entries(r.entry).map(([k,v])=>labels[k]&&<p key={k}>{labels[k]} · {v}</p>)}</div>)}</details>}
 {JSON.parse(principal)[1]==='editor'?<form className="space-y-3" key={item.task} onSubmit={save}>
 <p>Use a documented source. Enter aggregate results only. Exclude patient names, identifiers and case details.</p>
 <label>Decision<select className={control} value={decision} onChange={e=>decide(e.target.value)}><option value="follow-up">Needs follow-up</option><option value="confirmed">Confirm or correct</option><option value="disputed">Dispute</option><option value="withdrawn">Withdraw</option></select></label>
 <div className="grid gap-2 sm:grid-cols-2">
 {[...(confirmed?fields[item.topic]:[]),...optional,'source','observed','note'].map(k=>{
 const date=['start','end','observed','effective','due','serviceEnd','through','awarded','deployed','purchased','warranty','replaceDate'].includes(k),count=['units','numerator','denominator'].includes(k);
 return <label key={k} className="min-w-0">{labels[k]}{optional.includes(k)&&" (optional)"}<input className={control} name={k} autoComplete="off" required={!optional.includes(k)} type={date?'date':count?'number':'text'} min={date?'2000-01-01':count?k==='numerator'?0:1:undefined} max={date?(['due','through','serviceEnd','warranty','replaceDate'].includes(k)?'2099-12-31':today):count?k==='units'?999999:99999999:undefined} maxLength={200} minLength={['note','source'].includes(k)?3:1} pattern={k==='replacement'?'20[0-9]{2}|unknown':undefined}/></label>
 })}</div>
 {error&&<p role="alert">{error}</p>}<button className={action} disabled={busy}>{busy?'Saving…':'Save review'}</button>
 <p>Each save adds a revision. Changing to follow-up reopens an assigned check. Unsaved entries clear when you leave this tab.</p>
 </form>:<p>View only. An editor can record verification.</p>}
 </>;
}
