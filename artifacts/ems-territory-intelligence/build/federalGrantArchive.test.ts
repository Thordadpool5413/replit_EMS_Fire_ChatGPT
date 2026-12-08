import test from 'node:test';
import assert from 'node:assert/strict';
import {federalGrantArchiveEdition as edition} from './departmentAwards';
import {parseFederalGrantArchive,selectFederalGrantArchive} from '../src/services/retainedFederalGrantArchive';
test('original annual archive is complete at retained source grain, not complete award history',()=>{
 assert.equal(edition.records.length,1370);
 const rows=edition.records.flatMap(g=>g.rows);
 assert.equal(rows.length,1376);assert.equal(new Set(rows.map(r=>r.nativeObservationKey)).size,1376);
 assert.equal(new Set(edition.records.map(r=>r.state)).size,50);
 assert.ok(rows.every(r=>r.values.recipient_uei.length===12));
 const g=edition.records.find(g=>g.awardNumber==='EMW-2019-FG-01093')!;
 assert.equal(g.state,'PA');assert.ok(g.recipientCountyFips.includes('42033'));
 assert.ok(g.rows.some(r=>r.values.federal_action_obligation==='-440.91'));
 assert.ok(selectFederalGrantArchive(edition,'PA','42033').includes(g));
 assert.equal(selectFederalGrantArchive(edition,'FL','12111').includes(g),false);
 assert.throws(()=>parseFederalGrantArchive({...edition,records:[g,g]}));
 assert.throws(()=>parseFederalGrantArchive({...edition,records:[{...g,recipient:'UNRELATED'}]}));
});
