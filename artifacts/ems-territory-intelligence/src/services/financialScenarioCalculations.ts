// Planning assumptions are not current prices, awarded amounts or reimbursements.
function cents(value:unknown){
 if(typeof value!=='number'||!Number.isFinite(value)||value<0)return null;
 const n=Math.round(value*100);
 return Number.isSafeInteger(n)&&Math.abs(value*100-n)<0.0001?n:null;
}
export function replacementCapitalScenario(reported:unknown,included:unknown,unitPrice:unknown,tradeIn:unknown){
 if(typeof reported!=='number'||!Number.isSafeInteger(reported)||reported<=0)return null;
 const requested=included??reported;
 if(typeof requested!=='number'||!Number.isSafeInteger(requested)||requested<0)return null;
 const price=cents(unitPrice),creditPerUnit=cents(tradeIn);
 if(price===null||creditPerUnit===null)return null;
 const units=Math.min(reported,requested),effective=Math.min(price,creditPerUnit);
 const gross=units*price,credit=units*effective;
 if(!Number.isSafeInteger(gross)||!Number.isSafeInteger(credit))return null;
 return {units,gross:gross/100,credit:credit/100,net:(gross-credit)/100,tradeInClamped:creditPerUnit>price};
}
export function claimsRecoveryScenario(pool:unknown,capture:unknown){
 const amount=cents(pool);
 if(amount===null||typeof capture!=='number'||!Number.isFinite(capture)||capture<0||capture>100)return null;
 const recovered=Math.round(amount*capture/10000);
 return Number.isSafeInteger(recovered)?recovered:null;
}
