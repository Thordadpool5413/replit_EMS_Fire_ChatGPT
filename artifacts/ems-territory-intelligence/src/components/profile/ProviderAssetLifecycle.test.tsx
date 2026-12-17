import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ProviderEvidence,ProviderStation} from '../../data/providerProfileEvidence';
import {findProviderEvidenceByConfirmedKeys} from '../../data/providerProfileEvidence';
import {ProviderAssetLifecycle,ProviderAssetAllocations} from './ProviderAssetLifecycle';
test('public provider equipment and station views render the same retained apparatus relationships and no fabricated station',()=>{
 const evidence=findProviderEvidenceByConfirmedKeys(['FDID:ME:C0260']);
 const html=renderToStaticMarkup(<ProviderAssetLifecycle evidence={evidence}/>);
 for(const value of ['Asset lifecycle and deployment evidence','Engine 3','Ladder 4','Reported allocation: 1','No verified station assignment','Dated reported inventory','Requested quantity'])assert.ok(html.includes(value),value);
 const locations=renderToStaticMarkup(<ProviderAssetAllocations evidence={evidence}/>);
 assert.match(locations,/Engine 3/);assert.match(locations,/Ladder 4/);assert.match(locations,/No verified station assignment/);
});

test('historical plan, service dates and unknown current opportunity are visibly separate',()=>{
 const westbrook=renderToStaticMarkup(<ProviderAssetLifecycle evidence={findProviderEvidenceByConfirmedKeys(['FDID:ME:C0260'])}/>);
 assert.match(westbrook,/Replacement proposal documented/);assert.match(westbrook,/Current replacement opportunity not verified/);
 const orange=renderToStaticMarkup(<ProviderAssetLifecycle evidence={findProviderEvidenceByConfirmedKeys(['FDID:FL:07252'])}/>);
 assert.match(orange,/Service end reported: 2025-07-30/);assert.doesNotMatch(orange,/Replacement authorization documented/);
});

test('station allocation requires both exact source and station rather than provider-level fallback',()=>{
 const source={label:'Synthetic original directory',date:'2025',url:'https://example.test/station'};
 const station:ProviderStation={number:'1',name:'Fixture station',address:'Fixture address',category:'Department'};
 const edition={source,stations:[station]};
 const evidence:ProviderEvidence={registryKey:'FDID:ZZ:TEST',registryName:'Fixture',stationDirectory:edition,stationDirectories:[edition,edition],
 equipment:[{category:'monitor',model:'Fixture monitor',status:'Documented historically',details:'Fixture source context',source,
 assetContext:{scope:'department-allocation',quantityBasis:'allocation',allocations:[
 {kind:'station',label:'Exact fixture allocation',stationNumber:station.number,stationAddress:station.address,stationDirectoryUrl:source.url,quantity:1},
 {kind:'apparatus',label:'Unrelated apparatus'}
 ]}}]};
 const valid=renderToStaticMarkup(<ProviderAssetAllocations evidence={evidence} station={station} source={source}/>);
 assert.match(valid,/Exact fixture allocation/);assert.doesNotMatch(valid,/Unrelated apparatus/);
 assert.equal(renderToStaticMarkup(<ProviderAssetAllocations evidence={evidence} station={station}/>),'');
 assert.equal(renderToStaticMarkup(<ProviderAssetAllocations evidence={evidence} source={source}/>),'');
 assert.equal(renderToStaticMarkup(<ProviderAssetAllocations evidence={evidence} station={{...station,address:'Different fixture'}} source={source}/>),'');
 assert.match(renderToStaticMarkup(<ProviderAssetAllocations evidence={evidence}/>),/Unrelated apparatus/);
});
