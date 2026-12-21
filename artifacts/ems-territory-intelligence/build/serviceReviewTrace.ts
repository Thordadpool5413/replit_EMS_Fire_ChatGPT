import type {providerIntelligenceScopeFacts} from './intelligenceScopeFacts';
import type {ProviderProfileRef} from '../src/navigation/providerProfileUrl';
import {ambulanceCodes,checkTrace,type ServiceTrace} from '../src/services/serviceReviewEvidence';

import type {NerisNativeDepartmentObservation} from '../src/services/nerisDepartmentFacts';
type Facts=ReturnType<typeof providerIntelligenceScopeFacts>;
export function serviceTrace(ref:ProviderProfileRef,facts:Facts,presence:string[],incidents:Record<string,[number,number]>,native:readonly NerisNativeDepartmentObservation[]){
 const t:ServiceTrace={route:[ref.state,ref.source,ref.id].join('/'),registry:[],billing:[],roster:[],neris:[]};
 for(const record of native){
  if(record.jurisdiction!==ref.state||!facts.sources.some(x=>x.key===record.nativeKey))throw Error('NERIS service identity mismatch '+t.route);
  const id=record.nativeKey.slice(6);
  const fire=(record.capabilities.fire_services??'').split(',').map(x=>x.trim()).filter(x=>/^[A-Z ]+ FIREFIGHTING$/.test(x));
  const staff:ServiceTrace['neris'][number]['staff']={};
  const {ems_only_career_ft:ft,ems_only_career_pt:pt,ems_only_volunteer:volunteer}=record.counts;
  if(ft&&ft>0)staff.ft=ft;
  if(pt&&pt>0)staff.pt=pt;
  if(volunteer&&volunteer>0)staff.volunteer=volunteer;
  if(fire.length||Object.keys(staff).length)t.neris.push({id,date:record.source.date,fire,staff});
 }
 t.neris.sort((a,b)=>a.id.localeCompare(b.id));
 for(const x of facts.sources){
  if(x.source==='CMS NPPES'&&/^NPI:\d{10}$/.test(x.key)){
   const codes=[...new Set((x.taxonomies??'').split(/,\s*/).filter(code=>Object.hasOwn(ambulanceCodes,code)))].sort();
   if(codes.length)t.registry.push({npi:x.key.slice(4),edition:x.date??'Edition unknown',codes,...(x.deactivated?{deactivated:x.deactivated}:{}),...(x.reactivated?{reactivated:x.reactivated}:{})});
  }
  if(x.source==='Texas DSHS source roster'&&x.credentialType&&x.key.startsWith('TX-DSHS:')){
   t.roster.push({key:x.key,source:x.source,edition:x.date??'Edition unknown',description:x.credentialType+
    (x.dateConflict?' · Dates conflict':!x.issued||!x.expires?' · Incomplete dates':'')});
  }else if(x.source&&(x.key.startsWith('STATE-EMS:')||(ref.state==='NY'&&x.key.startsWith('NY-WREMSCO:')&&x.source==='Westchester Regional EMS Council'))){
   t.roster.push({key:x.key,source:x.source,edition:x.date??'Edition unknown',description:'Agency roster entry only'});
  }
 }
 for(const npi of facts.medicareTransportNpis){
  const lines=facts.transportBilling.filter(x=>x.npi===npi&&x.year===2024&&x.units>0)
   .map(({code,place,units})=>({code,place,units})).sort((a,b)=>a.code.localeCompare(b.code)||a.place.localeCompare(b.place));
  const codes=[...new Set(lines.map(x=>x.code))].sort();
  t.billing.push({npi,year:2024,codes,lines});
 }
 if(presence.includes('nfirs')){
  const fdid=ref.id.slice(8),pair=incidents?.[fdid];
  if(!pair||ref.source!=='registry'||ref.id!=='usfa:'+ref.state+':'+fdid)throw Error('Incident route mismatch '+t.route);
  if(pair[1]>0)t.rescue={fdid,year:2024,count:pair[1],total:pair[0]};
 }
 return checkTrace(t,ref);
}
