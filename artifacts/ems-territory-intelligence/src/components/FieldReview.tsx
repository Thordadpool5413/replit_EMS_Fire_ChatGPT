import { useEffect, useState, type FormEvent } from 'react';
import { workspaceHeaders, workspaceId, authorizedMember } from '../services/privateSession';
import { parseProviderProfileRef, providerProfileHref } from '../navigation/providerProfileUrl';

const topics:Record<string,string>={operator:'Staffing agency',medical:'Medical oversight',leadership:'Operations leadership',fleet:'Equipment',outcome:'Clinical outcome',grant:'Grant recipient'};
const fields:Record<string,string[]>={operator:['operator','site'],medical:['director','base'],leadership:['leader','role'],grant:['recipient','award'],fleet:['equipment','custodian','units','replacement'],outcome:['measure','start','end','numerator','denominator']};
const labels:Record<string,string>={operator:'Agency staffing this location',site:'Station or service area',director:'Medical director',base:'Licensed service and base',leader:'Operations contact',role:'Position',recipient:'Legal recipient',award:'Award identifier',equipment:'Equipment model',custodian:'Current custodian and location',units:'Units in service',replacement:'Approved replacement year or unknown',measure:'Outcome and case definition',start:'Period start',end:'Period end',numerator:'Cases meeting outcome',denominator:'Eligible cases',source:'Source or contact role',observed:'Date verified',note:'Evidence or next step'};
const control='block w-full min-w-0 rounded-lg border border-slate-400 bg-white p-2 text-sm text-slate-900';
const action='rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white disabled:opacity-50';
const box='my-3 space-y-3 rounded-xl border border-teal-300 bg-teal-50 p-3 text-sm text-slate-900 break-words';
type Item={state:string;slug:string;name:string;label:string;task:string;topic:string;priority:number;status?:string};
type Review={task:string;revision:number;recorded:string;entry:Record<string,string>};
type Results={items:Item[];reviews:Review[];total:number;done:number;flagged:number};
async function request(path:string,principal:string,body?:string,signal?:AbortSignal){
 const [id,role]=JSON.parse(principal);
 if(workspaceId()!==id)throw Error();
 const res=await fetch('/api/agencies/retained/field/'+path,{method:body?'POST':'GET',body,signal,cache:'no-store',credentials:'same-origin',redirect:'error',headers:{...workspaceHeaders(),...(body?{'Content-Type':'application/json'}:{})}});
 if(!res.ok)throw Error(String(res.status));
 const result=await res.json();
 const member=await authorizedMember();
 if(signal?.aborted||member?.userId!==id||member?.role!==role||workspaceId()!==id)throw Error();
 return result;
}

function Load({path,principal,profile,move}:{move?:(page:number)=>void;path:string;principal:string;profile?:boolean}){
 const [result,set]=useState<Results>(),[failed,fail]=useState(false),[version,refresh]=useState(0);
 const [saved,notice]=useState('');
 useEffect(()=>{
  const ctrl=new AbortController();
  request(path,principal,undefined,ctrl.signal).then(r=>{
    if(!Array.isArray(r?.items)||(profile&&!Array.isArray(r.reviews)))throw Error();
    if(!ctrl.signal.aborted)set(r);
  }).catch(()=>{if(!ctrl.signal.aborted)fail(true)});
  return ()=>ctrl.abort();
 },[path,principal,version,profile]);
 function reload(message:string){notice(message);set(undefined);fail(false);refresh(v=>v+1)}
 if(failed)return <button type="button" className={action} onClick={()=>reload('')}>Checks unavailable · Retry</button>;
 if(!result)return <p role="status">Loading checks…</p>;
 if(profile)return <>{saved&&<p role="status">{saved}</p>}<Profile result={result} path={path} principal={principal} reload={reload}/></>;
 const {done,total,flagged,items}=result;
 const page=Number(new URLSearchParams(path.split('?')[1]).get('page'));
 return <>
 <p role="status"><strong>{total-done} open</strong> · {flagged} need follow-up · {done} of {total} confirmed</p>
 <progress className="w-full accent-teal-700" aria-label="Assigned checks confirmed" value={done} max={total||1}/>
 <p>Assigned checks only. Confirmations leave the source records intact.</p>
 {items.map(i=>{
 const ref=parseProviderProfileRef(i.state+'/'+i.slug);
 return ref&&<a key={i.state+i.slug+i.task} className="block rounded-lg border bg-white p-3 hover:underline" href={providerProfileHref(ref)+'&check='+encodeURIComponent(i.task)+'#overview'}>
 <strong>{i.name} · {i.state}</strong><br/>{i.priority===1?'Priority · ':''}{topics[i.topic]}{i.status==='follow-up'?' · Follow up':''}<br/>{i.label}</a>
 })}
 {total===done?<p>{total?'All assigned checks confirmed.':'No checks assigned for these filters.'}</p>:<p>Showing {items.length?page*20+1:0}–{page*20+items.length} of {total-done} open checks</p>}
 <div className="flex flex-wrap gap-2"><button type="button" className={action} disabled={!page} onClick={()=>move?.(page-1)}>Previous</button>
 <button type="button" className={action} disabled={page*20+items.length>=total-done} onClick={()=>move?.(page+1)}>Next 20</button></div> </>;
}
export function FieldQueue({principal,states,initial}:{principal:string;states:string[];initial:string}){
 const [open,toggle]=useState(false),[state,select]=useState(states.includes(initial)?initial:'ALL'),[topic,filter]=useState('all'),[page,move]=useState(0);
 const path='queue/'+state+'?topic='+topic+'&page='+page;
 return <div><button type="button" className={action} aria-expanded={open} onClick={()=>toggle(!open)}>Field verification</button>
 {open&&<section aria-label="Field verification queue" className={box}>
 <h3 className="text-lg font-bold">Who to verify next</h3>
 <div className="grid gap-2 sm:grid-cols-2">
 <label>Territory<select className={control} value={state} onChange={e=>{select(e.target.value);move(0)}}><option value="ALL">All territories</option>{states.map(s=><option key={s}>{s}</option>)}</select></label>
 <label>Check<select className={control} value={topic} onChange={e=>{filter(e.target.value);move(0)}}><option value="all">All checks</option>{Object.keys(topics).filter(k=>k!=='leadership').map(k=><option key={k} value={k}>{topics[k]}</option>)}</select></label>
 </div><Load move={move} key={path} path={path} principal={principal}/>
</section>}</div>;
}
export function ProfileChecks({principal,state,slug}:{principal:string;state:string;slug:string}){
 const [open,toggle]=useState(()=>new URLSearchParams(location.search).has('check'));
 return <div><button type="button" className={action} aria-expanded={open} onClick={()=>toggle(!open)}>{open?'Close field checks':'Verify this provider'}</button>
 {open&&<section className={box} aria-label="Provider field checks"><Load profile path={'profile/'+state+'/'+encodeURIComponent(slug)} principal={principal}/></section>}</div>;
}
function Profile({result,path,principal,reload}:{result:Results;path:string;principal:string;reload:(message:string)=>void}){
 const options=[...result.items,...Object.keys(topics).filter(t=>!result.items.some(i=>i.topic===t)).map(topic=>({topic,task:'extra-'+topic,label:'Additional field note'}))];
 const [key,pick]=useState(new URLSearchParams(location.search).get('check'));
 const item=options.find(i=>i.task===key)||options[0];
 const prior=result.reviews.find(r=>r.task===item.task);
 const [busy,lock]=useState(false),[error,warn]=useState(''),[confirmed,confirm]=useState(false);
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(busy)return;
  const form=new FormData(e.currentTarget);
  const entry={...Object.fromEntries(Array.from(form.entries(),([k,v])=>[k,String(v).trim()])),topic:item.topic,status:confirmed?'confirmed':'follow-up'};
  lock(true);warn('');
  try{
   await request(path,principal,JSON.stringify({task:item.task,revision:prior?.revision||0,entry}));
   reload(confirmed?'Confirmation saved.':'Follow-up saved.');
  }catch(err){
   warn(err instanceof Error&&err.message==='409'?'This check changed. Reopen it before saving.':err instanceof Error&&err.message==='400'?'Check dates, evidence and counts. Cases meeting the outcome cannot exceed eligible cases.':'Save unverified. Reopen to check before retrying.');
   lock(false);
  }
 }
 const today=new Date().toISOString().slice(0,10);
 return <>
 <label>What are you checking?<select className={control} disabled={busy} value={item.task} onChange={e=>{pick(e.target.value);confirm(false);warn('')}}>{options.map(i=><option key={i.task} value={i.task}>{topics[i.topic]} · {i.label}</option>)}</select></label>
 <p>{item.label}</p>
 {prior?<div className="rounded-lg bg-white p-3"><strong>{prior.entry.status==='confirmed'?'Field confirmed':'Follow-up required'} · revision {prior.revision}</strong>
 {Object.entries(prior.entry).map(([k,v])=>labels[k]&&<p key={k}><b>{labels[k]}</b> · {v}</p>)}</div>:<p>No field entry yet.</p>}
 {JSON.parse(principal)[1]==='editor'?<form className="space-y-3" key={item.task} onSubmit={save}>
 <p>Use a documented source. Enter aggregate results only. Exclude patient names, identifiers and case details.</p>
 <label>Decision<select className={control} value={confirmed?'yes':'no'} onChange={e=>confirm(e.target.value==='yes')}><option value="no">Needs follow-up</option><option value="yes">Confirmed by source</option></select></label>
 <div className="grid gap-2 sm:grid-cols-2">
 {[...(confirmed?fields[item.topic]:[]),'source','observed','note'].map(k=>{
 const date=['start','end','observed'].includes(k),count=['units','numerator','denominator'].includes(k);
 return <label key={k} className="min-w-0">{labels[k]}<input className={control} name={k} autoComplete="off" required type={date?'date':count?'number':'text'} min={date?'2000-01-01':count?k==='numerator'?0:1:undefined} max={date?today:count?k==='units'?999999:99999999:undefined} maxLength={200} minLength={['note','source'].includes(k)?3:1} pattern={k==='replacement'?'20[0-9]{2}|unknown':undefined}/></label>
 })}</div>
 {error&&<p role="alert">{error}</p>}<button className={action} disabled={busy}>{busy?'Saving…':confirmed?'Save confirmation':'Save follow-up'}</button>
 <p>Each save adds a revision. Changing to follow-up reopens an assigned check. Unsaved entries clear when you leave this tab.</p>
 </form>:<p>View only. An editor can record verification.</p>}
 </>;
}
