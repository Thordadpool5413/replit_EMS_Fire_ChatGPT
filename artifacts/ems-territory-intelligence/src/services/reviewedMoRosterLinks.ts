import edition from '../data/providerReviewedMoRosterLinks.json';
import type {ProviderEvidence} from '../data/providerProfileEvidence';
import {validateNpiCheckDigit} from './npiVerificationService';

export type ReviewedMoRosterLink=(typeof edition.records)[number];
export function normalizeRosterTokens(s:string,kind:'org'|'city'|'street'):string[]{
 const words:Record<string,string>=kind==='org'?{DIST:'DISTRICT'}:kind==='city'?{ST:'SAINT'}:{NORTH:'N',SOUTH:'S',EAST:'E',WEST:'W',STREET:'ST',AVENUE:'AVE',ROAD:'RD',DRIVE:'DR',BOULEVARD:'BLVD',PLACE:'PL',FIFTH:'5TH',SAINT:'ST'};
 return (s.toUpperCase().replace(/['’]/g,'').match(/[A-Z0-9]+/g)??[]).map(x=>words[x]??x);
}
export function sameReviewedRosterStreet(a:string,b:string){
 const x=normalizeRosterTokens(a,'street'),y=normalizeRosterTokens(b,'street');
 const same=(p:string[],q:string[])=>p.join(' ')===q.join(' ');
 const suffix=new Set(['ST','AVE','RD','DR','BLVD','PL']);
 if(x.length<2||y.length<2||!/^\d+$/.test(x[0])||!/^\d+$/.test(y[0]))return false;
 return same(x,y)||(suffix.has(x[x.length-1])&&!suffix.has(y[y.length-1])&&same(x.slice(0,-1),y))||
  (suffix.has(y[y.length-1])&&!suffix.has(x[x.length-1])&&same(x,y.slice(0,-1)));
}
export function validReviewedMoRosterLink(row:ReviewedMoRosterLink){
 const n=row.nppes,l=row.sourceLocation;
 const same=(a:string,b:string,kind:'org'|'city')=>normalizeRosterTokens(a,kind).join(' ')===normalizeRosterTokens(b,kind).join(' ');
 return row.rosterScope==='ground'&&row.role==='Medical Director'&&Boolean(row.person&&row.credential)&&
  row.registryKey==='NPI:'+n.npi&&validateNpiCheckDigit(n.npi).isValid&&n.enumerationType==='organization'&&n.status==='A'&&/^3416/.test(n.taxonomy)&&
  row.sourceUrl.startsWith('https://data.mo.gov/resource/')&&n.sourceUrl==='https://npiregistry.cms.hhs.gov/provider-view/'+n.npi&&
  l.state==='MO'&&n.practiceState==='MO'&&row.registryName===n.organizationName&&same(row.agency,n.organizationName,'org')&&
  same(l.city,n.practiceCity,'city')&&/^\d{5}$/.test(l.zip)&&l.zip===n.practiceZip.slice(0,5)&&sameReviewedRosterStreet(l.street,n.practiceStreet);
}
export const reviewedMoRosterLinks=edition.records;
export const reviewedMoRosterSourceKey=(row:{credential:string;rosterScope:string;person:string;sourceUrl:string})=>JSON.stringify([row.rosterScope,row.credential,row.person,row.sourceUrl]);
export const reviewedMoRosterRoleId=(row:ReviewedMoRosterLink)=>'reviewed-mo-roster:'+row.rosterScope+':'+row.credential+':'+row.nppes.npi;
const keys=new Set<string>();
const providers=new Set<string>();
export const reviewedMoRosterEvidence:ProviderEvidence[]=reviewedMoRosterLinks.map(row=>{
 const key=reviewedMoRosterSourceKey(row);
 if(!validReviewedMoRosterLink(row)||keys.has(key)||providers.has(row.registryKey))throw Error('Unverified or duplicate reviewed Missouri role: '+row.credential);
 keys.add(key);providers.add(row.registryKey);
 return {registryKey:row.registryKey,registryName:row.registryName,medicalOversight:[{
  id:reviewedMoRosterRoleId(row),person:{name:row.person,license:'Not independently verified'},
  role:'EMS medical director (state roster reported)',
  scope:'Missouri Ground Ambulance credential '+row.credential+'; reported organization '+row.agency+'. Organization NPI and practice address corroborated by NPPES; physician identity, state license status and appointment tenure remain unverified.',
  observedOn:row.sourceObservedOn,
  source:{label:'Missouri Bureau of EMS medical direction roster',date:'Accessed '+row.sourceObservedOn+'; appointment effective date not reported',url:row.sourceUrl},
  corroboration:[{label:'NPPES organization NPI '+row.nppes.npi+'; matching reported name, city, ZIP and street',date:'Accessed '+edition.observedOn+'; NPPES last updated '+row.nppes.lastUpdated,url:row.nppes.sourceUrl}],
 }]};
});
