import assert from 'node:assert/strict';
import test from 'node:test';
import {projectFederalTransactionHistory,transactionEndpoint} from './federalTransactionLifecycle';
function source(amounts:(number|null)[],status='retrieved'){
 const awardId='CONT_AWD_fixture';
 const rows=amounts.map((amount,i)=>({id:'CONT_TX_fixture_'+i,action_date:'2026-12-01',action_type:'M',action_type_description:'Administrative',description:null,federal_action_obligation:amount,modification_number:null,type:null,type_description:null}));
 const pages=Array.from({length:Math.ceil(rows.length/100)},(_,i)=>({page_metadata:{page:i+1,hasNext:(i+1)*100<rows.length||status==='partial_page_cap'},results:rows.slice(i*100,(i+1)*100)}));
 return {awardId,pages,transactionRows:rows.length,observedOn:'2026-12-02',endpoint:transactionEndpoint,payloadSha256:'a'.repeat(64),status};
}
test('signed federal obligation arithmetic retains a cent through unsafe intermediate balances',()=>{
 const amounts=[...Array(100).fill(1e12),0.01,...Array(100).fill(-1e12)];
 const raw=source(amounts);
 const result=projectFederalTransactionHistory(raw,raw.awardId,0.01);
 assert.equal(result.netTransactionObligation,0.01);
 assert.equal(result.reconciliation,'matches_award_obligation');
 assert.equal(result.negativeActions,100);
 const reverse=source(amounts.slice().reverse());
 assert.equal(projectFederalTransactionHistory(reverse,reverse.awardId,0.01).netTransactionObligation,0.01);
});
test('unknown, partial, zero and unsafe terminal amounts remain distinct',()=>{
 for(const [amounts,status,expected] of [
  [[1,null],'retrieved',null],[[1],'partial_page_cap',null],[[1,-1],'retrieved',0],
  [Array(100).fill(1e12),'retrieved',null],
 ] as [(number|null)[],string,number|null][]){
  const raw=source(amounts,status);
  assert.equal(projectFederalTransactionHistory(raw,raw.awardId,0).netTransactionObligation,expected);
 }
});
