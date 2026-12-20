import test from 'node:test';
import assert from 'node:assert/strict';
import {coverageBucket,emptyCoverageRow,measureCoverage,nationalCoverage,plan,target} from './physicalCoverage';
import type {SnapshotLocation} from './nationalLocationSnapshot';
import {stateFips} from './retainedGeographicScope';

const sample:SnapshotLocation={name:'Agency',key:'FDID:IL:11111',state:'IL',source:'USFA',sourceDate:null,status:'pending',
 address:{street:'30 Main St',city:'Example',state:'IL',zip:'60001'},match:null,sourceCounty:'17001',countyFips:''};
test('95% always rounds up and scenarios never change actual coverage',()=>{
 const row={usable:31461,street:12611,targets:11713,conflict:138,replacement:2526,missing:22,historical:33,profiles:45581,points:38563,withoutAddress:788};
 const p=plan(row);
 assert.equal(p.source.total,46791);assert.equal(p.source.gap,12991);assert.equal(p.directory.gap,4739);
 assert.equal(p.projection.gap,380);assert.equal(plan(row,90).projection.gap,1642);
 assert.equal(plan(row,0).projection.usable,row.usable);
 assert.equal(target(1,0).gap,1);assert.equal(target(0,0).percent,null);
 assert.throws(()=>plan(row,-1));assert.throws(()=>target(8,9));
});
test('shared streets preserve identities, county conflicts and historical records remain withheld',()=>{
 const other={...sample,key:'FDID:IL:22222'};
 const conflict={...sample,key:'FDID:IL:33333',status:'mapped' as const,match:{} as NonNullable<SnapshotLocation['match']>,countyFips:'17003'};
 const result=measureCoverage('IL',[sample,other,conflict],[],'17001');
 assert.equal(result.street,2);assert.equal(result.targets,1);assert.equal(result.conflict,1);assert.equal(result.usable,0);
 assert.equal(measureCoverage('IL',[conflict],[],'17003').conflict,0);
 assert.equal(coverageBucket({...sample,status:'historical'}),'historical');
 assert.equal(coverageBucket({...sample,status:'not-eligible'}),'replacement');
 assert.throws(()=>measureCoverage('IL',[sample,sample],[]));
 assert.throws(()=>measureCoverage('IA',[sample],[]));
});
test('national reporting fails closed on missing shards or impossible counts',()=>{
 const states=Object.fromEntries(Object.keys(stateFips).map(s=>[s,emptyCoverageRow()]));
 assert.equal(nationalCoverage(states).profiles,0);
 states.MT.points=1;assert.throws(()=>nationalCoverage(states));
 assert.throws(()=>nationalCoverage({}));
});
