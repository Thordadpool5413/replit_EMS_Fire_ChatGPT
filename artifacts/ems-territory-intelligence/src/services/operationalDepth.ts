import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import type {DepartmentMetric} from '../data/providerProfileEvidence';
import {departmentAliases,profileSourceKey} from './departmentIdentity';
import type {NerisNativeDepartmentObservation} from './nerisDepartmentFacts';
import {departmentCountFields,NERIS_DEPARTMENT_LAYER} from './nerisDepartmentFactsContract';
import type {DepthFact} from './retainedDepth';

const personnel = ['ems_only_career_ft','ems_only_career_pt','ems_only_volunteer',
 'firefighters_career_ft','firefighters_career_pt','firefighters_volunteer'] as const;
const count=(n:number)=>Number.isSafeInteger(n)&&n>=0;
const nfirs='https://www.arcgis.com/home/item.html?id=ae24acbfd250480b9ae36377218229d8';

// Inputs come from the edition-checked directory loader and native NFIRS pair,
// never from an alias suggestion, service classifier or modeled metric.
export function operationalDepth(ref:ProviderProfileRef, native:NerisNativeDepartmentObservation[]=[],activity:DepartmentMetric[]=[],medicalConflict=false){
 const state=ref.state,key=profileSourceKey(ref);
 const confirmed=new Set([key,...departmentAliases(state,key)]);
 const result:DepthFact[]=[];
 for(const row of native){
  const {nativeKey,source,counts}=row,id=nativeKey.slice(6);
  if(!confirmed.has(nativeKey)||row.jurisdiction!==state||!/^NERIS:FD\d{8}$/.test(nativeKey)||
    native.filter(n=>n.nativeKey===nativeKey).length!==1||row.sourceLayer!==NERIS_DEPARTMENT_LAYER||
    !source.url.startsWith(NERIS_DEPARTMENT_LAYER+'/query?')||
    new URL(source.url).searchParams.get('where')!=="neris_id = '"+id+"'"||
    source.label!=='NERIS department directory · '+id)continue;
  const date=new Date(row.exportDateReported?(row.exportDate??NaN):row.retrievedAt);
  if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==source.date)continue;
  // A named fire or rescue capability is independent of an EMS designation.
  // Only exact or confirmed department keys qualify. Keep the EMS classifier unchanged.
  const fire=row.capabilities?.fire_services?.split(',').map(v=>v.trim()).filter(v=>
   ['STRUCTURAL FIREFIGHTING','WILDLAND FIREFIGHTING','HIGHRISE FIREFIGHTING','VEHICLE RESCUE','TRENCH RESCUE',
    'WATERCRAFT RESCUE','ROPE RESCUE','COLLAPSE RESCUE','ICE RESCUE','MACHINERY RESCUE'].includes(v));
  if(!medicalConflict&&fire?.length)result.push({
   key:'operations.service',value:[...new Set(fire)].join(', '),
   scope:nativeKey+' · Reported fire and rescue capabilities only. Verify EMS authorization separately.',source});
  const fields=personnel.filter(f=>counts[f]!=null);
  // A row of directory defaults cannot establish staffing. Keep explicitly
  // reported zeros alongside positive categories, never fill omitted counts.
  if(!fields.some(f=>counts[f]!>0)||!fields.every(f=>count(counts[f]!)))continue;
  result.push({key:'operations.staffing',value:fields.map(f=>departmentCountFields[f]+' '+counts[f]!.toLocaleString('en-US')).join(' · '),
   scope:(row.exportDateReported?'Exported':'Retrieved')+' '+source.date+' · Department headcounts only. Verify on-duty crew size separately.',source});
 }
 if(ref.source!=='registry'||!key.startsWith('FDID:'+state+':')||activity.length!==2)return result;
 const primary=activity.find(m=>m.label==='NFIRS primary incident reports');
 const rescue=activity.find(m=>m.label==='NFIRS rescue and EMS incident reports');
 if(!primary||!rescue||!primary.value||rescue.value>primary.value)return result;
 for(const m of [primary,rescue]){
  const n=m.nativeOperationalSource;
  if(!count(m.value)||m.reportedComparison||m.format||m.reportingPeriod!=='2024'||m.source.date!=='2024'||
     m.source.url!==nfirs||m.source.label!=='USFA NFIRS Public Data Release Lite · '+key.replace(/^FDID:/,'FDID ')||
     n?.kind!=='nfirs-2024'||n.reportingYear!==2024||n.nativeKey!==key||n.jurisdiction!==state||
     n.shard!=='data/providers/nfirs-'+state+'.json'||(m===primary?n.primaryReports:n.rescueEmsReports)!==m.value)return result;
 }
 result.push({key:'operations.year',value:'2024',scope:primary.value.toLocaleString('en-US')+' NFIRS primary reports, including '+
   rescue.value.toLocaleString('en-US')+' rescue and EMS reports. Participation varies. Annual EMS calls and transports require separate evidence.',source:primary.source});
 return result;
}
