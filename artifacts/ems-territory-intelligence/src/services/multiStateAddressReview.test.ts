import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../data/multiStateAddressReview.json';
import {multiStateAddressReviewCandidate} from './multiStateAddressReview';
import type {SnapshotLocation} from './nationalLocationSnapshot';
test('all acquired source records bind to their exact snapshot, not a verified pin',()=>{
 assert.equal(data.candidates.length,68);
 assert.equal(new Set(data.candidates.map(c=>c.sourceKey)).size,68);
 assert.deepEqual(Object.fromEntries(['MN','WI','MI'].map(s=>[s,data.candidates.filter(c=>c.state===s).length])),{MN:26,WI:41,MI:1});
 for(const c of data.candidates){
  const entry:SnapshotLocation={key:c.sourceKey,name:c.registryName,state:c.state,source:c.sourceKey.startsWith('FDID:')?'USFA':'NPPES',sourceDate:c.registrySourceDate,address:c.registryAddress,status:c.registryStatus as SnapshotLocation['status'],match:null,sourceCounty:c.registryCounty,countyFips:''};
  const get=(e=entry,generatedAt=data.snapshotGeneratedAt,county?:string)=>multiStateAddressReviewCandidate(e,generatedAt,c.registryAddress,county);
  const v=get();assert.equal(v?.objectId,c.objectId);assert.equal(v?.endUserValidationRequired,true);assert.equal(v?.countyVerified,c.state!=='MI');
  assert.equal(new URL(v!.sourceUrl).searchParams.get('objectIds'),String(c.objectId));
  assert.equal(v?.sharedSourcePoint,data.candidates.some(x=>x.state===c.state&&x.objectId===c.objectId&&x.sourceKey!==c.sourceKey));
  assert.equal(get({...entry,status:'mapped'}),undefined);assert.equal(get({...entry,name:'Changed'}),undefined);
  assert.equal(get(entry,'stale'),undefined);assert.equal(get(entry,data.snapshotGeneratedAt,'99999'),undefined);
  assert.equal(multiStateAddressReviewCandidate(entry,data.snapshotGeneratedAt,{...c.registryAddress,street:'Different street'},undefined),undefined);
  assert.equal(entry.match,null);assert.equal('latitude' in v!,false);
 }
});

import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import virginia from '../data/virginiaAddressReview.json';

test('current location shards preserve only exact unresolved review candidates',()=>{
 const read=(name:string)=>readFileSync(new URL('../../public/registry/locations/'+name,import.meta.url));
 const manifest=read('index.json');
 assert.equal(createHash('sha256').update(manifest).digest('hex'),'e1f59b47e7d6931714b2defcfd02acefc4013d3dd793ed2081a27df6a3bd0a48');
 const index=JSON.parse(manifest.toString());
 let eligible=0, mapped=0;
 for(const state of ['MN','MI','WI','VA']){
  const raw=read(state+'.json');
  assert.equal(createHash('sha256').update(raw).digest('hex'),index.chunks.find((c:{state:string})=>c.state===state).sha256);
  const rows:SnapshotLocation[]=JSON.parse(raw.toString());
  const source=state==='VA'?virginia:data;
  for(const c of state==='VA'?virginia.candidates:data.candidates.filter(row=>row.state===state)){
   const matches=rows.filter(row=>row.key===c.sourceKey);
   assert.equal(matches.length,1);
   const entry=matches[0];
   const result=multiStateAddressReviewCandidate(entry,index.generatedAt,c.registryAddress,c.registryCounty);
   if(entry.status==='mapped'){assert.equal(result,undefined);mapped++;continue;}
   assert.equal(result?.objectId,c.objectId);
   assert.equal(result?.snapshotGeneratedAt,source.snapshotGeneratedAt);
   assert.equal(result?.endUserValidationRequired,true);
   assert.equal(multiStateAddressReviewCandidate({...entry,name:'different'},index.generatedAt,c.registryAddress,c.registryCounty),undefined);
   eligible++;
  }
 }
 assert.deepEqual({eligible,mapped},{eligible:65,mapped:7});
});
