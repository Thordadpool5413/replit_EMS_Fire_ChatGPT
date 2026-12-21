// Planning assumptions are not current prices, awarded amounts or reimbursements.
function cents(value:unknown){
 if(typeof value!=='number'||!Number.isFinite(value)||value<0)return null;
 const match=/^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value));
 if(!match)return null;
 const n=Number(match[1])*100+Number((match[2]??'').padEnd(2,'0'));
 return Number.isSafeInteger(n)?n:null;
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
 // Use the decimal representation of the entered percentage, including
 // scientific notation for very small assumptions. Round half up only once,
 // after exact multiplication and conversion from cents to whole dollars.
 const match=/^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(capture.toString());
 if(!match)return null;
 const fraction=match[2]??'',exponent=Number(match[3]??0)-fraction.length;
 const digits=BigInt(match[1]+fraction);
 const numerator=BigInt(amount)*digits*(exponent>0?10n**BigInt(exponent):1n);
 const denominator=10000n*(exponent<0?10n**BigInt(-exponent):1n);
 const recovered=Number((numerator+denominator/2n)/denominator);
 return Number.isSafeInteger(recovered)?recovered:null;
}
