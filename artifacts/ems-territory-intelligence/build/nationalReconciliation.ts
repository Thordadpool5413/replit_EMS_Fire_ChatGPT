import assert from 'node:assert/strict';
import mapping from '../../../DATA_DISPLAY_MAPPING.json';
import type {AfgSourceObservation} from '../src/services/openFemaAfgAwards';
import type {StationSourceObservation} from '../src/services/stationHistory';
type Destination={section:string;label:string;scope:string};
const destinations:Record<string,Destination>=mapping.relationshipDestinations.datasets;

export const statuses=['linked','geography_unresolved','identity_unresolved','ambiguous','identity_conflict','duplicate','excluded','review_required'] as const;
export type Status=typeof statuses[number];
export type Route={state:string;route:string};
export type LedgerRecord={id:string;status:Status;reason:string;sourceState?:string;routes?:Route[];candidates?:Route[];sourceCounty?:string;sourceCountyReported?:string;sourceCountyBasis?:string;fundingObservation?:AfgSourceObservation;stationObservation?:StationSourceObservation;observations?:number;label?:string;counties?:string[]};
type Counts=Record<Status,number>&{records:number;observations:number};
const empty=():Counts=>({records:0,observations:0,linked:0,geography_unresolved:0,identity_unresolved:0,ambiguous:0,identity_conflict:0,duplicate:0,excluded:0,review_required:0});
function bump(c:Counts,r:LedgerRecord){c.records++;c.observations+=r.observations??1;c[r.status]++;}
type Profile={counties:string[];sourceKeys:string[]};
type Dataset={label:string;grain:string;source:string;rows:LedgerRecord[];ids:Set<string>};
export class NationalReconciliation {
  private profiles=new Map<string,Profile>();
  private datasets=new Map<string,Dataset>();
  constructor(private states:string[],private countyState:Map<string,string>){}
  profile(state:string,route:string,profile:Profile){
    const key=state+'/'+route;
    assert.ok(this.states.includes(state)&&!this.profiles.has(key),'Duplicate or invalid canonical profile '+key);
    assert.ok(profile.counties.every(c=>this.countyState.get(c)===state),'Invalid canonical county '+key);
    this.profiles.set(key,profile);
  }
  register(id:string,label:string,grain:string,source:string){
    assert.match(id,/^[a-z0-9-]+$/);assert.ok(!this.datasets.has(id));
    this.datasets.set(id,{label,grain,source,rows:[],ids:new Set()});
  }
  add(dataset:string,row:LedgerRecord){
    const d=this.datasets.get(dataset);assert.ok(d,'Unknown reconciliation dataset '+dataset);
    assert.ok(row.id&&row.reason&&statuses.includes(row.status)&&!d.ids.has(row.id),'Invalid or duplicate source record '+dataset+'/'+row.id);
    assert.ok(Number.isSafeInteger(row.observations??1)&&(row.observations??1)>=0);
    assert.ok(!row.sourceCounty||this.countyState.has(row.sourceCounty),'Unknown source county');
    const linked=row.status==='linked'||row.status==='geography_unresolved';
    assert.equal(Boolean(row.routes?.length),linked,'Verified route/status mismatch '+dataset+'/'+row.id);
    d.ids.add(row.id);d.rows.push(row);
  }
  async publish(write:(name:string,payload:string)=>Promise<void>){
    const national:Record<string,Counts>={},byState:Record<string,Record<string,Counts>>={},byCounty:Record<string,Record<string,Counts>>={};
    const byProvider:Record<string,Record<string,Record<string,number>>>={};
    for(const state of this.states){byState[state]={};byProvider[state]={};}
    for(const [county,state] of this.countyState)if(this.states.includes(state))byCounty[county]={};
    for(const key of this.profiles.keys()){const i=key.indexOf('/');byProvider[key.slice(0,i)][key.slice(i+1)]={};}
    const meta:Record<string,{label:string;grain:string;source:string;destination?:Destination}>={};
    for(const [id,d] of this.datasets){
      meta[id]={label:d.label,grain:d.grain,source:d.source,destination:destinations[id]};
      const total=national[id]=empty();
      for(const row of d.rows){
        bump(total,row);
        const stateSet=new Set<string>(),countySet=new Set<string>();
        if(row.sourceState&&byState[row.sourceState])stateSet.add(row.sourceState);
        if(row.sourceCounty&&byCounty[row.sourceCounty]){
          countySet.add(row.sourceCounty);
          const countyState=this.countyState.get(row.sourceCounty)!;
          stateSet.add(countyState);
        }
        const seen=new Set<string>();
        for(const route of [...(row.routes??[]),...(row.candidates??[])]){
          const key=route.state+'/'+route.route;
          assert.ok(this.profiles.has(key),'Unknown canonical route '+id+'/'+row.id+'/'+key);
        }
        for(const route of row.routes??[]){
          const key=route.state+'/'+route.route;
          if(seen.has(key))continue;seen.add(key);
          stateSet.add(route.state);
          for(const county of this.profiles.get(key)!.counties)countySet.add(county);
          const p=byProvider[route.state][route.route];p[id]=(p[id]??0)+1;
        }
        row.counties=[...countySet].sort();
        for(const state of stateSet)bump(byState[state][id]??=empty(),row);
        for(const county of countySet)bump(byCounty[county][id]??=empty(),row);
      }
      assert.equal(total.records,statuses.reduce((n,s)=>n+total[s],0));
      await write('reconciliation-source-'+id+'.json',JSON.stringify({schemaVersion:1,dataset:id,records:d.rows}));
    }
    for(const state of this.states){
      const counties=Object.fromEntries(Object.entries(byCounty).filter(([c])=>this.countyState.get(c)===state));
      await write('reconciliation-'+state+'.json',JSON.stringify({schemaVersion:1,state,counts:byState[state],counties,providers:byProvider[state]}));
    }
    await write('reconciliation-national.json',JSON.stringify({schemaVersion:1,scope:'Retained public source adapters only; not live production or complete acquisition',datasets:meta,national,states:byState,profiles:this.profiles.size,countyCount:Object.keys(byCounty).length,limitations:['Source grains differ; never sum across datasets as unique providers or dollars.','Source-state, source-county jurisdiction and verified-route geography can overlap. Candidate routes do not contribute verified county or provider counts.','Records with no established source or route geography remain national only.','Private database and unadapted raw sources are not certified.']}));
  }
}
export function fundingStatus(status:string):Status{
  const map:Record<string,Status>={linked:'linked',ambiguous:'ambiguous',unmatched:'identity_unresolved',outside_eligible_scope:'excluded',duplicate_observation:'duplicate',review_required:'review_required'};
  assert.ok(map[status],'Unknown funding disposition '+status);return map[status];
}
export function holdStatus(status:string):Status{
  if(status.startsWith('mapped_')||status==='same_rate_setting_profile')return 'linked';
  if(/conflict/.test(status))return 'identity_conflict';
  if(/multiple|ambiguous/.test(status))return 'ambiguous';
  if(/no_same|no_exact|unmatched/.test(status))return 'identity_unresolved';
  return 'review_required';
}

// Map explicitly reported county labels only. Bare names must be unique among
// current county equivalents, including independent cities. Never infer from a provider.
export function reportedFundingCountyIndex(counties: readonly {GEOID:string;USPS:string;NAME:string}[]){
  const index=new Map<string,Set<string>>();
  const normalize=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');
  for(const {GEOID,USPS,NAME} of counties){
    const full=normalize(NAME);
    const bare=full.replace(/ (county|parish|city|borough|census area|municipality|planning region)$/,'');
    for(const name of new Set([full,bare])){
      const key=USPS+'|'+name, matches=index.get(key)??new Set<string>();
      matches.add(GEOID);index.set(key,matches);
    }
  }
  return (state:string,label:string)=>{
    const matches=index.get(state+'|'+normalize(label));
    return matches?.size===1?[...matches][0]:undefined;
  };
}
