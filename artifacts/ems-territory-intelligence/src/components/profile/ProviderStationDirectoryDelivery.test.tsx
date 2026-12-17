import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {ProviderStory} from './ProviderStory';
import {discoveryFacts} from '../../services/discoveryEvidence';
import type {ProviderEvidence} from '../../data/providerProfileEvidence';

const oldSource={label:'Retained earlier directory',date:'2025',url:'https://example.test/old'};
const laterSource={label:'Retained later directory',date:'2026',url:'https://example.test/later'};
const office={role:'Station visits office',phone:'555-0100',source:laterSource};
const first={source:oldSource,stations:[{number:'1',name:'Earlier observation',category:'Department' as const,address:'First fixture'}]};
const second={source:laterSource,visitContact:office,stations:[{number:'1',name:'Later observation',category:'Shared' as const,address:'Second fixture',activity:{period:'FY-TEST',emsCalls:0,primaryCalls:12,responses:9},contact:{role:'Station phone',phone:'555-0101',source:laterSource}},{number:'2',name:'Another station',category:'County' as const,address:'Third fixture'}]};
const fixture:ProviderEvidence={registryKey:'FDID:ZZ:TEST',registryName:'Fixture',stationDirectory:first,stationDirectories:[first,second]};

test('saved overview station story and Discovery preserve both retained editions with contact scope',()=>{
 const html=renderToStaticMarkup(<ProviderStory evidence={fixture}/>);
 for(const value of ['Retained earlier directory','Retained later directory','Earlier observation','Later observation','Another station','555-0100','555-0101','FY-TEST','EMS calls','Primary calls','Responses with valid enroute time'])assert.ok(html.includes(value),value);
 const facts=discoveryFacts(fixture).filter(x=>x.topic==='Stations');
 assert.equal(facts.length,5);
 assert.equal(facts.filter(x=>x.source.url===oldSource.url).length,1);
 assert.equal(facts.filter(x=>x.source.url===laterSource.url).length,4);
 assert.ok(facts.some(x=>x.detail.includes('Directory visit contact')&&x.detail.includes('555-0100')));
 assert.ok(facts.some(x=>x.detail.includes('Published station contact')&&x.detail.includes('555-0101')));
 assert.ok(facts.some(x=>x.detail.includes('Reported station activity FY-TEST: EMS calls 0; primary calls 12; responses with valid enroute time 9')));
 assert.ok(html.includes('<dd>0</dd>'));
});
