import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import source from '../data/officialStateRosterEvidence.json';
import {officialStateRosterEvidence,officialStateRosterOperatingNames} from './officialStateRosterEvidence';
import {findProviderEvidenceByConfirmedKeys} from '../data/providerProfileEvidence';

test('complete state roster populations reach exact native provider evidence independently of alias migration',()=>{
 const mapped=officialStateRosterEvidence();
 assert.equal(mapped.length,Object.values(source.states).reduce((s,d)=>s+d.counts.delivered,0));
 assert.equal(new Set(mapped.map(r=>r.registryKey)).size,mapped.length);
 for(const [state,doc] of Object.entries(source.states)){
  const rows=JSON.parse(readFileSync(new URL('../../public/registry/national/'+state+'.json',import.meta.url),'utf8')) as string[][];
  const byKey=new Map(rows.filter(r=>r[1]==='USFA').map(r=>[r[0].replace(/^usfa:/,'FDID:'),r]));
  assert.equal(doc.fdidRows.length,doc.counts.fdidRows);
  assert.equal(doc.independentNerisRows.length+doc.fdidRows.filter(r=>r.nerisEvidence).length,doc.counts.nerisRows);
  assert.equal(doc.sourceReceipts.reduce((s,r)=>s+r.sourceRows,0),doc.counts.fdidRows+doc.counts.nerisRows);
  for(const row of doc.fdidRows){
   assert.equal(row.canonicalMergeAuthorized,false);
   if(!row.providerKey)continue;
   const native=byKey.get(row.providerKey);
   assert.ok(native);assert.equal(native[2],row.registryName);
   assert.equal(native[3],state);
   if(row.reportedCountyFips)assert.equal(native[6],row.reportedCountyFips);
   const profile=findProviderEvidenceByConfirmedKeys([row.providerKey]);
   assert.ok(profile?.identitySources?.some(s=>s.url===row.sourceUrl&&s.excerpt?.includes('FDID '+row.fdid)));
   if(row.disposition==='documented_pair_no_merge')assert.deepEqual(officialStateRosterOperatingNames(state,row.providerKey),[]);
  }
 }
 assert.deepEqual(officialStateRosterOperatingNames('FL','FDID:MI:04101'),[]);
});
