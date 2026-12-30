import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import type {ProviderEvidence,ProviderEvidenceSource} from '../data/providerProfileEvidence';
import type {PublicProviderProfile} from './publicProviderProfile';
import {departmentAliases,profileSourceKey} from './departmentIdentity';
import {providerAuthorityLinks} from './procurementAuthorityInventory';
import type {SupplementalEvidence} from './supplementalPublicEvidence';
import {stationHistorySource,stationIdentityLabel} from './stationHistory';

export type DepthFact={key:string;value:string;scope:string;source:ProviderEvidenceSource};
const good=(v?:string|null):v is string=>!!v?.trim()&&!/^(?:none|unknown|n\/?a|not reported|<unavail>|not available|null|-)$/i.test(v.trim());
const exactDate=(s:string)=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const count=(n:number)=>Number.isSafeInteger(n)&&n>=0;
// A result belongs to one route and a specific document. Historical dates and
// agency scope travel with the value, including in the expanded checklist.
export function retainedDepth(ref:ProviderProfileRef,records:PublicProviderProfile[],e?:ProviderEvidence,x?:SupplementalEvidence){
 const facts:DepthFact[]=[];
 const physical=(v?:string)=>good(v)&&!/^\s*(?:P\.?\s*O\.?\s*BOX|POST OFFICE BOX|PMB)\b/i.test(v);
 const seen=new Set<string>();
 const key=profileSourceKey(ref);
 const keys=new Set([key,...departmentAliases(ref.state,key)]);
 const add=(key:string,value:string|undefined,scope:string,source:ProviderEvidenceSource)=>{
  if(!good(value)||!good(source?.date)||!good(source.label)||!/^https:\/\//.test(source.url))return;
  const id=JSON.stringify([key,value,scope,source.url,source.date]);
  if(!seen.has(id)){seen.add(id);facts.push({key,value,scope,source});}
 };
 const primary=records.find(p=>p.stateCode===ref.state&&p.registryKey===key);
 if(primary&&ref.source==='registry'&&/^NPI:\d{10}$/.test(key)&&primary.source.date){
  const src={label:primary.source.name,url:primary.source.url,date:primary.source.date};
  const name=primary.registryFields?.find(f=>f.label==='Registered name')?.value;
  if(good(name))add('organization.parent',name,'Registered organization · '+key+' · ownership and staffing unverified',src);
  if(good(name)&&primary.registryFields?.some(f=>f.label==='Operating name source'&&f.value==='CMS NPPES registered DBA')){
   add('organization.relationship',primary.registryFields.find(f=>f.label==='Operating name')?.value,'Registered business name · '+key,src);
  }
 }
 // The Texas export explicitly labels the legal and operating names.
 // Its address is for mail and must never establish an operating base.
 if(ref.state==='TX'&&ref.source==='regional-ems'&&/^TX-DSHS:(license|registration):[0-9]+$/.test(key)&&
    primary?.source.name==='Texas DSHS source roster'&&primary.source.date){
  const src={label:primary.source.name,url:primary.source.url,date:primary.source.date};
  const legal=primary.registryFields?.find(f=>f.label==='Legal name')?.value;
  const alias=primary.registryFields?.find(f=>f.label==='Operating name')?.value;
  if(good(legal)){
   add('organization.parent',legal,'Credential holder · '+key,src);
   if(good(alias)&&alias.trim().toUpperCase()!==legal.trim().toUpperCase())
    add('organization.relationship',alias,'Operating name on '+key,src);
  }
 }
 for(const r of x?.practices??[]){
  if(r.relationship!=='linked_operating_identity'||'NPI:'+r.parentNpi!==key||r.parentState!==ref.state||
     !good(r.parentName)||!good(r.address.street)||!good(r.address.city)||!good(r.address.zip)||
     !r.sourceKey.startsWith(key+':secondary:')||r.sharedAddressAcrossNpis||r.crossState||r.address.state!==ref.state)continue;
  const src={label:'NPPES secondary practice · row '+r.sourceRow,date:'2026-11-09 monthly release',url:r.sourceUrl};
  const address=[r.address.street,r.address.city,r.address.state,r.address.zip].join(', ');
  add('organization.site',address,'Registered practice only · '+key,src);
  add('organization.relationship','Secondary practice of '+r.parentName,address,src);
 }
 // Only field-reviewed observations from nationalAgenciesData are eligible.
 // Its modeled national sales and clinical metrics have no role in these fields.
 if(key==='STATE-EMS:FL:license:1312'&&primary?.name==='Miami-Dade County Fire Rescue Department'){
  const scope='Miami-Dade Fire Rescue · FL license 1312';
  const q={label:'Miami-Dade County Q2 performance report',date:'FY 2024–25 Q2',url:'https://www.miamidade.gov/resources/management/documents/performance/quarterly-reports/FY2024-25/Q2/fire-rescue.pdf'};
  add('vehicles.frontline','65 front-line rescue units',scope,q);
  add('vehicles.assignment','Front-line rescue',scope,q);
  add('operations.area','1,907 square miles',scope,q);
  const memo={label:'Miami-Dade County · Item 8(P)(13)',date:'2026-10-06',url:'https://www.miamidade.gov/govaction/legistarfiles/Matters/Y2026/261567.pdf'};
  add('fleet.competitor','Stryker · LIFEPAK-15 in use at memo date',scope+' · LIFEPAK-35 purchasing underway, deployment unknown',memo);
 }
 // The supplemental loader indexes only already linked historical observations.
 // No source candidates, staffing, present service roles or inventory transfer.
 for(const s of x?.stations??[]){
  if(!s.identityBasis||!Number.isSafeInteger(s.sourceId)||s.sourceId<=0||!good(s.name)||!good(s.address))continue;
  const name=stationIdentityLabel(s.identityBasis);
  if(name===s.identityBasis)continue;
  const scope='Historical listing only · '+s.name+' · '+key;
  const src={label:'HIFLD '+ref.state+'/'+s.sourceId,date:s.date?'Contact '+s.date:'Archived 2026-11-26',url:stationHistorySource+'/'+s.sourceId};
  add('operations.station',s.name+' · '+s.address,'Historical listing only · '+key,src);
  if(s.stationId&&/^[A-Za-z0-9-]+$/.test(s.stationId)){
   add('organization.site',s.address,scope,src);
   add('organization.relationship',name,scope,src);
  }
 }
 for(const s of x?.stationIdentities??[]){
  if(!keys.has(s.providerKey)||s.state!==ref.state||!s.sourceId.startsWith(ref.state+'/')||!good(s.name)||
     stationIdentityLabel(s.identityBasis)===s.identityBasis||s.sourceUrl!==stationHistorySource+'/'+s.sourceId.split('/')[1])continue;
  const src={label:'HIFLD '+s.sourceId,date:'Archive '+s.date,url:s.sourceUrl};
  add('operations.station',s.name,'Historical site identity only · '+s.providerKey,src);
  if(s.stationId&&/^[A-Za-z0-9-]+$/.test(s.stationId)&&good(s.street)){
   add('organization.site',[s.street,s.city,s.state,s.zip].filter(Boolean).join(', '),'Historical station '+s.stationId,src);
   add('organization.relationship',stationIdentityLabel(s.identityBasis),'Historical station '+s.stationId,src);
  }
 }
 if(!e||!keys.has(e.registryKey))return facts;
 for(const m of e.operations??[]){
  if(m.reportedComparison||!count(m.value))continue;
  // Only these two pinned department reports encode the fiscal year in
  // source.date instead of the metric. Never substitute a retrieval date.
  const fiscal=(e.registryKey==='FDID:FL:07252'&&m.source.label==='Orange County Fire Rescue department summary'&&m.source.date==='FY2023')||
   (e.registryKey==='FDID:FL:10151'&&m.source.label==='Coral Springs–Parkland Fire Department annual report'&&m.source.date==='FY2025');
  const period=m.reportingPeriod??(fiscal?m.source.date:'');
  if(!/^FY\s*20\d\d$/i.test(period))continue;
  const field=/^(annual )?EMS calls$/i.test(m.label)?'operations.calls':/^(annual )?EMS transports$/i.test(m.label)?'operations.transports':undefined;
  if(!field)continue;
  add(field,m.value.toLocaleString('en-US'),period,m.source);
  add('operations.year',period,'Department fiscal year',m.source);
 }
 for(const a of e.funding??[]){
  if(a.supersededBy?.length||!['Awarded','Approved'].includes(a.status)||a.amount==null||!Number.isFinite(a.amount)||a.amount<0||
      a.fiscalYear==null||!Number.isInteger(a.fiscalYear)||a.fiscalYear<1900||a.fiscalYear>2100)continue;
  const scope=(a.status==='Awarded'?'Award':'Authorization')+' · '+(a.awardCode||a.title)+' · '+a.amount.toLocaleString('en-US',{style:'currency',currency:'USD'});
  add('finance.fiscalYear','FY '+a.fiscalYear,scope,a.source);
  const d=a.federalGrantDetail;
  if(a.status==='Awarded'&&d&&d.state===ref.state&&d.awardNumber===a.awardCode&&d.femaSourceUrl===a.source.url&&
     d.recipient===a.recipient&&d.recipientUei&&/^[A-Z0-9]{12}$/.test(d.recipientUei)){
   add('organization.legalId','UEI '+d.recipientUei,'Award recipient only · '+d.recipient+' · '+a.awardCode,
    {label:'USAspending',date:d.observedOn,url:d.sourceUrl});
  }
 }
 for(const m of e.medicalOversight??[]){
  if(!/medical director/i.test(m.role)||!good(m.person.name))continue;
  const mo=/^Missouri (Ground Ambulance|EMRA|Air Ambulance) credential ([A-Za-z0-9-]+)\b/i.exec(m.scope);
  if(ref.state==='MO'&&mo){
   const scope=mo[1].toLowerCase().split(' ')[0];
   const matches=x?.credentials.filter(r=>r.reportedState==='MO'&&r.credential===mo[2]&&r.scope===scope&&physical(r.street))??[];
   if(matches.length===1){
    const r=matches[0];
    add('medical.base',[r.organization,r.street,r.city,r.zip].join(', '),'Roster address · '+r.classification+' '+r.credential+' · '+m.person.name,
     {label:'Missouri EMS credential roster',date:r.observedOn,url:r.sourceUrl});
   }
  }
  const fl=/^Provider license (\d+)$/.exec(m.scope);
  if(ref.state==='FL'&&fl){
   const license='STATE-EMS:FL:license:'+fl[1];
   const r=records.find(r=>r.stateCode==='FL'&&r.registryKey===license);
   if(keys.has(license)&&r?.recordedAddress&&physical(r.recordedAddress)&&r.source.date&&!r.withholdGeography&&m.id.startsWith('FL-MQA:EMS:'+fl[1]+':')){
    add('medical.base',r.recordedAddress,'License roster address · '+fl[1]+' · '+m.person.name,
     {label:r.source.name,date:r.source.date,url:r.source.url});
   }
  }
 }
 for(const l of providerAuthorityLinks(e)){
  if(l.state!==ref.state||!keys.has(l.providerKey)||l.scope!=='historical-project')continue;
  // File 25-683 expressly names the authorized signer and maximum for
  // this one agreement. An ordinary approved package is insufficient.
  if(l.role==='authorized-executing-role'&&key==='FDID:CA:07090'&&l.providerKey===key&&
     l.projectId==='contra-costa-board-25-683'&&l.source.date==='2025-02-25'){
   const rows=e.procurement?.filter(p=>p.transactionId===l.projectId&&p.evidenceId===l.recordId)??[];
   const p=rows[0];
   if(rows.length===1&&p.status==='Approved'&&p.amountBasis==='Authorization'&&p.amount===100900&&
      p.eventDate===l.source.date&&p.source.url===l.source.url&&p.supplier==='Stryker Sales, LLC'&&
      p.details?.includes('authorized the fire chief to execute a maintenance agreement of up to $100,900')){
    const limit='File 25-683 · fire chief authorized to sign one LIFEPAK maintenance agreement. No standing limit, execution or payment established.';
    add('purchasing.role',l.name+' · authorized signer',limit,l.source);
    add('purchasing.scope','Stryker Sales, LLC · monitor service only',limit,l.source);
    add('purchasing.limitAmount','Up to $100,900',limit,l.source);
    add('purchasing.currency','USD',limit,l.source);
   }
  }
  const scope='Historical project '+l.recordId+' · no standing delegation established';
  if(l.role==='approving-body'||l.role==='contracting-office'){
   add('purchasing.leader',l.name,scope,l.source);
   add('purchasing.role',l.role==='approving-body'?'Approving body':'Contracting office',scope,l.source);
  }else if(l.role==='project-contact')add('purchasing.contact',l.name,scope,l.source);
 }
 for(const a of e.equipment??[]){
  const context=a.assetContext;
  const scope=[a.manufacturer,a.model||a.category,a.approvedOn].filter(Boolean).join(' · ');
  if(a.status==='Service agreement'&&a.approvedOn&&exactDate(a.approvedOn)){
   for(const [field,end] of [['fleet.serviceEnd',a.serviceEnds],['fleet.warranty',a.warrantyEnds]] as const){
    if(end&&exactDate(end)&&end>=a.approvedOn)add(field,end,'Historical agreement · '+scope,a.source);
   }
  }
  if(a.status==='Documented historically'&&context?.quantityBasis==='dated-inventory'){
   for(const r of context.allocations??[]){
    if(r.kind==='apparatus')add('fleet.apparatusId',r.label,'Historical allocation · '+scope,a.source);
    if(r.kind==='station')add('fleet.station',r.stationNumber||r.label,'Historical allocation · '+scope,a.source);
   }
  }
 }
 // Explicitly reviewed transfer. An operational succession does not move
 // predecessor payments, assets, or the former NPI to the successor account.
 if(ref.state==='AL'&&key==='NPI:1255193140'){
  const note=e.accountContext?.find(a=>a.source.url.endsWith('27-062_27-062-CPA-HCA%20of%20the%20City%20of%20Huntsville-26.pdf#page=24')&&a.detail.includes('January 1, 2024')&&a.detail.includes('1255193140'));
  const org=e.identitySources?.find(s=>s.label==='USAspending federal legal recipient UEI USFASNDLKR95');
  if(note){
   add('organization.effective','2024-01-01','Assumption of former HEMSI operations',note.source);
   add('organization.relationship','EMS subsidiary of the Health Care Authority of the City of Huntsville','FY2026 audited Note 1',note.source);
  }
  if(org)add('organization.legalId','UEI USFASNDLKR95','Federal recipient · '+key,org);
 }
 return facts;
}
