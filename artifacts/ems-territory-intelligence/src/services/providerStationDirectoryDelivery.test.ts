import test from 'node:test';
import assert from 'node:assert/strict';
import { providerStationDirectories, reconcileProviderEvidence, assertRetainedEvidence } from './reconcileProviderEvidence.ts';
import type { ProviderEvidence } from '../data/providerProfileEvidence';

const subject={registryKey:'FDID:ZZ:TEST',registryName:'Synthetic test subject'};
const source={label:'Test directory',date:'2025',url:'https://example.test/2025'};
const earlier={source,stations:[{number:'1',name:'First source station',category:'Department' as const,address:'Test address'}]};
const later={source:{...source,date:'2026',url:'https://example.test/2026'},stations:[{...earlier.stations[0],name:'Later source observation'},{number:'2',name:'Second station',category:'Shared' as const,address:'Other test address'}]};
test('station editions and singular alias conserve original observations without double counting',()=>{
 const one:ProviderEvidence={...subject,stationDirectory:earlier};
 const two:ProviderEvidence={...subject,stationDirectory:later};
 const reconciled=reconcileProviderEvidence([one,two])!;
 assert.deepEqual(providerStationDirectories(reconciled),[earlier,later]);
 assert.equal(providerStationDirectories(reconciled).reduce((n,d)=>n+d.stations.length,0),3);
 assert.deepEqual(providerStationDirectories(one),[earlier]);
 assert.deepEqual(providerStationDirectories({...one,stationDirectories:[earlier,earlier,later]}),[earlier,later]);
 assert.deepEqual(providerStationDirectories({...one,stationDirectories:[]}),[earlier]);
 assert.deepEqual(providerStationDirectories({...one,stationDirectories:[later]}),[earlier,later]);
 assert.deepEqual(providerStationDirectories(undefined),[]);
 assertRetainedEvidence(one,reconciled);assertRetainedEvidence(two,reconciled);
 assert.equal(reconciled.stationDirectory,earlier);
});
