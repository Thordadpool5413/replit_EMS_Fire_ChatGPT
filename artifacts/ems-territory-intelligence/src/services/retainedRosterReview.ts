import {validateNpiCheckDigit} from './npiVerificationService';
import rosters from '../data/stateNativeEmsRosters.json';
import kentucky from '../data/kentuckyEmsLicenses.json';

type Dataset={columns:string[];rows:unknown[][];source:{authority:string;observedOn:string;directoryUrl:string}};
const datasets:Record<string,Dataset>={
 ...rosters.states,
 KY:{...kentucky,source:{...kentucky.source,directoryUrl:kentucky.source.workbookUrl}},
};
const countyKey=(value:string)=>value.trim().replace(/ County$/i,'').toLowerCase();
const countyPrefix:Record<string,string>={KY:'21',ME:'23',MT:'30',VT:'50',IN:'18'};

export function rosterReview(state:string,county?:string,names?:Record<string,string>){
 const data=Object.hasOwn(datasets,state)?datasets[state]:undefined;
 if(!data)return;
 const column=data.columns.indexOf('county');
 if(county&&(column<0||!county.startsWith(countyPrefix[state])||!names?.[county]))return;
 const name=county&&names?countyKey(names[county]):'';
 if(county&&(!name||Object.entries(names!).filter(([id,label])=>id.startsWith(countyPrefix[state])&&countyKey(label)===name).length!==1))return;
 const stateColumn=data.columns.indexOf('state');
 const rows=data.rows.filter(r=>!county||((stateColumn<0||r[stateColumn]===state)&&countyKey(String(r[column]))===name));
 return {source:data.source,columns:data.columns,rows,isSchedule:state==='OR'||state==='WA'};
}

export function isRateState(state:string){return state==='WA'||state==='OR'}

export function providerRateSchedule(ref:{state:string;source:string;id:string}){
 if(ref.source!=='registry'||!isRateState(ref.state)||!/^nppes:[12]\d{9}$/.test(ref.id))return;
 const npi=ref.id.slice(6);
 if(!validateNpiCheckDigit(npi).isValid)return;
 const {source,rows,columns}=datasets[ref.state];
 const matches=rows.filter(row=>row[0]===npi);
 if(matches.length!==1)return;
 const row=matches[0];
 const codes=row[columns.indexOf('reportedCodes')];
 if(!Array.isArray(codes)||!codes.length||!codes.every(c=>typeof c==='string'))return;
 return {source,npi,codes:codes as string[],name:String(row[columns.indexOf('name')]),effective:String(row[columns.indexOf('effectiveDate')]||'Not supplied')};
}

import type {DirectoryProvider} from './providerCatalog';

/** Invert actual delivered observations. A repeated credential on two routes
 * stays visible at source scope without picking a department. */
export function rosterDepartments(state:string,providers:readonly DirectoryProvider[]){
 const dataset=Object.hasOwn(datasets,state)?datasets[state]:undefined;
 const matches=new Map<string,DirectoryProvider|null>();
 if(!dataset||state==='WA'||state==='OR')return matches;
 const {authority,directoryUrl}=dataset.source;
 for(const provider of providers){
  if(provider.ref.state!==state)continue;
  for(const o of provider.serviceClassification?.observations??[]){
   if(!o.credentialId||o.source!==authority||o.url!==directoryUrl||!o.basis.startsWith(state.toLowerCase()+'-'))continue;
   const existing=matches.get(o.credentialId);
   if(existing===undefined)matches.set(o.credentialId,provider);
   else if(existing&&(existing.ref.id!==provider.ref.id||existing.ref.source!==provider.ref.source))matches.set(o.credentialId,null);
  }
 }
 return matches;
}


// Use the schedule's billing identifier only. This neither binds a service
// territory nor changes any operational designation.
export function scheduleAccounts(state:string,providers:readonly DirectoryProvider[]){
 const accounts=new Map<string,DirectoryProvider|null>();
 if(!isRateState(state))return accounts;
 for(const provider of providers){
  if(provider.ref.state!==state)continue;
  const schedule=providerRateSchedule(provider.ref);
  if(!schedule)continue;
  accounts.set(schedule.npi,accounts.has(schedule.npi)?null:provider);
 }
 return accounts;
}

// CT and ND have no county column. Only an unambiguous linked directory
// profile can place a row in a county. Never infer service area from a city.
export function byProfileCounty(state:string){
 return isRateState(state)||state==='CT'||state==='ND';
}
export function rosterCountyMatch(state:string,county:string,provider:DirectoryProvider|null|undefined){
 const prefix:Record<string,string>={CT:'09',ND:'38',WA:'53',OR:'41'};
 return byProfileCounty(state)&&/^\d{5}$/.test(county)&&county.startsWith(prefix[state])&&
  !!provider&&!provider.countyConflict&&provider.ref.state===state&&provider.county===county;
}
