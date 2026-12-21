import assert from 'node:assert/strict';
import mapping from '../../../DATA_DISPLAY_MAPPING.json';
import {recoverEquipmentReferences} from '../src/services/equipmentSourceRecovery';
import {statuses,type Status,type Route,type LedgerRecord} from '../src/services/reconciliationRecord';
import {isResearchCandidate,type ResearchCandidateEdition} from '../src/services/providerResearchCandidates';
export {statuses};
export type {Status,Route,LedgerRecord};
type Destination={section:string;label:string;scope:string};
const destinations:Record<string,Destination>=mapping.relationshipDestinations.datasets;


type Counts=Record<Status,number>&{records:number;observations:number};
export type GeographyScopeKind='sourceOnly'|'routeOnly'|'both'|'neither';
type GeographyScopeCounts=Record<GeographyScopeKind,number>;
const emptyScope=():GeographyScopeCounts=>({sourceOnly:0,routeOnly:0,both:0,neither:0});
function scopeKind(source:boolean,route:boolean):GeographyScopeKind{return source?(route?'both':'sourceOnly'):(route?'routeOnly':'neither');}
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
    if(row.sourceCounties){assert.ok(!row.sourceCounty&&row.sourceState==='WA'&&['wa-rates','wa-contractors'].includes(dataset)&&row.waRateObservation,'Multiple source counties require the retained Washington service-county record');assert.ok(new Set(row.sourceCounties).size===row.sourceCounties.length&&row.sourceCounties.every(c=>this.countyState.get(c)===row.sourceState),'Invalid source county set');}
    const linked=row.status==='linked'||row.status==='geography_unresolved';
    if(row.stationReviewGap){
      const fdid=row.stationObservation?.reportedFdid.trim();
      assert.ok(dataset==='historical-stations'&&row.status==='identity_conflict'&&fdid&&row.candidates?.length===1&&
        row.candidates[0].state===row.sourceState&&row.candidates[0].route==='registry/usfa:'+row.sourceState+':'+fdid,
        'A station review question requires a held, single matching department ID');
    }
    if(row.stationIdentity)assert.ok(dataset==='historical-stations'&&row.stationObservation&&row.status==='linked'&&row.routes?.length===1&&row.stationIdentity.providerKey&&row.stationIdentity.basis,'Historical site identity requires an exact linked source row');
    assert.equal(Boolean(row.routes?.length),linked,'Verified route/status mismatch '+dataset+'/'+row.id);
    // Preserve the source family and its existing verified/held routes. These
    // are textual references, never newly created inventory or identity matches.
    const o=row.otherFundingObservation;
    if(row.equipmentNarratives){
      assert.ok(dataset==='funding-other'&&o?.kind==='federal-contract'&&row.equipmentNarratives.length,'Contract narrative requires exact retained contract source');
      assert.equal(new Set(row.equipmentNarratives.map(n=>n.key)).size,row.equipmentNarratives.length,'Duplicate native narrative field');
      for(const n of row.equipmentNarratives)assert.ok(n.recordId&&n.role==='contract-recipient'&&n.reference.mentions.length&&n.originalText,'Invalid native contract narrative');
    }
    const extracted=row.stateEmsObservation?recoverEquipmentReferences('stateEmsObservation.purpose',row.stateEmsObservation.purpose):
      row.paObservation?recoverEquipmentReferences('paObservation.projectTitle',row.paObservation.projectTitle):
      o?.kind==='federal-contract'?recoverEquipmentReferences('otherFundingObservation.record.description',o.record.description):
      o?.kind==='texas-fire-grant'?recoverEquipmentReferences('otherFundingObservation.record.purpose',o.record.purpose):undefined;
    if(extracted)row.equipmentReferences=extracted;
    d.ids.add(row.id);d.rows.push(row);
  }
  async publish(write:(name:string,payload:string)=>Promise<void>){
    // Candidate associations are a separate, nonadditive account research projection.
    const research:Record<string,ResearchCandidateEdition>=Object.fromEntries(this.states.map(state=>[state,{schemaVersion:1,state,records:[],byRoute:{}}]));
    const national:Record<string,Counts>={},byState:Record<string,Record<string,Counts>>={},byCounty:Record<string,Record<string,Counts>>={};
    const byProvider:Record<string,Record<string,Record<string,number>>>={};
    const scopeNational:Record<string,GeographyScopeCounts>={},scopeStates:Record<string,Record<string,GeographyScopeCounts>>={},scopeCounties:Record<string,Record<string,GeographyScopeCounts>>={};
    for(const state of this.states){byState[state]={};byProvider[state]={};scopeStates[state]={};}
    for(const [county,state] of this.countyState)if(this.states.includes(state)){byCounty[county]={};scopeCounties[county]={};}
    for(const key of this.profiles.keys()){const i=key.indexOf('/');byProvider[key.slice(0,i)][key.slice(i+1)]={};}
    const meta:Record<string,{label:string;grain:string;source:string;destination?:Destination}>={};
    for(const [id,d] of this.datasets){
      meta[id]={label:d.label,grain:d.grain,source:d.source,destination:destinations[id]};
      const total=national[id]=empty(),nationalScope=scopeNational[id]=emptyScope();
      // Keep original observations once per supported state, never candidate geography.
      const scoped:Record<string,LedgerRecord[]>=Object.fromEntries(this.states.map(state=>[state,[]]));
      for(const row of d.rows){
        bump(total,row);
        const stateSet=new Set<string>(),countySet=new Set<string>();
        if(row.sourceState&&byState[row.sourceState])stateSet.add(row.sourceState);
        if(row.sourceCounty&&byCounty[row.sourceCounty]){
          countySet.add(row.sourceCounty);
          const countyState=this.countyState.get(row.sourceCounty)!;
          stateSet.add(countyState);
        }
        for(const county of row.sourceCounties??[]){countySet.add(county);stateSet.add(this.countyState.get(county)!);}
        const sourceStates=new Set(stateSet),sourceCounties=new Set(countySet),routeStates=new Set<string>(),routeCounties=new Set<string>();
        const seen=new Set<string>();
        for(const route of [...(row.routes??[]),...(row.candidates??[])]){
          const key=route.state+'/'+route.route;
          assert.ok(this.profiles.has(key),'Unknown canonical route '+id+'/'+row.id+'/'+key);
        }
        for(const route of row.routes??[]){
          const key=route.state+'/'+route.route;
          if(seen.has(key))continue;seen.add(key);
          stateSet.add(route.state);routeStates.add(route.state);
          for(const county of this.profiles.get(key)!.counties){countySet.add(county);routeCounties.add(county);}
          const p=byProvider[route.state][route.route];p[id]=(p[id]??0)+1;
        }
        row.counties=[...countySet].sort();
        row.sourceScopeStates=[...sourceStates].sort();
        row.verifiedRouteCounties=[...routeCounties].sort();
        if(isResearchCandidate(row)){
          const candidateStates=new Map<string,Set<string>>();
          for(const candidate of row.candidates??[]){
            const routes=candidateStates.get(candidate.state)??new Set<string>();
            routes.add(candidate.route);candidateStates.set(candidate.state,routes);
          }
          for(const [state,routes] of candidateStates){
            const shard=research[state],index=shard.records.length;
            shard.records.push({dataset:id,label:d.label,section:destinations[id]?.section??'sources',row});
            for(const route of routes)(shard.byRoute[route]??=[]).push(index);
          }
        }
        nationalScope[scopeKind(sourceStates.size>0||sourceCounties.size>0,routeStates.size>0)]++;
        for(const state of stateSet){scoped[state].push(row);bump(byState[state][id]??=empty(),row);(scopeStates[state][id]??=emptyScope())[scopeKind(sourceStates.has(state),routeStates.has(state))]++;}
        for(const county of countySet){bump(byCounty[county][id]??=empty(),row);(scopeCounties[county][id]??=emptyScope())[scopeKind(sourceCounties.has(county),routeCounties.has(county))]++;}
      }
      assert.equal(total.records,statuses.reduce((n,s)=>n+total[s],0));
      await write('reconciliation-source-'+id+'.json',JSON.stringify({schemaVersion:1,dataset:id,records:d.rows}));
      for(const state of this.states){
        assert.equal(scoped[state].length,byState[state][id]?.records??0,'Scoped source rows differ from state index');
        await write('reconciliation-scope-'+state+'-'+id+'.json',JSON.stringify({schemaVersion:1,dataset:id,state,records:scoped[state]}));
      }
    }
    for(const state of this.states){
      await write('reconciliation-research-'+state+'.json',JSON.stringify(research[state]));
      const counties=Object.fromEntries(Object.entries(byCounty).filter(([c])=>this.countyState.get(c)===state));
      await write('reconciliation-'+state+'.json',JSON.stringify({schemaVersion:1,state,counts:byState[state],counties,providers:byProvider[state],geographyScope:{state:scopeStates[state],counties:Object.fromEntries(Object.keys(counties).map(c=>[c,scopeCounties[c]]))}}));
    }
    await write('reconciliation-national.json',JSON.stringify({schemaVersion:1,scope:'Retained public source adapters only; not live production or complete acquisition',datasets:meta,national,states:byState,geographyScope:{national:scopeNational,states:scopeStates},profiles:this.profiles.size,countyCount:Object.keys(byCounty).length,limitations:['Source grains differ; never sum across datasets as unique providers or dollars.','Source-state, source-county jurisdiction and verified-route geography can overlap. Candidate routes do not contribute verified county or provider counts.','Records with no established source or route geography remain national only.','Independent geography scope partitions each dataset at each destination into source-only, verified-route-only, both or neither; candidate routes never establish scope. Washington rate rows may carry explicitly reported service-county context, not independently verified operating territory. Counts are nonadditive across geographies.','Private database and unadapted raw sources are not certified.']}));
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
