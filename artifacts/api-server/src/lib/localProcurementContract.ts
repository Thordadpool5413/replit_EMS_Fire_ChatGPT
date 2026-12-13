/** Public local source monitoring. A retrieval is not verification of purchasing intent. */
import {FEDERAL_STATES} from './federalDiscoveryContract';
export const localStates=FEDERAL_STATES;
type Watch={id:string;state:string;providerKey:string;projectId:string;categories:readonly string[];kind:'capital-plan'|'budget'|'council'|'minutes';url:string;format:'pdf'|'html';matter?:{client:string;id:number;guid:string}};
export const localWatches:readonly Watch[]=[
 {id:'boca-cip',state:'FL',providerKey:'STATE-EMS:FL:license:5003',projectId:'boca-cip-1250322',categories:['monitor'],kind:'capital-plan',format:'pdf',url:'https://myboca.us/DocumentCenter/View/44551/FY2026-27-through-FY2031-32-Proposed-CIP#page=85'},
 {id:'north-lauderdale-budget',state:'FL',providerKey:'FDID:FL:10132',projectId:'north-lauderdale-fy2028-fire-lifepacks',categories:['monitor'],kind:'budget',format:'pdf',url:'https://cms7files1.revize.com/northlauderdale/2026%20Proposed%20Budget%20Book.pdf#page=208'},
 {id:'brevard-7981',state:'FL',providerKey:'FDID:FL:19182',projectId:'brevard-legistar-7981',categories:['transport equipment'],kind:'council',format:'html',url:'https://brevardfl.legistar.com/LegislationDetail.aspx?GUID=9F254495-784C-45CB-99E8-095777FDD297&ID=7398381&FullText=1',matter:{client:'brevardfl',id:7398381,guid:'9F254495-784C-45CB-99E8-095777FDD297'}},
 {id:'lauderhill-298',state:'FL',providerKey:'FDID:FL:10062',projectId:'lauderhill-24r-12-298',categories:['monitor'],kind:'council',format:'html',url:'https://lauderhill-fl.legistar.com/LegislationDetail.aspx?GUID=9E2451A9-FC61-4165-AEEE-189C4D4921AD&ID=7041862',matter:{client:'lauderhill-fl',id:7041862,guid:'9E2451A9-FC61-4165-AEEE-189C4D4921AD'}},
 {id:'merced-798',state:'CA',providerKey:'FDID:CA:24030',projectId:'merced-council-26-798',categories:['monitor'],kind:'council',format:'html',url:'https://cityofmerced.legistar.com/LegislationDetail.aspx?FullText=1&GUID=5289737F-2C4D-4207-BA29-7CCD724A6660&ID=8257494',matter:{client:'cityofmerced',id:8257494,guid:'5289737F-2C4D-4207-BA29-7CCD724A6660'}},
 {id:'contra-costa-683',state:'CA',providerKey:'FDID:CA:07090',projectId:'contra-costa-board-25-683',categories:['monitor'],kind:'council',format:'html',url:'https://contra-costa.legistar.com/LegislationDetail.aspx?GUID=1788272F-9372-4736-9FA9-28BDEB9B5771&ID=7146041&Options=&Search=',matter:{client:'contra-costa',id:7146041,guid:'1788272F-9372-4736-9FA9-28BDEB9B5771'}},
 {id:'orange-359',state:'CA',providerKey:'FDID:CA:30060',projectId:'orange-council-25-0359',categories:['supplies'],kind:'council',format:'html',url:'https://cityoforange.legistar.com/LegislationDetail.aspx?FullText=1&GUID=9D537F6C-2EE3-4AFE-9B26-4916AE616DFE&ID=7443933&Options=&Search=',matter:{client:'cityoforange',id:7443933,guid:'9D537F6C-2EE3-4AFE-9B26-4916AE616DFE'}},
 {id:'ann-arbor-125',state:'MI',providerKey:'FDID:MI:08101',projectId:'ann-arbor-council-21-0125',categories:['cpr'],kind:'council',format:'html',url:'https://a2gov.legistar.com/LegislationDetail.aspx?FullText=1&GUID=75B85574-DE72-430A-B637-283727986A68&ID=4773971&Options=&Search=',matter:{client:'a2gov',id:4773971,guid:'75B85574-DE72-430A-B637-283727986A68'}},
 {id:'durham-0145',state:'NC',providerKey:'NPI:1437159613',projectId:'durham-county-26-0145',categories:['monitor','aed'],kind:'minutes',format:'pdf',url:'https://dconc.gov/Board-of-Commissioners1/Agendas-and-Minutes/2026/4.13.2026-RS.pdf#page=34'},
 {id:'brownsville-preview',state:'TX',providerKey:'FDID:TX:BV701',projectId:'brownsville-commission-2026-12-01-lp35',categories:['monitor'],kind:'council',format:'html',url:'https://www.brownsvilletx.gov/m/Newsflash/Home/Detail/3641'},
 {id:'brownsville-approval',state:'TX',providerKey:'FDID:TX:BV701',projectId:'brownsville-commission-2026-12-01-lp35',categories:['monitor'],kind:'council',format:'html',url:'https://www.brownsvilletx.gov/m/Newsflash/Home/Detail/3664'},
 {"id":"pembroke-2757","state":"FL","providerKey":"FDID:FL:10082","projectId":"pembroke-26-2757","categories":["monitor"],"kind":"council","format":"html","url":"https://ppines.legistar.com/LegislationDetail.aspx?FullText=1&GUID=AA3CD82E-5581-4F49-97B0-DC4FBCE8389C&ID=8156411","matter":{"client":"ppines","id":8156411,"guid":"AA3CD82E-5581-4F49-97B0-DC4FBCE8389C"}},
 {"id":"flagler-aed-budget","state":"FL","providerKey":"FDID:FL:61091","projectId":"flagler-2026-public-aed-program","categories":["aed"],"kind":"budget","format":"pdf","url":"https://www.flaglercounty.gov/files/assets/county/v/6/admin/documents/bocc-agenda-documents/2026-bocc-documents/updated-2026-06-15-bocc-regular-agenda-and-links.pdf"},
 {"id":"newport-1985","state":"CA","providerKey":"FDID:CA:30055","projectId":"newport-26-1985","categories":["monitor","cpr"],"kind":"council","format":"html","url":"https://newportbeach.legistar.com/LegislationDetail.aspx?G=40777422-16DC-4CA0-B6D7-28AC6D96FE42&GUID=27FD4F66-67B1-4751-B0BD-C8239A618588&ID=7954308&Options=&Search=","matter":{"client":"newportbeach","id":7954308,"guid":"27FD4F66-67B1-4751-B0BD-C8239A618588"}},
 {"id":"pittsfield-9-7","state":"MI","providerKey":"FDID:MI:08108","projectId":"pittsfield-board-2026-10-28-9-7","categories":["monitor"],"kind":"minutes","format":"pdf","url":"https://www.pittsfield-mi.gov/AgendaCenter/ViewFile/Agenda/_11182026-1032#page=7"},
 {"id":"borger-lifepak","state":"TX","providerKey":"FDID:TX:KZ601","projectId":"borger-council-2025-02-04-lifepak35","categories":["monitor"],"kind":"minutes","format":"pdf","url":"https://www.borgertx.gov/AgendaCenter/ViewFile/Minutes/_02042025-481#page=7"},
 {"id":"cookeville-6d","state":"TN","providerKey":"FDID:TN:71333","projectId":"cookeville-council-2026-03-19-6d","categories":["monitor"],"kind":"minutes","format":"pdf","url":"https://www.cookeville-tn.gov/AgendaCenter/ViewFile/Minutes/_03192026-783#page=2"},
 {"id":"broken-arrow-1516","state":"OK","providerKey":"FDID:OK:72002","projectId":"broken-arrow-council-26-1516","categories":["monitor"],"kind":"minutes","format":"pdf","url":"https://brokenarrow.legistar.com/View.ashx?GUID=C27D136F-6DCB-45A9-BE60-5EB18E3B361D&ID=16107475&M=F#page=2"},
 {"id":"broken-arrow-1517","state":"OK","providerKey":"FDID:OK:72002","projectId":"broken-arrow-council-26-1517","categories":["cpr"],"kind":"minutes","format":"pdf","url":"https://brokenarrow.legistar.com/View.ashx?GUID=C27D136F-6DCB-45A9-BE60-5EB18E3B361D&ID=16107475&M=F#page=2"},
 {"id":"westbrook-monitor","state":"ME","providerKey":"FDID:ME:C0260","projectId":"westbrook-fy2025-monitor-replacement","categories":["monitor"],"kind":"capital-plan","format":"pdf","url":"https://www.westbrookmaine.gov/AgendaCenter/ViewFile/ArchivedAgenda/_01062025-828#page=8"}
];
export const laTopics={cardiac:['defibrillator','cardiac monitor','lifepak','heartstart','zoll'],cpr:['mechanical cpr','chest compression','autopulse','lucas device','lucas 3'],ventilation:['ventilator','hamilton medical','z vent','oxylog'],ambulance:['ambulance','emergency medical services','emergency medical equipment'],software:['patient care report','epcr','ambulance billing','ems billing','computer aided dispatch','imagetrend','traumasoft']} as const;
export type LaTopic=keyof typeof laTopics;
export const laEndpoint='https://data.lacity.org/resource/h8mw-iegk.json';
export const laFields=':id as source_id,name,awardamt,awarddept,contractno,oppid,awarddate,expdate,vendorname,opptitle';
export function laRecordUrl(id:string){const u=new URL(laEndpoint);u.searchParams.set('$select',laFields);u.searchParams.set('$where',":id = '"+id+"'");return u.href;}
export function matterUrl(w:Watch){return w.matter?'https://webapi.legistar.com/v1/'+w.matter.client+'/matters/'+w.matter.id:undefined;}
export function laMatches(title:string,topic:LaTopic){const t=' '+title.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()+' ';return laTopics[topic].some(x=>t.includes(' '+x+' ')||t.includes(' '+x+'s '));}
export type LocalDocument={id:string;sha256:string;bytes:number;format:'pdf'|'html';change:'baseline'|'unchanged'|'changed';matter:{title:string;file:string;status:string;body:string;passedDay:string|null;enactedDay:string|null;version:string|null}|null};
export type LocalAward={id:string;title:string;department:string;contract:string|null;opportunity:string|null;awardDay:string;expires:string|null;amount:number|null;vendor:string|null;url:string};
export type LocalScope={id:string;status:'retrieved'|'partial'|'unavailable';attemptedAt:string;lastSuccess:string|null;document:LocalDocument|null;awards:LocalAward[];sourceRows:number;withheld:number;hasMore:boolean};
export type LocalSample={schemaVersion:1;state:string;runAt:string;scopes:LocalScope[]};
export function localScopeIds(state:string){return [...localWatches.filter(w=>w.state===state).map(w=>w.id),...(state==='CA'?Object.keys(laTopics).map(t=>'la-'+t):[])];}
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const keys=(x:Record<string,unknown>,fields:string[])=>Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k));
const str=(x:unknown,n:number):x is string=>typeof x==='string'&&!!x.trim()&&x.length<=n&&!/[\u0000-\u001f\u007f]/.test(x);
const opt=(x:unknown,n:number)=>x===null||str(x,n);
export const localDay=(x:unknown):x is string=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const iso=(x:unknown):x is string=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const count=(x:unknown,max:number):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<=max;
const expansionIds=new Set(["pembroke-2757","flagler-aed-budget","newport-1985","pittsfield-9-7","borger-lifepak","cookeville-6d","broken-arrow-1516","broken-arrow-1517","westbrook-monitor"]);
export function validateLocalSample(raw:unknown,state:string,now=Date.now()):LocalSample{
 return validateLocalSampleInternal(raw,state,now,localScopeIds(state));
}
/** Accept only the complete previous schema-1 scope set, not arbitrary partial
 * snapshots. New watches have no fabricated previous attempt or success. */
export function validatePriorLocalSample(raw:unknown,state:string,now=Date.now()):LocalSample{
 const current=localScopeIds(state),legacy=current.filter(id=>!expansionIds.has(id));
 if(legacy.length&&obj(raw)&&Array.isArray(raw.scopes)&&raw.scopes.length===legacy.length)return validateLocalSampleInternal(raw,state,now,legacy);
 return validateLocalSample(raw,state,now);
}
function validateLocalSampleInternal(raw:unknown,state:string,now:number,expected:string[]):LocalSample{
 if(!localStates.includes(state)||!obj(raw)||!keys(raw,['schemaVersion','state','runAt','scopes'])||raw.schemaVersion!==1||raw.state!==state||!iso(raw.runAt)||Date.parse(raw.runAt)>now+60000||!Array.isArray(raw.scopes)||raw.scopes.length!==expected.length)throw Error('Invalid local sample');
 const runAt=raw.runAt,seen=new Set<string>(),scopes:LocalScope[]=[];
 for(const x of raw.scopes){
  if(!obj(x)||!keys(x,['id','status','attemptedAt','lastSuccess','document','awards','sourceRows','withheld','hasMore'])||typeof x.id!=='string'||!expected.includes(x.id)||seen.has(x.id)||!['retrieved','partial','unavailable'].includes(String(x.status))||x.attemptedAt!==runAt||!(x.lastSuccess===null||iso(x.lastSuccess)&&x.lastSuccess<=runAt)||x.status==='unavailable'&&x.lastSuccess===runAt||x.status!=='unavailable'&&x.lastSuccess!==runAt||!count(x.sourceRows,25)||!count(x.withheld,25)||typeof x.hasMore!=='boolean'||!Array.isArray(x.awards))throw Error('Invalid local scope');
  const w=localWatches.find(w=>w.id===x.id),d=x.document;
  if(w){
   if(x.awards.length||x.sourceRows||x.withheld||x.hasMore||x.status==='retrieved'&&!d||x.status==='partial'&&!d||x.lastSuccess===null&&d!==null)throw Error('Invalid document counters');
   if(d!==null){if(!obj(d)||!keys(d,['id','sha256','bytes','format','change','matter'])||d.id!==w.id||typeof d.sha256!=='string'||!/^[a-f0-9]{64}$/.test(d.sha256)||!count(d.bytes,24*1024*1024)||d.bytes===0||d.format!==w.format||!['baseline','unchanged','changed'].includes(String(d.change)))throw Error('Invalid document fingerprint');
    const m=d.matter;if(m!==null&&(!w.matter||!obj(m)||!keys(m,['title','file','status','body','passedDay','enactedDay','version'])||!str(m.title,2000)||!str(m.file,160)||!str(m.status,160)||!str(m.body,300)||!(m.passedDay===null||localDay(m.passedDay))||!(m.enactedDay===null||localDay(m.enactedDay))||!opt(m.version,80)))throw Error('Invalid legislative observation');}
  }else{
   if(d!==null||x.awards.length+x.withheld!==x.sourceRows||x.status==='retrieved'&&(x.withheld||x.hasMore)||x.status==='partial'&&!x.withheld&&!x.hasMore||x.lastSuccess===null&&x.sourceRows)throw Error('Invalid award counters');
   const topic=x.id.slice(3) as LaTopic,ids=new Set<string>();
   for(const z of x.awards){if(!obj(z)||!keys(z,['id','title','department','contract','opportunity','awardDay','expires','amount','vendor','url'])||!str(z.id,120)||!/^[A-Za-z0-9:_-]+$/.test(z.id)||ids.has(z.id)||!str(z.title,1000)||!laMatches(z.title,topic)||!str(z.department,300)||!opt(z.contract,160)||!opt(z.opportunity,160)||!localDay(z.awardDay)||z.awardDay>runAt.slice(0,10)||!(z.expires===null||localDay(z.expires))||!(z.amount===null||typeof z.amount==='number'&&Number.isFinite(z.amount)&&Math.abs(z.amount)<=1e15)||!opt(z.vendor,300)||z.url!==laRecordUrl(z.id))throw Error('Invalid local award row');ids.add(z.id);}
  }
  seen.add(x.id);scopes.push(x as unknown as LocalScope);
 }
 return {schemaVersion:1,state,runAt,scopes:expected.map(id=>scopes.find(s=>s.id===id)!)};
}
export function reconcileLocalSample(state:string,prior:LocalSample|undefined,attempts:LocalScope[],now:number):LocalSample{
 const runAt=new Date(now).toISOString();
 if(prior){prior=validatePriorLocalSample(prior,state,now);if(prior.runAt>=runAt)throw Error('Local monitoring clock did not advance');}
 const next=validateLocalSample({schemaVersion:1,state,runAt,scopes:attempts},state,now);
 return validateLocalSample({...next,scopes:next.scopes.map(x=>{
  const old=prior?.scopes.find(s=>s.id===x.id);
  if(x.status==='unavailable'&&old)return {...old,status:'unavailable',attemptedAt:runAt};
  if(x.document)return {...x,document:{...x.document,change:old?.document?old.document.sha256===x.document.sha256&&JSON.stringify(old.document.matter)===JSON.stringify(x.document.matter)?'unchanged':'changed':'baseline'}};
  return x;
 })},state,now);
}
