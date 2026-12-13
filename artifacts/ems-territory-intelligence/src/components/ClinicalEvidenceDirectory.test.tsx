import React from 'react';
import {registerHooks} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {clinicalGeographyProfile,scopedClinicalProfiles,physicianProviderNetwork,hasUnresolvedMedicalRole} from '../services/clinicalGeographyEvidence';
import {physicianCmsSnapshot} from '../services/physicianCmsEvidence';
import type {ProviderEvidence} from '../data/providerProfileEvidence';
const hooks=registerHooks({load(url,context,nextLoad){
 if(url.endsWith('.css'))return {format:'module',source:'export default {}',shortCircuit:true};
 return nextLoad(url,context);
}});
const {ClinicalEvidenceProfile,PhysicianNetworkRows}=await import('./ClinicalEvidenceDirectory');
hooks.deregister();
const npi=Object.keys(physicianCmsSnapshot.physicians)[0];
const source={label:'Original agency source',date:'2025',url:'https://example.test/report'};
const role={id:'role',person:{name:'Named medical director',license:'Not verified',npi},role:'EMS medical director',scope:'Source roster, tenure unknown',observedOn:'2025-12-01',source,corroboration:[]};
const outcome:NonNullable<ProviderEvidence['quality']>[number]={label:'ROSC',value:0,format:'percent',reportingPeriod:'2025',clinicalObservation:{measureId:'test',scope:'provider',kind:'outcome',reporter:'Example EMS',cohort:'Reported cohort',numerator:0,denominator:10},source};
const a=clinicalGeographyProfile({state:'FL',source:'registry',id:'usfa:FL:TEST'},'First agency',['12009'],{registryKey:'test',registryName:'First agency',medicalOversight:[role,{...role,id:'second-role'}]})!;
const b=clinicalGeographyProfile({state:'GA',source:'registry',id:'usfa:GA:TEST'},'Second agency',[],{registryKey:'test2',registryName:'Second agency',medicalOversight:[role]})!;
const c=clinicalGeographyProfile({state:'FL',source:'registry',id:'usfa:FL:TEST2'},'Third agency',['12011'],{registryKey:'test3',registryName:'Third agency',quality:[outcome]})!;
test('actual evidence is independently delivered, with exact geographic filtering and no synthetic relationship',()=>{
 assert.deepEqual(scopedClinicalProfiles([a,b,c],'FL','12011'),[c]);
 assert.deepEqual(scopedClinicalProfiles([a,b,c],'GA'),[b]);
 assert.equal(scopedClinicalProfiles([a,b,c],'all').length,3);
 assert.equal(physicianProviderNetwork([a,b,c],npi).length,2);
 assert.equal(physicianProviderNetwork([a,b,c],npi)[0].roles.length,2);
 assert.deepEqual(physicianProviderNetwork([a,b,c],'0000000000'),[]);
 const html=renderToStaticMarkup(<ClinicalEvidenceProfile entry={c}/>);
 assert.match(html,/0%/);
 assert.match(html,/Numerator: 0/);
 assert.match(html,/Denominator: 10/);
 assert.match(html,/Medical director relationship unverified/);
 assert.doesNotMatch(html,/Named medical director/);
 assert.match(html,/Original agency source/);
});
test('reciprocal network preserves distinct provider routes and source roles without assigning outcomes',()=>{
 const html=renderToStaticMarkup(<PhysicianNetworkRows profiles={[a,b,c]} npi={npi} record={a.ref}/>);
 assert.match(html,/2 documented provider relationships/);
 assert.match(html,/First agency/);
 assert.match(html,/Second agency/);
 assert.match(html,/This provider/);
 assert.doesNotMatch(html,/Third agency/);
 assert.doesNotMatch(html,/ROSC/);
});

test('a mixed resolved and unresolved medical oversight roster remains visible for review',()=>{
 assert.equal(hasUnresolvedMedicalRole(a),false);assert.equal(hasUnresolvedMedicalRole(c),false);
 assert.equal(hasUnresolvedMedicalRole({...a,roles:[...a.roles,{...role,id:'held',person:{name:'Unresolved director',license:'Not verified'}}]}),true);
});
