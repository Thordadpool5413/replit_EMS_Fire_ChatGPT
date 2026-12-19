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
 const rows=data.rows.filter(r=>!county||countyKey(String(r[column]))===name);
 return {source:data.source,columns:data.columns,rows,isSchedule:state==='OR'||state==='WA'};
}

export function providerRateSchedule(ref:{state:string;source:string;id:string}){
 if(ref.source!=='registry'||!['WA','OR'].includes(ref.state)||!/^nppes:[12]\d{9}$/.test(ref.id))return;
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
