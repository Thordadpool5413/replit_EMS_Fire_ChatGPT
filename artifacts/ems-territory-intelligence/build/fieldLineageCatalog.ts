import assert from 'node:assert/strict';
import {SourceDeliveryCatalog} from './providerSourceDelivery';
import {parseProviderProfileRef} from '../src/navigation/providerProfileUrl';
import {assertBriefBinding,attachCommercialContext} from '../src/services/providerSourceContext';
import {accountProductFamilies,productAccountPlans,type ProductAccountPlan} from '../src/services/productAccountQualification';
import {publicFieldGroups,projectPublicFields,type PublicBrief,type FieldCounts} from '../src/services/publicFieldLineage';
import {reviewedGeographySourceIds} from '../src/services/reviewedProviderGeography';
import type {FieldValue} from '../src/services/publicFieldLineage';
type Summary={profiles:number;mapped:Record<string,number>;unmapped:Record<string,number>};
const empty=():Summary=>({profiles:0,mapped:{},unmapped:{}});
function accumulate(target:Summary,counts:FieldCounts){
 target.profiles++;
 for(const kind of ['mapped','unmapped'] as const)for(const [key,n] of Object.entries(counts[kind]))target[kind][key]=(target[kind][key]??0)+n;
}
type ProductCounts={profiles:number;familyEvaluations:number;withResearch:number;withQualification:number;withClinical:number;withWorkflow:number;withOperational:number;byFamily:Record<string,Record<string,number>>};
const emptyProducts=():ProductCounts=>({profiles:0,familyEvaluations:0,withResearch:0,withQualification:0,withClinical:0,withWorkflow:0,withOperational:0,byFamily:Object.fromEntries(accountProductFamilies.map(f=>[f,{evaluated:0,research:0,qualifiedRecords:0,structured:0,documents:0,clinical:0,workflow:0,operational:0}]))});
function accumulateProducts(count:ProductCounts,plans:readonly ProductAccountPlan[]){
 assert.deepEqual(plans.map(p=>p.family),[...accountProductFamilies]);
 count.profiles++;count.familyEvaluations+=plans.length;
 count.withResearch+=Number(plans.some(p=>p.hasResearch));count.withQualification+=Number(plans.some(p=>p.projects.length>0));
 count.withClinical+=Number(plans.some(p=>p.evidence.clinical.length>0));count.withWorkflow+=Number(plans.some(p=>p.evidence.protocolContext.length>0));count.withOperational+=Number(plans.some(p=>p.evidence.operational.length>0));
 for(const plan of plans){
  const family=count.byFamily[plan.family];family.evaluated++;family.research+=Number(plan.hasResearch);family.qualifiedRecords+=Number(plan.projects.length>0);family.structured+=Number(plan.evidence.equipment.length>0);family.documents+=Number(plan.evidence.documents.length>0);family.clinical+=Number(plan.evidence.clinical.length>0);family.workflow+=Number(plan.evidence.protocolContext.length>0);family.operational+=Number(plan.evidence.operational.length>0);
 }
}
export class FieldLineageCatalog{
 private delivery=new SourceDeliveryCatalog('public');
 private national=empty();
 private states:Record<string,Summary>={};
 private counties:Record<string,Summary>={};
 private profiles:Record<string,FieldCounts>={};
 private state='';
 private productNational=emptyProducts();private productStates:Record<string,ProductCounts>={};
 private geographyRows:{route:string;fields:FieldValue[]}[]=[];
 start(state:string){assert.ok(!this.states[state]);this.state=state;this.delivery.start(state);this.states[state]=empty();this.productStates[state]=emptyProducts();this.counties={};this.profiles={};}
 add(route:string,counties:string[],brief:PublicBrief){
  assert.ok(this.state&&!Object.hasOwn(this.profiles,route));
  const projection=projectPublicFields(brief),counts=projection.counts;
  // Every native incident observation must survive as an exact typed projection,
  // not merely a formatted reporting period or count. Optional absent dates stay absent.
  const nativeGroups=[['nfirs-native-metrics',brief.publicActivity],['neris-native-metrics',brief.nerisActivity],['operations',brief.evidence?.operations]] as const;
  for(const [groupId,metrics] of nativeGroups){
   const projected=projection.groups.find(g=>g.id===groupId)?.rows??[];
   for(const metric of metrics??[]){
    const native=metric.nativeOperationalSource;if(!native)continue;
    const row=projected.find(fields=>fields.some(f=>f.field==='nativeOperationalSource.nativeKey'&&f.value===native.nativeKey)&&fields.some(f=>f.field==='label'&&f.value===metric.label)&&fields.some(f=>f.field==='value'&&f.value===metric.value));
    assert.ok(row,'Missing native incident record '+native.nativeKey+' / '+metric.label+' / '+groupId);
    for(const [field,value] of Object.entries(native)){
     assert.equal(row.find(f=>f.field==='nativeOperationalSource.'+field)?.value,value,'Changed native incident value '+native.nativeKey+' / '+field);
    }
    if(native.kind==='neris-incidents'){
     assert.equal(native.reportRows,metric.value);assert.equal(native.firstCallReported,native.firstCallEpochMs!==undefined);assert.equal(native.lastCallReported,native.lastCallEpochMs!==undefined);
    }else assert.equal(native.primaryReports??native.rescueEmsReports,metric.value);
   }
  }
  const nativeDepartmentRows=projection.groups.find(g=>g.id==='neris-department-native')?.rows??[];
  assert.equal(nativeDepartmentRows.length,brief.nerisDepartmentNative?.length??0,'Missing or repeated NERIS department record');
  for(const native of brief.nerisDepartmentNative??[]){
   const row=nativeDepartmentRows.find(fields=>fields.some(f=>f.field==='nativeKey'&&f.value===native.nativeKey));
   assert.ok(row,'Missing native NERIS department '+native.nativeKey);
   for(const [field,value] of Object.entries(native)){
    if(typeof value==='object'){
     for(const [key,scalar] of Object.entries(value))assert.equal(row.find(f=>f.field===field+'.'+key)?.value,scalar);
    }else assert.equal(row.find(f=>f.field===field)?.value,value);
   }
   assert.equal(native.exportDateReported,native.exportDate!==undefined);
  }
  const ref=parseProviderProfileRef(this.state+'/'+route);
  assert.ok(ref&&ref.source+'/'+ref.id===route,'Noncanonical source delivery route '+route);
  assertBriefBinding(ref,brief);this.delivery.add(ref,counties,projection,brief.unavailable,c=>{
   const context=attachCommercialContext(c,brief.evidence);
   this.delivery.verifyCommercial(context);
   const plans=productAccountPlans(context);
   assert.equal(plans.flatMap(p=>p.projects).length,(context.commercialQualification??[]).filter(q=>accountProductFamilies.some(f=>f===q.category)).length,'Product account qualification conservation');
   accumulateProducts(this.productNational,plans);accumulateProducts(this.productStates[this.state],plans);
  });
  for(const fields of projection.groups.find(g=>g.id==='reviewed-provider-geography')?.rows??[])this.geographyRows.push({route:this.state+'/'+route,fields});
  this.profiles[route]=counts;
  accumulate(this.national,counts);accumulate(this.states[this.state],counts);
  for(const county of new Set(counties))accumulate(this.counties[county]??=empty(),counts);
  return counts;
 }
 async finish(write:(name:string,payload:string)=>Promise<void>){
  assert.equal(Object.keys(this.profiles).length,this.states[this.state].profiles);
  await write('field-lineage-'+this.state+'.json',JSON.stringify({schemaVersion:1,state:this.state,summary:this.states[this.state],counties:this.counties,providers:this.profiles}));
  await this.delivery.finish(write);
  this.profiles={};this.counties={};
 }
 async publish(write:(name:string,payload:string)=>Promise<void>){
  assert.equal(Object.values(this.states).reduce((n,s)=>n+s.profiles,0),this.national.profiles);
  await this.delivery.publish(write);
  assert.equal(this.productNational.profiles,this.national.profiles,'Product assessment population denominator');
  assert.equal(this.productNational.familyEvaluations,this.national.profiles*accountProductFamilies.length);
  for(const [state,summary] of Object.entries(this.productStates))assert.equal(summary.profiles,this.states[state].profiles);
  console.log('National product account qualification coverage: '+JSON.stringify({national:this.productNational,states:this.productStates,limitations:'Public build observations only; qualified records include restricted and historical research. No new opportunities, clinical benefits or current inventory inferred.'}));
  assert.deepEqual(this.geographyRows.map(r=>r.fields.find(f=>f.field==='sourceId')?.value).sort(),[...reviewedGeographySourceIds].sort(),'Missing or duplicated reviewed geography observation');
  await write('reviewed-geography-delivery-national.json',JSON.stringify({schemaVersion:1,scope:'Review candidates only; no county assignments or exception closures',rows:this.geographyRows}));
  const allowed=new Set(publicFieldGroups.flatMap(g=>g.fields.map(f=>g.id+':'+f)));
  assert.ok(Object.keys(this.national.mapped).every(k=>allowed.has(k)));
  await write('field-lineage-national.json',JSON.stringify({schemaVersion:1,scope:'Public canonical brief projection only; no private records',groups:publicFieldGroups,national:this.national,states:this.states}));
 }
}
