// Transaction obligations and physical equipment lifecycle are distinct grains.
export type FederalTransactionRow={id:string;actionDate:string;actionType:string|null;actionTypeDescription:string|null;description:string|null;obligation:number|null;modificationNumber:string|null;contractType:string|null;contractTypeDescription:string|null};
export type FederalTransactionHistory={awardId:string;observedOn:string;endpoint:string;payloadSha256:string;status:'retrieved'|'partial_page_cap';rows:FederalTransactionRow[];netTransactionObligation:number|null;reconciliation:'matches_award_obligation'|'differs_from_award_obligation'|'insufficient_or_partial';latestActionDate:string|null;optionActions:number;administrativeActions:number;negativeActions:number};
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const text=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=100000;
const nullableText=(v:unknown):v is string|null=>v===null||text(v);
const day=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const amount=(v:unknown):v is number|null=>v===null||typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e12&&Math.abs(v*100-Math.round(v*100))<0.02;
export const transactionEndpoint='https://api.usaspending.gov/api/v2/transactions/';
function measures(rows:FederalTransactionRow[],status:unknown,awardObligation:string|number|null){
 // Accumulate individually validated signed cents exactly, including intermediate
 // balances outside Number's safe integer range. Never certify a rounded total.
 const cents=rows.reduce((n,x)=>n+BigInt(Math.round((x.obligation??0)*100)),BigInt(0));
 const numericCents=Number(cents),dollars=numericCents/100;
 const representable=Number.isSafeInteger(numericCents)&&Number.isSafeInteger(Math.round(dollars*100))&&BigInt(Math.round(dollars*100))===cents;
 const net=status==='retrieved'&&rows.length>0&&rows.every(x=>x.obligation!==null)&&representable?dollars:null;
 return {netTransactionObligation:net,reconciliation:net===null||typeof awardObligation!=='number'?'insufficient_or_partial':Number.isSafeInteger(Math.round(awardObligation*100))&&BigInt(Math.round(awardObligation*100))===cents?'matches_award_obligation':'differs_from_award_obligation',latestActionDate:rows.map(x=>x.actionDate).sort().at(-1)??null,optionActions:rows.filter(x=>x.actionType==='G').length,administrativeActions:rows.filter(x=>x.actionType==='M').length,negativeActions:rows.filter(x=>x.obligation!==null&&x.obligation<0).length};
}
export function validateFederalTransactionHistory(input:unknown,awardId:string,awardObligation:string|number|null):FederalTransactionHistory{
 if(!obj(input)||input.awardId!==awardId||input.endpoint!==transactionEndpoint||!day(input.observedOn)||typeof input.payloadSha256!=='string'||!/^[0-9a-f]{64}$/.test(input.payloadSha256)||!['retrieved','partial_page_cap'].includes(String(input.status))||!Array.isArray(input.rows)||input.rows.length>2000)throw Error('Invalid transaction history');
 const seen=new Set<string>();
 for(const row of input.rows){
  if(!obj(row)||typeof row.id!=='string'||!/^CONT_TX_[A-Za-z0-9_-]+$/.test(row.id)||seen.has(row.id)||!day(row.actionDate)||!amount(row.obligation)||!nullableText(row.actionType)||!nullableText(row.actionTypeDescription)||!nullableText(row.description)||!nullableText(row.modificationNumber)||!nullableText(row.contractType)||!nullableText(row.contractTypeDescription))throw Error('Invalid federal transaction row');
  seen.add(row.id);
 }
 const expected=measures(input.rows as FederalTransactionRow[],input.status,awardObligation);
 for(const [key,value] of Object.entries(expected))if(input[key]!==value)throw Error('Federal transaction calculation differs: '+key);
 return input as unknown as FederalTransactionHistory;
}
export function projectFederalTransactionHistory(source:unknown,awardId:string,awardObligation:string|number|null):FederalTransactionHistory{
 if(!obj(source)||source.awardId!==awardId||!Array.isArray(source.pages)||source.pages.length<1||source.pages.length>20||typeof source.transactionRows!=='number')throw Error('Invalid native transaction receipt');
 const rows:FederalTransactionRow[]=[];
 for(let i=0;i<source.pages.length;i++){
  const page=source.pages[i];
  if(!obj(page)||!obj(page.page_metadata)||page.page_metadata.page!==i+1||typeof page.page_metadata.hasNext!=='boolean'||!Array.isArray(page.results)||page.results.length>100||page.page_metadata.hasNext!==(i<source.pages.length-1||source.status==='partial_page_cap'))throw Error('Incomplete or inconsistent source transaction pagination');
  for(const t of page.results){
   if(!obj(t))throw Error('Invalid native transaction');
   const row={id:t.id,actionDate:t.action_date,actionType:t.action_type,actionTypeDescription:t.action_type_description,description:t.description,obligation:t.federal_action_obligation,modificationNumber:t.modification_number,contractType:t.type,contractTypeDescription:t.type_description};
   if(!text(row.id)||!day(row.actionDate)||!amount(row.obligation)||!nullableText(row.actionType)||!nullableText(row.actionTypeDescription)||!nullableText(row.description)||!nullableText(row.modificationNumber)||!nullableText(row.contractType)||!nullableText(row.contractTypeDescription))throw Error('Invalid native transaction field');
   rows.push(row as FederalTransactionRow);
  }
 }
 if(rows.length!==source.transactionRows)throw Error('Native transaction count differs');
 return validateFederalTransactionHistory({awardId,observedOn:source.observedOn,endpoint:source.endpoint,payloadSha256:source.payloadSha256,status:source.status,rows,...measures(rows,source.status,awardObligation)},awardId,awardObligation);
}
