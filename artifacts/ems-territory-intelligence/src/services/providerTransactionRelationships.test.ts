import test from 'node:test';
import assert from 'node:assert/strict';
import {providerTransactionRelationships,equipmentRelationshipContext} from './providerTransactionRelationships';
import type {ProviderEvidence} from '../data/providerProfileEvidence';
const source={label:'Public contract',date:'2024',url:'https://example.org/contract'};
const approval={evidenceId:'a',transactionId:'tx-1',title:'Monitor contract',status:'Approved' as const,eventDate:'2024-01-01',amount:1000,amountBasis:'Authorization' as const,details:'Approval only',source,retrievedOn:'2026-01-01'};
const funding={title:'Payment',transactionId:'tx-1',amount:200,status:'Reported expenditure' as const,basis:'Payment only',source};
const evidence:ProviderEvidence={registryKey:'FDID:FL:1',registryName:'Test',procurement:[approval,approval],funding:[funding,{...funding,transactionId:'tx-2'},{...funding,transactionId:undefined}],equipment:[{category:'monitor',status:'Purchase approved',details:'Approval only',source}],stationDirectory:{source,stations:[{number:'1',name:'Station 1',address:'1 Main',category:'Department'}]}};
test('group exact transaction IDs without adding amounts or joining unrelated references',()=>{
 const groups=providerTransactionRelationships(evidence);
 assert.equal(groups.length,2);
 assert.equal(groups[0].procurement.length,1);
 assert.equal(groups[0].funding.length,1);
 assert.equal(groups[0].procurement[0].amount,1000);
 assert.equal(groups[0].funding[0].amount,200);
 assert.equal(groups[1].procurement.length,0);
});
test('source document context is not an installed equipment or station assignment',()=>{
 const c=equipmentRelationshipContext(evidence);
 assert.equal(c.priority,1);
 assert.equal(c.stations.length,1);
 assert.equal(c.sourceContext[0].deployment,null);
 assert.equal(c.sourceContext[0].status,'Purchase approved');
 assert.deepEqual(c.sourceContext[0].relatedTransactionIds,['tx-1','tx-2']);
 assert.equal(equipmentRelationshipContext(undefined).priority,null);
});

test('equipment relationship context preserves each directory edition and removes alias duplicate',()=>{
 const first=evidence.stationDirectory!;
 const later={...first,source:{...first.source,date:'2026',url:'https://example.test/later'}};
 assert.deepEqual(equipmentRelationshipContext({...evidence,stationDirectories:[first,first,later]}).stations,[first,later]);
 assert.deepEqual(equipmentRelationshipContext({...evidence,stationDirectories:[]}).stations,[first]);
});
