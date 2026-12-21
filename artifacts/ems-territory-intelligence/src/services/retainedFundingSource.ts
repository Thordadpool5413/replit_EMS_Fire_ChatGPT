import type {StateEmsAward} from '../data/stateEmsAwardTypes';
import type {ProviderFundingEvidence} from '../data/providerProfileEvidence';
// Retained public source observations. Not proof of a purchase or operating-provider relationship.
export type FederalContractSourceRow={id:string;recipient:string;description:string;startDate:string;awardAmount:number|null;county:string};
export type TexasGrantSourceRow={index:number;page:number;recipient:string;county:string;purpose:string;amount:number};
export type OtherFundingObservation=
 |{kind:'federal-contract';state:string;snapshotThroughDate:string;snapshotFromYear:number;coverageStatus:string;record:FederalContractSourceRow}
 |{kind:'texas-fire-grant';state:'TX';editionDate:string;editionUrl:string;record:TexasGrantSourceRow};
export type StateEmsSourceObservation=StateEmsAward;
export function federalContractObservation(state:string,r:FederalContractSourceRow,edition:{throughDate:string;fromYear:number},coverageStatus:string):OtherFundingObservation{
 return {kind:'federal-contract',state,snapshotThroughDate:edition.throughDate,snapshotFromYear:edition.fromYear,coverageStatus,record:{id:r.id,recipient:r.recipient,description:r.description,startDate:r.startDate,awardAmount:r.awardAmount,county:r.county}};
}
export function texasGrantObservation(r:TexasGrantSourceRow,edition:{date:string;url:string}):OtherFundingObservation{
 return {kind:'texas-fire-grant',state:'TX',editionDate:edition.date,editionUrl:edition.url,record:{index:r.index,page:r.page,recipient:r.recipient,county:r.county,purpose:r.purpose,amount:r.amount}};
}
/** Both retained official final-approval documents explicitly identify the
 * award date in the introductory text (not merely the filename or crawl date).
 * A different edition is not presumed to have the same semantics. */
const verifiedTexasAwardDates:Readonly<Record<string,string>>={
 'https://tfsweb.tamu.edu/wp-content/uploads/2025/10/FY26-Funding-Meeting-1-October-14-2025-Funding-Summary.pdf':'2025-10-14',
 'https://tfsweb.tamu.edu/wp-content/uploads/2026/02/FY26-Equipment-Round-3-February-13-2026-Funding-Summary-1.pdf':'2026-02-13',
};
export function texasGrantAwardedOn(edition:{date:string;url:string}){
 return Object.hasOwn(verifiedTexasAwardDates,edition.url)&&verifiedTexasAwardDates[edition.url]===edition.date?edition.date:undefined;
}
/** Preserve original recipient and grant date; this never authorizes new
 * provider associations, claims of payment, acquisition or physical inventory. */
export function texasGrantProviderFunding(row:TexasGrantSourceRow,edition:{date:string;url:string}):ProviderFundingEvidence{
 const awardedOn=texasGrantAwardedOn(edition);
 return {
  title:'Texas HB 2604 award · '+row.purpose,
  equipmentSource:{recordId:'texas:'+edition.date+':'+row.index+':'+row.page,field:'otherFundingObservation.record.purpose',text:row.purpose,role:'grant-recipient'},
  status:'Awarded',fiscalYear:2026,amount:row.amount,
  recipient:row.recipient,reportedCounty:row.county,rowId:String(row.index),
  ...(awardedOn?{awardedOn}:{}),
  amountBasis:'Grant award amount from the official final-approval table, not expenditure or available balance.',
  basis:row.recipient+' · '+row.county+' County · Grant approval for '+row.purpose+'. The funding table records the award amount. Delivery and payment dates are unspecified.',
  source:{label:'Texas A&M Forest Service · final approval '+row.index,date:edition.date,url:edition.url+'#page='+row.page},
 };
}

export function stateEmsSourceObservation(r:StateEmsAward):StateEmsSourceObservation{
 return {recordId:r.recordId,documentId:r.documentId,rowId:r.rowId,page:r.page,state:r.state,program:r.program,cycle:r.cycle,recipient:r.recipient,reportedCounty:r.reportedCounty,awardCode:r.awardCode,purpose:r.purpose,status:r.status,fundingStatus:r.fundingStatus,reportedAward:r.reportedAward,stateAward:r.stateAward,localMatch:r.localMatch,projectTotal:r.projectTotal,matchText:r.matchText,amountBasis:r.amountBasis,publishedOn:r.publishedOn,awardedOn:r.awardedOn,observedOn:r.observedOn,sourceUrl:r.sourceUrl,excerpt:r.excerpt,duplicateOf:r.duplicateOf,supersedes:r.supersedes};
}
export function retainedFederalRecipientCounty(o:OtherFundingObservation|undefined,state:string,countyState:ReadonlyMap<string,string>,countyNames:Record<string,string>):string|undefined{
 if(o?.kind!=='federal-contract'||o.state!==state)return undefined;
 const c=o.record.county;
 return /^\d{5}$/.test(c)&&countyState.get(c)===state&&Object.hasOwn(countyNames,c)?c:undefined;
}
