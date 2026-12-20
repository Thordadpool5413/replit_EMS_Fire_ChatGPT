import {attachCommercialContext} from '../src/services/providerSourceContext';
import assert from 'node:assert/strict';
import {SourceDeliveryCatalog} from './providerSourceDelivery';
import {loadSupplementalPublicEvidence} from '../src/services/supplementalPublicEvidence';
import {projectSupplementalFields,fieldCountTotal} from '../src/services/publicFieldLineage';
import type {ProviderProfileRef} from '../src/navigation/providerProfileUrl';

type Entry={ref:ProviderProfileRef;counties:string[]};
type Totals={profiles:number;rows:Record<string,number>;mapped:number;unmapped:number;reviewPaths:Record<string,number>};
const empty=():Totals=>({profiles:0,rows:{},mapped:0,unmapped:0,reviewPaths:{}});
type Projected={rows:Record<string,number>;mapped:number;unmapped:number;reviewPaths:Record<string,number>};
function add(t:Totals,p:Projected){
 t.profiles++;t.mapped+=p.mapped;t.unmapped+=p.unmapped;
 for(const [id,n] of Object.entries(p.rows))t.rows[id]=(t.rows[id]??0)+n;
 for(const [id,n] of Object.entries(p.reviewPaths))t.reviewPaths[id]=(t.reviewPaths[id]??0)+n;
}
const groups=[['official-enrollments','enrollments','enrollmentId'],['official-credentials','credentials','credential'],['wa-rate-owner','rates','sourceRow'],['wa-contractor','contractors','row.sourceRow'],['historical-station-details','stations','sourceId'],['historical-station-identity-only','stationIdentities','sourceId'],['secondary-practice-details','practices','sourceKey']] as const;
export async function verifySupplementalIntegration(entries:Entry[],write:(name:string,payload:string)=>Promise<void>){
 const mappedPaths:Record<string,number>={};
 const national=empty(),states:Record<string,Totals>={};
 const delivery=new SourceDeliveryCatalog('supplemental');
 const routes=new Set<string>();
 for(const state of [...new Set(entries.map(e=>e.ref.state))].sort()){
  delivery.start(state);
  const stateTotal=states[state]=empty(),counties:Record<string,Totals>={},providers:Record<string,Projected>={};
  for(const {ref,counties:places} of entries.filter(e=>e.ref.state===state)){
   const route=ref.source+'/'+ref.id;
   assert.ok(!routes.has(state+'/'+route));routes.add(state+'/'+route);
   const evidence=await loadSupplementalPublicEvidence(ref);
   const projected=projectSupplementalFields(evidence);
   delivery.add(ref,places,projected,[],c=>delivery.verifyCommercial(attachCommercialContext(c,undefined)));
   const rowCounts:Record<string,number>={};
   for(const [id,key,field] of groups){
    const records=evidence[key],display=projected.groups.find(g=>g.id===id)?.rows??[];
    assert.equal(display.length,records.length,route+' '+id+' rows');
    for(const [i,row] of records.entries()){
     const expected=field.split('.').reduce<unknown>((v,k)=>(v as Record<string,unknown>)?.[k],row);
     assert.equal(display[i]?.find(v=>v.field===field)?.value,expected,route+' '+id+' source identity');
    }
    if(records.length)rowCounts[id]=records.length;
   }
   for(const [path,n] of Object.entries(projected.counts.mapped))mappedPaths[path]=(mappedPaths[path]??0)+n;
   const counts:Projected={rows:rowCounts,mapped:fieldCountTotal(projected.counts.mapped),unmapped:fieldCountTotal(projected.counts.unmapped),reviewPaths:projected.counts.unmapped};
   providers[route]=counts;add(national,counts);add(stateTotal,counts);
   for(const county of new Set(places))add(counties[county]??=empty(),counts);
  }
  await delivery.finish(write);
  await write('integration-verification-'+state+'.json',JSON.stringify({schemaVersion:1,state,summary:stateTotal,counties,providers}));
 }
 assert.equal(national.profiles,entries.length);
 await delivery.publish(write);
 await write('integration-verification-national.json',JSON.stringify({schemaVersion:1,scope:'Retained supplemental public sources; canonical loader and field projection verified at build. Deployed browser, private database, live APIs and unadapted source families not verified.',national,states,mappedPaths}));
 console.log('Supplemental integration verification '+JSON.stringify(national));
}
