import type {StateEmsAward} from '../data/stateEmsAwardTypes';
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
export function stateEmsSourceObservation(r:StateEmsAward):StateEmsSourceObservation{
 return {recordId:r.recordId,documentId:r.documentId,rowId:r.rowId,page:r.page,state:r.state,program:r.program,cycle:r.cycle,recipient:r.recipient,reportedCounty:r.reportedCounty,awardCode:r.awardCode,purpose:r.purpose,status:r.status,fundingStatus:r.fundingStatus,reportedAward:r.reportedAward,stateAward:r.stateAward,localMatch:r.localMatch,projectTotal:r.projectTotal,matchText:r.matchText,amountBasis:r.amountBasis,publishedOn:r.publishedOn,awardedOn:r.awardedOn,observedOn:r.observedOn,sourceUrl:r.sourceUrl,excerpt:r.excerpt,duplicateOf:r.duplicateOf,supersedes:r.supersedes};
}
export function retainedFederalRecipientCounty(o:OtherFundingObservation|undefined,state:string,countyState:ReadonlyMap<string,string>,countyNames:Record<string,string>):string|undefined{
 if(o?.kind!=='federal-contract'||o.state!==state)return undefined;
 const c=o.record.county;
 return /^\d{5}$/.test(c)&&countyState.get(c)===state&&Object.hasOwn(countyNames,c)?c:undefined;
}
