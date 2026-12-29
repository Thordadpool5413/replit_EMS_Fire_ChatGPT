import {runtimePublicReadCredentialMode} from "../services/publicReadCredentialMode";
import { FieldQueue, ProfileChecks } from "./FieldReview";
import {workspaceId} from "../services/privateSession";
import { createElement as h, useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { flushSync } from 'react-dom';
import { parseProviderProfileRef, providerProfileHref, type ProviderProfileRef } from '../navigation/providerProfileUrl';

type RegistrySite={
  entity:string; updated:string; taxonomy:string[]; countyFips:string;
  phone?:string; dba?:string[]; related?:string; billing?:string[];
};
type Pin={registry?:RegistrySite;key:string;lat:number;lon:number;name:string;address:string;slug:string|null;directions:boolean;source:string};
type Data={state:string;points:Pin[];slug?:string;name?:string;sections?:{title:string;items:string[]}[];score?:string};
type Shape={bbox:number[];projectedCounties:{countyFips:string;svgPath:string;countyName:string}[]};
const states='AK AL AR AZ CA CO CT DC DE FL GA HI IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA RI SC SD TN TX UT VA VT WA WI WV WY'.split(' ');
const panel='pi-surface my-3 rounded-xl border border-slate-300 p-4 text-sm space-y-3 break-words';
const button='rounded-lg border border-current px-3 py-2 text-sm font-semibold disabled:opacity-50';
const link='underline underline-offset-4 font-semibold';
const options={credentials:'include',cache:'no-store',redirect:'error'} as const;

async function identity(signal:AbortSignal){
  const res=await fetch('/api/agencies/access',{...options,signal});
  if(!res.ok || signal.aborted) return;
  const role=(await res.json())?.role;
  if(signal.aborted || (role!=='viewer' && role!=='editor')) return;
  const who=await fetch('/api/auth/user',{...options,signal});
  if(!who.ok) return;
  const id=(await who.json())?.user?.id;
  if(typeof id==='string' && id.trim() && workspaceId()===id) return JSON.stringify([id,role]);
  return undefined;
}

// No query cache, persisted search history or shared private data. A change of
// principal requires a fresh page. A hidden document must revalidate on return.
function observe(show:(principal:string)=>void){
  let first='', ended=false, paused=false, running:AbortController|undefined, timer:number|undefined;
  const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('atlas-retained-expiry'):null;
  function clear(){
    clearInterval(timer);
    running?.abort();
    running=undefined;
    flushSync(()=>show(''));
  }
  function stop(){ ended=true; clear(); }
  function exit(event:MouseEvent){
    const node=event.target instanceof Element && event.target.closest('a,button');
    if(node && (node.getAttribute('href')?.startsWith('/api/logout') || /^(sign out|log out|logout)$/i.test(node.textContent?.trim()||''))){
      stop(); channel?.postMessage('expired');
    }
  }
  async function check(){
    if(ended || paused || document.hidden || running) return;
    const ctrl=running=new AbortController();
    const timeout=window.setTimeout(()=>{if(running===ctrl) stop()},12000);
    ctrl.signal.addEventListener('abort',()=>clearTimeout(timeout),{once:true});
    try{
      const principal=await identity(ctrl.signal);
      if(ctrl.signal.aborted) return;
      if(!principal || (first && principal!==first)){stop();return}
      first=principal;
      show(first);
      if(timer===undefined)timer=window.setInterval(check,30000);
    }catch{if(!ctrl.signal.aborted) stop()}
    finally{clearTimeout(timeout); if(running===ctrl) running=undefined}
  }
  function leave(){paused=true;clear();timer=undefined}
  function storage(e:StorageEvent){if(e.key==='atlas_workspace_access_signal')stop()}
  function visibility(){if(document.hidden) leave();else {paused=false;void check()}}
  window.addEventListener('pagehide',leave);
  window.addEventListener('pageshow',visibility);
  window.addEventListener('storage',storage);
  window.addEventListener('focus',check);
  document.addEventListener('visibilitychange',visibility);
  document.addEventListener('click',exit,true);
  channel?.addEventListener('message',stop);
  void check();
  return ()=>{
    ended=true; running?.abort(); clearInterval(timer);
    window.removeEventListener('pagehide',leave);
    window.removeEventListener('pageshow',visibility);
    window.removeEventListener('storage',storage);
    window.removeEventListener('focus',check);
    document.removeEventListener('visibilitychange',visibility);
    document.removeEventListener('click',exit,true);
    channel?.close();
  };
}

function validPoint(p:Pin){
  return !!p && Number.isFinite(p.lat) && Math.abs(p.lat)<=90 && Number.isFinite(p.lon) && Math.abs(p.lon)<=180
    && typeof p.key==='string' && typeof p.name==='string' && typeof p.address==='string' && typeof p.source==='string'
    && (p.slug===null||typeof p.slug==='string');
}
async function read(principal:string,state:string,slug:string,signal:AbortSignal){
  const path=principal
    ? (slug?'/api/agencies/retained/'+state+'/'+encodeURIComponent(slug):'/api/agencies/retained/'+state)
    : (slug?'/api/public-agencies/retained/'+state+'/'+encodeURIComponent(slug):'/api/public-agencies/retained/'+state);
  const res=await fetch(path,{...options,credentials:principal?'include':runtimePublicReadCredentialMode(),signal});
  if(res.status===404) return null;
  if(!res.ok) throw new Error();
  const data:Data=await res.json();
  if(signal.aborted || data.state!==state || !Array.isArray(data.points) ||
     (slug && (data.slug!==slug || typeof data.name!=='string'|| !Array.isArray(data.sections) ||
       !data.sections.every(s=>typeof s?.title==='string'&&Array.isArray(s.items)&&s.items.every(t=>typeof t==='string'))))) throw new Error();
  const points=data.points.filter(p=>validPoint(p) && (!slug || p.slug===slug));
  if((principal&&await identity(signal)!==principal) || signal.aborted) throw new Error();
  return {...data,points};
}

// Mirror the bundled Census county renderer's projection, including Alaska.
function project(p:Pin,state:string,[west,south,east,north]:number[]){
  const cos=Math.cos((south+north)*Math.PI/360);
  const dx=Math.max(.05,east-west)*cos,dy=Math.max(.05,north-south);
  const scale=Math.min(712/dx,372/dy);
  const lon=state==='AK' && p.lon>0?p.lon-360:p.lon;
  return {x:380+((lon-west)*cos-dx/2)*scale,y:210+(north-p.lat-dy/2)*scale};
}
function search(points:Pin[],query:string){
  const terms=query.trim().toLowerCase().split(/\s+/);
  if(!terms[0]) return points;
  const digits=query.replace(/[^0-9]/g,'');
  return points.filter(p=>{
    const r=p.registry;
    if(r?.phone && digits.length>=7 && !/[a-z]/i.test(query) && r.phone.replace(/-/g,'').includes(digits))return true;
    const index=[p.name,p.address,p.key,p.slug,p.source,r?.phone,r?.countyFips,...(r?.taxonomy||[]),...(r?.dba||[])].join(' ').toLowerCase();
    return terms.every(t=>index.includes(t));
  });
}
function RegistryCard({site}:{site:Pin}){
  const r=site.registry;
  if(!r || !/^NPI:[0-9]{10}$/.test(site.key) || r.entity!=='NPPES Type 2 organization')return null;
  const labels:Record<string,string>={'341600000X':'Ambulance','3416L0300X':'Land ambulance','3416A0800X':'Air ambulance','3416S0300X':'Water ambulance'};
  const names=r.dba||[];
  return h('details',{className:'my-2 rounded-lg border border-slate-300 px-3 py-2'},
    h('summary',{className:'cursor-pointer font-semibold'},'Organization profile'),
    h('div',{className:'mt-3 space-y-2'},
      h('p',{className:'font-semibold'},r.entity,' · ',site.key.replace(':',' ')),
      r.phone && /^\d{3}-\d{3}-\d{4}$/.test(r.phone) &&
        h('p',null,'Practice phone ',h('a',{className:link,href:'tel:+1'+r.phone.replace(/-/g,'')},r.phone)),
      h('p',null,'Updated ',r.updated,' · County FIPS ',r.countyFips),
      h('p',null,'NPPES taxonomy codes · ',r.taxonomy.map(code=>labels[code]?labels[code]+' ('+code+')':code).join(', ')),
      names.length>0 && h('details',null,
        h('summary',{className:'cursor-pointer font-semibold'},'Other business names (',names.length,')'),
        h('ul',{className:'list-disc pl-4 mt-2 max-h-40 overflow-auto'},...names.map(name=>h('li',{key:name},name)))),
      r.related && h('p',null,r.related),
      !site.slug && r.billing && r.billing.length>0 && h('details',null,
        h('summary',{className:'cursor-pointer font-semibold'},'Billing history for this NPI'),
        h('p',{className:'my-2'},'This history belongs to the billing organization. Confirm who operated the service before using it in a department review.'),
        h('ul',{className:'list-disc pl-4 space-y-2 max-h-72 overflow-auto'},...r.billing.map((text,i)=>h('li',{key:i},text)))),
      h('p',null,'Confirm who operates at this address, which services they provide and who approves equipment purchases.')));
}
function directions(p:Pin){
  if(p.directions===true && p.address.trim()) return 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(p.address.trim());
  return undefined;
}
function Site({p,state,profile}:{p:Pin;state:string;profile:boolean}){
  const ref=!profile && p.slug && parseProviderProfileRef(state+'/'+p.slug);
  const url=directions(p);
  return h('article',{className:'rounded-lg border border-slate-300 p-3 space-y-1'},
    h('strong',null,p.name),h('p',null,p.address||'Street address unavailable'),
    h('p',null,p.source,' · ',p.lat.toFixed(5),', ',p.lon.toFixed(5)),
    p.registry && h(RegistryCard,{key:p.key,site:p}),
    h('div',{className:'flex flex-wrap gap-4'},
      ref && h('a',{href:providerProfileHref(ref)+'#overview',className:link},'Open provider profile'),
      !profile && !ref && 'No confirmed provider link',
      url?h('a',{href:url,rel:'noopener noreferrer',target:'_blank',className:link},'Directions ↗'):'Directions withheld'));
}
function Sites({data}:{data:Data}){
  const {state,points}=data;
  const [shape,setShape]=useState<Shape|null>();
  const [query,setQuery]=useState('');
  const [scope,setScope]=useState('all');
  const [index,setIndex]=useState(0);
  const [zoom,setZoom]=useState(1);
  useEffect(()=>{
    let live=true;
    void import('../services/countyBoundaryHierarchyService').then(async({countyBoundaryHierarchy:c})=>{
      await c.fetchStateCountyBoundaries(state);
      if(live)setShape(c.projectStateCountiesToSvg(state,760,420,24));
    }).catch(()=>{if(live)setShape(null)});
    return ()=>{live=false};
  },[state]);
  const hits=useMemo(()=>search(points.filter(p=>
    scope==='all' || (scope==='linked' && p.slug) || (scope==='registry' && p.registry) || (scope==='unlinked' && !p.slug)
  ),query),[points,query,scope]);
  const marks=useMemo(()=>shape?.projectedCounties.length?hits.map(p=>project(p,state,shape.bbox)):[],[shape,hits,state]);
  const selected=hits[index],center=marks[index],start=Math.floor(index/12)*12;
  const vb=zoom===1||!center?'0 0 760 420':[center.x-380/zoom,center.y-210/zoom,760/zoom,420/zoom].join(' ');
  return h('div',{className:'space-y-3'},
    !data.slug && h('label',{className:'block'},'Location filter',
      h('select',{className:'block w-full border rounded-lg p-2 bg-transparent',value:scope,onChange:(e:ChangeEvent<HTMLSelectElement>)=>{setScope(e.target.value);setIndex(0);setZoom(1)}},
        h('option',{value:'all'},'All locations'),
        h('option',{value:'linked'},'Linked to a provider'),
        h('option',{value:'registry'},'Organization profiles'),
        h('option',{value:'unlinked'},'No confirmed provider link'))),
    h('label',{className:'block'},'Search locations',h('input',{type:'search',value:query,autoComplete:'off',className:'block w-full border rounded-lg p-2 bg-transparent',placeholder:'Name, address, NPI or phone',onChange:(e:ChangeEvent<HTMLInputElement>)=>{setQuery(e.target.value);setIndex(0);setZoom(1)}})),
    h('p',{role:'status'},hits.length,' of ',points.length,' locations in ',state,selected?' · Selected '+(index+1):''),
    selected && h('div',{className:'grid gap-3 lg:grid-cols-2'},
      h('div',{className:'space-y-2'},
        center && shape?h('svg',{viewBox:vb,role:'img','aria-label':state+' county map. Select a location using the results list.',style:{width:'100%',background:'#f0f7fb',borderRadius:12,aspectRatio:'760/420'}},
          ...shape.projectedCounties.map(c=>h('path',{key:c.countyFips,d:c.svgPath,fill:'#d4e7e8',stroke:'#98b6c4',strokeWidth:.8/zoom},h('title',null,c.countyName))),
          ...marks.map(({x,y},i)=>h('circle',{key:hits[i].key,cx:x,cy:y,r:5/zoom,fill:'#0a536c',stroke:'white',strokeWidth:1/zoom,style:{cursor:'pointer'},onClick:()=>setIndex(i)},h('title',null,hits[i].name))),
          h('circle',{cx:center.x,cy:center.y,r:8/zoom,fill:'#b54013',stroke:'white',strokeWidth:2/zoom,pointerEvents:'none'}))
          :h('p',null,shape===undefined?'Loading county boundaries…':'County boundaries unavailable. All locations are listed.'),
        center && h('div',{className:'flex gap-2 flex-wrap'},...[1,3,10,30].map(z=>h('button',{key:z,type:'button',className:button,'aria-pressed':zoom===z,onClick:()=>setZoom(z)},z===1?'Fit state':z+'×'))),
        h('div',{'aria-live':'polite'},h(Site,{key:selected.key,p:selected,state,profile:!!data.slug}))),
      h('div',null,
        h('div',{className:'flex flex-wrap gap-2'},
          h('button',{type:'button',className:button,disabled:start===0,onClick:()=>setIndex(start-12)},'Previous'),
          h('button',{type:'button',className:button,disabled:start+12>=hits.length,onClick:()=>setIndex(start+12)},'Next')),
        h('ol',{start:start+1,style:{maxHeight:340,overflowY:'auto'}},...hits.slice(start,start+12).map((p,i)=>
          h('li',{key:p.key},h('button',{type:'button',className:'block w-full px-2 py-2 text-left border-b','aria-pressed':index===start+i,onClick:()=>setIndex(start+i)},
            index===start+i?'● ':'',p.name,h('small',{className:'block'},p.address||p.source))))))));
}

function ProviderBrief({data,principal}:{data:Data;principal:string}){
  const sections=data.sections||[];
  const first=sections.find(s=>s.items.length)?.title;
  const [query,filter]=useState('');
  const terms=query.trim().toLowerCase().split(/\s+/);
  const visible=sections.filter(s=>s.items.length).map(s=>({
    title:s.title,
    items:s.items.filter(item=>terms.every(t=>(s.title+' '+item).toLowerCase().includes(t)))
  })).filter(s=>s.items.length);
  return h('div',{className:'space-y-3'},
    principal && data.slug && h(ProfileChecks,{principal,state:data.state,slug:data.slug,sections}),
    h('h3',{className:'font-bold'},'Source records · ',data.name),
    typeof data.score==='string' && data.score && h('p',null,'TPS · ',data.score),
    h('label',{className:'block'},'Find evidence in this profile',
      h('input',{type:'search',value:query,autoComplete:'off',placeholder:'Try grants, ALS, equipment or a year',
        className:'block w-full mt-1 border rounded-lg p-2 bg-transparent',onChange:(e:ChangeEvent<HTMLInputElement>)=>filter(e.target.value)})),
    !visible.length && h('p',{role:'status'},'No matching evidence. Try another term or clear your search.'),
    ...visible.map((s,index)=>h('details',{key:index+s.title+String(!!query.trim()),open:!!query.trim()||undefined,className:'border-b pb-2'},
      h('summary',{className:'cursor-pointer font-semibold'},s.title,' (',s.items.length,')'),
      h('ul',{className:'list-disc pl-5 space-y-1'},...s.items.map((item,n)=>h('li',{key:n},item))))),
    !query.trim() && h('details',null,h('summary',{className:'cursor-pointer font-semibold'},'Discovery and coaching'),
      h('p',null,'Ask ',data.name,first?' what has changed since the latest record on '+first.toLowerCase()+'.':' which services it currently operates.'),
      h('p',null,data.points.length>1?'Confirm which site is responsible for the decision.':'Confirm the decision maker and the service location.',' Verify timing directly before treating any score as a buying signal.')),
    data.points.length?h('details',null,h('summary',{className:'cursor-pointer font-semibold'},'Mapped locations (',data.points.length,')'),h(Sites,{data}))
      :h('p',null,'No confirmed location linked.'));
}

type RequestProps={focus?:string;principal:string;state:string;slug:string};
function Request({principal,state,slug,focus}:RequestProps){
  const [data,setData]=useState<Data|null>();
  const [attempt,retry]=useState(0);
  const [failed,fail]=useState(false);
  useEffect(()=>{
    const c=new AbortController();
    void read(principal,state,slug,c.signal)
      .then(value=>{if(!c.signal.aborted)setData(value)})
      .catch(()=>{if(!c.signal.aborted)fail(true)});
    return ()=>c.abort();
  },[state,slug,principal,attempt]);
  if(failed)return h('button',{type:'button',className:button,onClick:()=>{fail(false);retry(attempt+1)}},'Retained edition unavailable · Retry');
  if(data===undefined)return h('p',{role:'status'},'Loading retained evidence…');
  if(!data)return h('p',null,'No matching retained edition.');
  return slug?h(ProviderBrief,{data,principal}):h(Sites,{data:focus?{...data,points:data.points.filter(p=>p.slug===focus)}:data});
}
function Selector({principal,initial}:{principal:string;initial:string}){
  const [state,select]=useState(states.includes(initial)?initial:'');
  const [open,toggle]=useState(false);
  const [focus,limit]=useState('');
  return h('section',{className:panel,'aria-label':'Workspace locations'},
    principal && h(FieldQueue,{principal,states,initial,onMap:(region:string,id:string)=>{select(region);limit(id);toggle(true)}}),
    open && focus && h('button',{type:'button',className:button,onClick:()=>limit('')},'Show all state locations'),
    h('button',{type:'button',className:button,'aria-expanded':open,onClick:()=>toggle(!open)},open?'Hide provider locations':'Show provider locations'),
    open && h('label',{className:'block'},'State or district ',h('select',{value:state,className:button,onChange:(e:ChangeEvent<HTMLSelectElement>)=>{limit('');select(e.target.value)}},
      h('option',{value:''},'Choose a state'),...states.map(s=>h('option',{key:s,value:s},s)))),
    open && state && h(Request,{key:state+focus,principal,state,slug:'',focus}));
}
function usePrincipal(){
  const [principal,show]=useState('');
  const member=workspaceId();
  useEffect(()=>{if(member)return observe(show);show('');return undefined},[member]);
  return principal;
}
export function RetainedMap({state}:{state:string}){
  const principal=usePrincipal();
  return h(Selector,{key:principal+state,principal,initial:state});
}
export function RetainedProfile({record}:{record:ProviderProfileRef}){
  const principal=usePrincipal();
  const slug=record.source+'/'+record.id;
  if(!principal)return h('details',{className:panel,key:record.state+'/'+slug},
    h('summary',{className:'cursor-pointer font-semibold'},'Account plan, discovery questions and mapped locations'),
    h(Request,{key:record.state+'/'+slug,principal,state:record.state,slug}));
  return h('section',{className:panel,'aria-label':'Private provider record'},
    h(Request,{key:principal+record.state+'/'+slug,principal,state:record.state,slug}));
}
