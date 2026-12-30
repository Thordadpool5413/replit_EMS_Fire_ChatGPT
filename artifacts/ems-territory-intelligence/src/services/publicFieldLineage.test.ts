import test from 'node:test';
import assert from 'node:assert/strict';
import {projectPublicFields,publicFieldGroups,safeLineageLink,type PublicBrief} from './publicFieldLineage';

import {makeContext,assertProjectionDelivery,operationalDimension} from './providerSourceContextCore';
import {usfaOperationsSourceUrl} from './usfaProfileOperations';
test('field groups are unique and include every fact category',()=>{
 assert.equal(new Set(publicFieldGroups.map(g=>g.id)).size,publicFieldGroups.length);
 for(const g of publicFieldGroups)assert.equal(new Set(g.fields).size,g.fields.length,g.id);
 assert.equal(new Set(publicFieldGroups.map(g=>g.category)).size,12);
});
test('keep false, zero, nested source context and source grain; withhold unknown values',()=>{
 const brief={payments:[{npi:'1234567890',years:{2024:[0,125]}}],facts:[{kind:'quality',label:'measure',value:'0',source:'report'}],evidence:{equipment:[{category:'aed',quantity:0,source:{label:'report',date:'2024',url:'https://example.org',secret:'not public'}}],quality:[{value:0,clinicalObservation:{denominator:null,numerator:0}}]},records:[{withholdGeography:false,identity:{privateUnknown:'hidden'}}]} as unknown as PublicBrief;
 const result=projectPublicFields(brief);
 assert.equal(result.counts.mapped['equipment:quantity'],1);
 assert.equal(result.counts.mapped['registry-records:withholdGeography'],1);
 assert.equal(result.counts.mapped['quality:clinicalObservation.numerator'],1);
 assert.equal(result.counts.mapped['quality:clinicalObservation.denominator'],undefined);
 assert.equal(result.counts.mapped['medicaid:claimLines'],1);
 assert.equal(result.counts.unmapped['equipment:source.secret'],1);
 assert.equal(result.counts.unmapped['registry-records:identity.privateUnknown'],1);
 assert.equal(result.counts.mapped['fact-quality:value'],1);
 assert.equal(JSON.stringify(result.groups).includes('not public'),false);
 assert.equal(JSON.stringify(result.groups).includes('hidden'),false);
});
test('links are restricted to HTTP(S) without credentials',()=>{
 assert.equal(safeLineageLink('javascript:alert(1)'),undefined);
 assert.equal(safeLineageLink('https://user:password@example.org'),undefined);
 assert.equal(safeLineageLink('https://example.org/a'),'https://example.org/a');
});

test('retained Medicare response edition metadata is mapped, not an unresolved source field',()=>{
 const result=projectPublicFields({payments:[],facts:[],medicare:[{schemaVersion:1}]} as unknown as PublicBrief);
 assert.equal(result.counts.mapped['medicare:schemaVersion'],1);
 assert.equal(result.counts.unmapped['medicare:schemaVersion'],undefined);
});

test('provider equipment text appears in the registered source context, with original role and no installed row',()=>{
 const source={label:'Grant',date:'2026-01-01',url:'https://example.gov/award'};
 const brief={payments:[],facts:[],evidence:{funding:[{title:'Grant for AEDs',status:'Awarded',basis:'Grant only',source,equipmentSource:{recordId:'row-1',field:'stateEmsObservation.purpose',text:'AED (4)',role:'grant-recipient'}}]}} as unknown as PublicBrief;
 const result=projectPublicFields(brief);
 const rows=result.groups.find(g=>g.id==='equipment-document-references')!.rows;
 assert.equal(rows.length,1);
 for(const [field,value] of [['recordId','row-1'],['family','aed'],['quantity',4],['quantityPosition','after'],['originalText','AED (4)']] as const)assert.equal(rows[0].find(f=>f.field===field)?.value,value);
 assert.equal(result.counts.mapped['equipment:quantity'],undefined);
 assert.equal(result.counts.unmapped['funding:equipmentSource.text'],undefined);
});

test('asset allocation and lifecycle fields are preserved in the existing equipment projection',()=>{
 const source={label:'Historical source',date:'2025-01-06',url:'https://example.gov/packet'};
 const brief={payments:[],facts:[],evidence:{equipment:[{category:'monitor',status:'Documented historically',quantity:6,source,assetContext:{scope:'response-fleet',quantityBasis:'dated-inventory',allocations:[{kind:'apparatus',label:'Engine 3',quantity:1}],events:[{kind:'allocated',date:'2025-01',note:'Recorded at time'}]}}]}} as unknown as PublicBrief;
 const result=projectPublicFields(brief);
 assert.equal(result.counts.mapped['equipment:assetContext.scope'],1);
 assert.equal(result.counts.mapped['equipment:assetContext.allocations[].label'],1);
 assert.equal(result.counts.mapped['equipment:assetContext.events[].date'],1);
 assert.equal(result.counts.unmapped['equipment:assetContext.quantityBasis'],undefined);
});

test('exact USFA registry counts retain dated native identity, zero and independent operations dimensions',()=>{
 const ops={registryKey:'FDID:FL:19182',sourceUrl:usfaOperationsSourceUrl,retrievedAt:'2026-11-26',departmentType:'Career',metrics:[
  {label:'Fire stations',value:0},{label:'Career firefighters',value:17},{label:'Unsupported measurement',value:1},{label:'Volunteer firefighters',value:-1}
 ]};
 const projected=projectPublicFields({ops} as unknown as PublicBrief);
 const ref={state:'FL',source:'registry' as const,id:'usfa:FL:19182'};
 const context=makeContext(ref,'?profile=FL%2Fregistry%2Fusfa%3AFL%3A19182',[projected]);
 assertProjectionDelivery(context,[projected]);
 const rows=context.observations.filter(o=>o.groupId==='usfa-native-metrics');
 assert.equal(rows.length,2);
 assert.deepEqual(rows.map(o=>operationalDimension(o)),['stations','staffing']);
 assert.deepEqual(rows.map(o=>o.fields.find(f=>f.field==='value')?.value),[0,17]);
 assert.ok(rows.every(o=>o.source.date===ops.retrievedAt&&o.source.url===ops.sourceUrl&&o.identityBasis==='native'&&o.scope==='provider'));
 assert.match(rows[0].limitation,/not current staffing/);
 assert.throws(()=>makeContext({...ref,id:'usfa:FL:19999'},'?profile=FL%2Fregistry%2Fusfa%3AFL%3A19999',[projected]),/differs from canonical provider/);
 assert.equal(projectPublicFields({ops:{...ops,sourceUrl:'https://example.org'}} as unknown as PublicBrief).groups.find(g=>g.id==='usfa-native-metrics')?.rows.length??0,0);
});

test('retained organization directory fields reach operating and billing source contexts without promoting a billing relationship',()=>{
 const contact={key:'NPI:1234567893',agency:'Example organization',state:'FL',label:'CMS NPPES business practice record',date:'2026-11-26',sourceUrl:'https://npiregistry.cms.hhs.gov/provider-view/1234567893',reportedOtherName:'Example alternate',reportedOtherNameTypeCode:'6',reportedTaxonomyCodes:['3416L0300X','341600000X'],registryLastUpdated:'11/01/2025'};
 const result=projectPublicFields({contacts:[{...contact,billingOnly:false}],billingContacts:[{...contact,billingOnly:true}]} as unknown as PublicBrief);
 const ref={state:'FL',source:'registry' as const,id:'usfa:FL:19182'};
 const context=makeContext(ref,'?profile=FL%2Fregistry%2Fusfa%3AFL%3A19182',[result]);
 assertProjectionDelivery(context,[result]);
 for(const group of ['operating-contacts','billing-contacts']){
  const row=context.observations.find(o=>o.groupId===group)!;
  assert.equal(row.scope,group==='billing-contacts'?'billing-organization':'provider');
  assert.equal(row.fields.find(f=>f.field==='reportedOtherNameTypeCode')?.value,'6');
  assert.deepEqual(row.fields.filter(f=>f.field==='reportedTaxonomyCodes[]').map(f=>f.value),contact.reportedTaxonomyCodes);
  assert.equal(row.fields.find(f=>f.field==='registryLastUpdated')?.value,'11/01/2025');
 }
 assert.equal(Object.keys(result.counts.unmapped).length,0);
});

test('dated document roles deliver six scoped fields, withholding unknown metadata',()=>{
 const source={label:'Annual report',date:'FY2025',url:'https://example.org/annual',unregistered:'private'};
 const projected=projectPublicFields({documents:[{key:'leadership.role',value:'Fire Chief',scope:'Roster entry',source}]} as unknown as PublicBrief);
 const fields=projected.groups.find(g=>g.id==='document-roles')?.rows[0];
 assert.deepEqual(fields?.map(v=>v.field).sort(),['key','scope','source.date','source.label','source.url','value']);
 assert.equal(projected.counts.unmapped['document-roles:source.unregistered'],1);
 assert.ok(!JSON.stringify(projected.groups).includes('private'));
});
