import type {DirectoryProvider} from './providerCatalog';
import type {SnapshotLocation} from './nationalLocationSnapshot';
import {isPhysicalStreet} from './providerLocationContract';
import {streetTarget} from './addressRecovery';
import {stateFips} from './retainedGeographicScope';

export const coverageBuckets={
 street:'Street addresses awaiting coordinates',
 conflict:'County conflicts',
 replacement:'Physical address required',
 missing:'Source address missing',
 historical:'Historical records',
 usable:'Usable source coordinates',
};
export type Bucket=keyof typeof coverageBuckets;
export function coverageBucket(row:SnapshotLocation):Bucket{
 // A supplemental address does not change the original location edition.
 if(row.officialAddressEvidence||row.status==='source-missing')return 'missing';
 if(row.status==='mapped'){
  if(!row.match||!row.countyFips)throw Error('Missing mapped location');
  return row.sourceCounty&&row.sourceCounty!==row.countyFips?'conflict':'usable';
 }
 if(row.status==='historical')return 'historical';
 return ['pending','no-match','unavailable'].includes(row.status)&&row.address?.zip&&isPhysicalStreet(row.address.street)?'street':'replacement';
}
export function emptyCoverageRow(){
 return {usable:0,street:0,targets:0,conflict:0,replacement:0,missing:0,historical:0,profiles:0,points:0,withoutAddress:0};
}
export type CoverageRow=ReturnType<typeof emptyCoverageRow>;
export function measureCoverage(state:string,locations:Iterable<SnapshotLocation>,providers:DirectoryProvider[],county?:string){
 const counts=emptyCoverageRow(),targets=new Set<string>(),seen=new Set<string>();
 for(const row of locations){
  if(row.state!==state||seen.has(row.key))throw Error('Inconsistent source location');
  seen.add(row.key);
  if(county&&(row.sourceCounty||row.countyFips)!==county)continue;
  const bucket=coverageBucket(row);
  counts[bucket]++;
  if(bucket==='street')targets.add(streetTarget(row.address!));
 }
 counts.targets=targets.size;
 for(const p of providers){
  if(p.ref.state!==state)throw Error('Inconsistent profile state');
  // Count primary county profiles only. Additional service areas do not establish a pin.
  if(county&&p.county!==county)continue;
  counts.profiles++;
  if(p.point)counts.points++;
  else if(!p.address?.trim())counts.withoutAddress++;
 }
 return counts;
}
export function target(total:number,usable:number){
 if(!Number.isSafeInteger(total)||!Number.isSafeInteger(usable)||usable<0||total<usable)throw Error('Invalid map totals');
 const needed=Math.ceil(total*95/100);
 return {total,usable,needed,gap:Math.max(0,needed-usable),percent:total?100*usable/total:null};
}
export function plan(row:CoverageRow,yieldPercent=100){
 if(!Number.isInteger(yieldPercent)||yieldPercent<0||yieldPercent>100)throw Error('Invalid recovery rate');
 const source=target(row.usable+row.street+row.conflict+row.missing+row.replacement+row.historical,row.usable);
 const directory=target(row.profiles,row.points);
 const recovered=Math.floor(row.street*yieldPercent/100);
 return {source,directory,recovered,projection:target(source.total,row.usable+recovered)};
}
export function nationalCoverage(states:Record<string,CoverageRow>){
 const sum=emptyCoverageRow();
 if(Object.keys(states).length!==Object.keys(stateFips).length)throw Error('Incomplete location report');
 for(const state of Object.keys(stateFips)){
  const row=states[state];
  for(const k of Object.keys(sum) as (keyof CoverageRow)[]){
   if(!Number.isSafeInteger(row?.[k])||row[k]<0)throw Error('Invalid location count');
   sum[k]+=row[k];
  }
  if(row.targets>row.street||row.points+row.withoutAddress>row.profiles)throw Error('Inconsistent location counts');
  plan(row);
 }
 return sum;
}
