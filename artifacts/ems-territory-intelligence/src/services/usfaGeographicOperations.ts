import {usfaOperationsLabels,usfaOperationsSourceUrl,type loadUsfaProfileOperations} from './usfaProfileOperations';

/** A provider-associated registry observation, not a station point or service area. */
export type UsfaGeographicRow={registryKey:string;retrievedAt:string;counts:(number|null)[]};
export type UsfaGeographicSummary={
 sourceUrl:typeof usfaOperationsSourceUrl;
 retrievedAt:string|null;
 profilesWithEvidence:number;
 metrics:{label:typeof usfaOperationsLabels[number];reportedProfiles:number;total:number|null}[];
};
const validCount=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const validDate=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const validKey=(key:unknown):key is string=>typeof key==='string'&&/^FDID:[A-Z]{2}:[A-Za-z0-9]{5}$/.test(key);
const empty=():UsfaGeographicSummary=>({sourceUrl:usfaOperationsSourceUrl,retrievedAt:null,profilesWithEvidence:0,metrics:usfaOperationsLabels.map(label=>({label,reportedProfiles:0,total:null}))});
function add(a:number,b:number){const n=a+b;if(!validCount(n))throw Error('USFA operations subtotal exceeds safe integer range');return n;}

/** The build already reads validated operations from the native edition. Preserve
 * the exact canonical FDID, source date, reported zero and absent measurements. */
export function packUsfaGeographicRow(ops:Awaited<ReturnType<typeof loadUsfaProfileOperations>>,state:string,route:string):UsfaGeographicRow|null{
 if(!ops)return null;
 if(!validKey(ops.registryKey)||ops.registryKey.slice(5,7)!==state||
    route!=='registry/usfa:'+ops.registryKey.slice(5)||ops.sourceUrl!==usfaOperationsSourceUrl||!validDate(ops.retrievedAt))throw Error('Incorrect USFA operational provider binding');
 const byLabel=new Map<string,number>();
 for(const metric of ops.metrics){
  if(!usfaOperationsLabels.some(v=>v===metric.label)||byLabel.has(metric.label)||!validCount(metric.value))throw Error('Invalid native USFA operation metric');
  byLabel.set(metric.label,metric.value);
 }
 return {registryKey:ops.registryKey,retrievedAt:ops.retrievedAt,counts:usfaOperationsLabels.map(label=>byLabel.get(label)??null)};
}

export function summarizeUsfaGeographicOperations(rows:Iterable<UsfaGeographicRow|null|undefined>,state?:string):UsfaGeographicSummary{
 const summary=empty(),seen=new Set<string>();
 for(const row of rows){
  if(!row)continue;
  if(!validKey(row.registryKey)||(state&&row.registryKey.slice(5,7)!==state)||seen.has(row.registryKey)||!validDate(row.retrievedAt)||!Array.isArray(row.counts)||row.counts.length!==usfaOperationsLabels.length||row.counts.some(v=>v!==null&&!validCount(v)))throw Error('Invalid or duplicate USFA geographic observation');
  seen.add(row.registryKey);
  if(summary.retrievedAt&&summary.retrievedAt!==row.retrievedAt)throw Error('Mixed USFA operational source editions');
  summary.retrievedAt=row.retrievedAt;
  if(row.counts.some(v=>v!==null))summary.profilesWithEvidence++;
  row.counts.forEach((count,i)=>{if(count!==null){const metric=summary.metrics[i];metric.reportedProfiles++;metric.total=add(metric.total??0,count);}});
 }
 return summary;
}
export function validateUsfaGeographicSummary(value:unknown,population:number):UsfaGeographicSummary{
 const s=value as UsfaGeographicSummary;
 if(!s||s.sourceUrl!==usfaOperationsSourceUrl||!validCount(population)||!validCount(s.profilesWithEvidence)||s.profilesWithEvidence>population||
    (s.retrievedAt!==null&&!validDate(s.retrievedAt))||(s.profilesWithEvidence>0&&!s.retrievedAt)||!Array.isArray(s.metrics)||s.metrics.length!==usfaOperationsLabels.length||
    s.metrics.some((m,i)=>!m||m.label!==usfaOperationsLabels[i]||!validCount(m.reportedProfiles)||m.reportedProfiles>s.profilesWithEvidence||
      (m.reportedProfiles===0?m.total!==null:!validCount(m.total)))||
    s.profilesWithEvidence> s.metrics.reduce((n,m)=>n+m.reportedProfiles,0))throw Error('Invalid USFA geographic summary');
 return s;
}
/** States partition canonical routes. Counties are not additive; never merge
 * county summaries into state or national totals. */
export function mergeUsfaStateSummaries(summaries:Iterable<UsfaGeographicSummary>){
 const result=empty();
 for(const s of summaries){
  validateUsfaGeographicSummary(s,Number.MAX_SAFE_INTEGER);
  if(s.retrievedAt){
   if(result.retrievedAt&&result.retrievedAt!==s.retrievedAt)throw Error('Mixed USFA operational source editions');
   result.retrievedAt=s.retrievedAt;
  }
  result.profilesWithEvidence=add(result.profilesWithEvidence,s.profilesWithEvidence);
  s.metrics.forEach((m,i)=>{const target=result.metrics[i];target.reportedProfiles=add(target.reportedProfiles,m.reportedProfiles);if(m.total!==null)target.total=add(target.total??0,m.total);});
 }
 return result;
}
