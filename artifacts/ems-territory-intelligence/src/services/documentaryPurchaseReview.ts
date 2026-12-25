import type {ProviderEvidence, ProviderEvidenceSource, ProviderFundingEvidence} from '../data/providerProfileEvidence';
import {providerEquipmentReferenceRows} from './equipmentSourceRecovery';
import {portfolioDocumentaryPurchasingRecords, type DocumentaryPurchasingRecord} from './portfolioEquipmentPriority';

export type DocumentPurchaseReview = {
  key:string; title:string; status:string; date:string; source:ProviderEvidenceSource;
  recipient?:string; supplier?:string; award?:string; amount?:number; amountBasis:string;
  products:string[]; question:string; request:string;
};

function usableFunding(row:ProviderFundingEvidence, providerKey:string) {
  const detail=row.federalAwardDetail, origin=row.equipmentSource;
  if (row.supersededBy?.length || /\b(held|conflict|disputed|unmatched|ambiguous)\b/i.test(row.fundingStatus??'')) return false;
  if (origin?.field==='stateEmsObservation.purpose' || row.identityReview) {
    const review=row.identityReview;
    if (!review || review.providerKey!==providerKey || review.recordId!==row.evidenceId ||
        origin?.recordId!==review.recordId) return false;
  }
  // A contract description can only describe the previously verified contractor.
  // A held conflict or an independent county record has no such binding.
  if (origin?.role==='contract-recipient' || detail) {
    if (!detail || detail.relationship!=='contract-recipient' || origin?.role!=='contract-recipient' ||
        detail.retainedSourceId!==origin.recordId || origin.recordId!=='usaspending:'+detail.id) return false;
  }
  for (const grant of [row.federalGrantDetail,row.federalGrantArchive]) {
    if (grant && (grant.awardNumber!==row.awardCode || grant.femaSourceUrl!==row.source.url)) return false;
  }
  return true;
}

function followUp(group:DocumentaryPurchasingRecord, product:string, ancillary:boolean) {
  const row=group.record;
  if (group.kind==='funding' && group.record.equipmentSource?.role==='contract-recipient')
    return {question:'Who owns the equipment and who manages the '+product+' work under this contract?',
      request:'Scope of work and the customer’s equipment schedule'};
  if (row.status==='De-obligation')
    return {question:'Did the funding reduction change the '+product+' scope?',request:'Revised award and final approved items'};
  if (row.status==='Requested')
    return {question:'What did the reviewer decide on the '+product+' request?',request:'Decision letter and approved specifications'};
  if (row.status==='Reported expenditure')
    return {question:'Which '+product+' items or services, if any, do the invoices show for this period?',request:'Itemized invoice and acceptance record for this period'};
  if (group.kind==='procurement') {
    const end=group.record.endsOn;
    return row.status==='Approved'
      ? {question:'Did the '+product+' authorization lead to a signed order?',request:'Executed order and delivery terms'}
      : {question:'What '+product+' orders were placed under this agreement, if any?',
         request:'Release orders and receiving reports'+(end?' for the term ending '+end:'')};
  }
  if (row.status==='Approved')
    return {question:'Which approvals would move the '+product+' budget to a signed order?',request:'Budget release and signed order, if issued'};
  if (ancillary)
    return {question:'Which '+product+' costs cover supplies or service, and which cover devices?',request:'Itemized scope and covered equipment list'};
  if (group.kind==='funding' && group.record.fundingStatus==='Partial')
    return {question:'Which '+product+' items did the partial award cover, and who approved any local match?',
      request:'Final award schedule, local match approval and purchase order, if issued'};
  return {question:'Did the '+product+' award lead to an order? If so, who signed it and which site received it?',request:'Purchase order and receiving log by site'};
}

/** Call preparation for profiles whose only equipment evidence is document text.
 * Read existing source bindings only. Never sum amounts or assign quantities. */
export function providerDocumentPurchaseReview(evidence:ProviderEvidence|undefined):DocumentPurchaseReview[] {
  if (!evidence?.registryKey?.trim() || evidence.equipment?.length) return [];
  const refs=providerEquipmentReferenceRows(evidence);
  if (!refs.length) return [];
  const groups=portfolioDocumentaryPurchasingRecords(evidence);
  const result:DocumentPurchaseReview[]=[];
  for (const group of groups) {
    const row=group.record;
    const funding=group.kind==='funding'?group.record:undefined;
    const procurement=group.kind==='procurement'?group.record:undefined;
    if (funding && !usableFunding(funding,evidence.registryKey)) continue;
    // Chicago's contract ceiling occurs in funding and procurement. Keep one
    // exact transaction/stage, preserving its separate dated payment reports.
    if (funding?.transactionId?.trim() && groups.some(g=>g.kind==='procurement' &&
        g.record.transactionId===funding.transactionId && g.record.status===funding.status &&
        g.record.amount===funding.amount)) continue;
    const mentions=group.referenceIndexes.map(i=>refs[i]);
    const products=[...new Set(mentions.filter(m=>m.model || !mentions.some(n=>n.family===m.family && n.model)).map(m=>m.model??({
      aed:'AED',monitor:'cardiac monitor',cpr:'mechanical CPR',ventilator:'ventilator',
    })[m.family]))];
    const prompts=followUp(group,products.join(' / '),mentions.every(m=>m.context!=='equipment reference'));
    const contractor=funding?.federalAwardDetail;
    const scope=contractor?['Federal contract amount',contractor.fields.awardingOffice,contractor.fields.description].filter(Boolean).join(' · '):undefined;
    const label=contractor?'Contract recipient only':funding?.evidenceType==='fema-public-assistance'?'Assistance applicant':undefined;
    result.push({
      key:group.kind+':'+group.sourceIndex, title:row.title, source:row.source,
      status:[row.status,funding?.fundingStatus,label].filter(Boolean).join(' · '),
      date:procurement?.eventDate??funding?.awardedOn??funding?.awardCycle??
        (funding?.fiscalYear?'FY'+funding.fiscalYear:row.source.date),
      recipient:contractor && typeof contractor.fields.recipientName==='string'?contractor.fields.recipientName:funding?.recipient,
      supplier:procurement?.supplier, award:funding?.awardCode??contractor?.id??funding?.rowId??row.transactionId,
      amount:row.amount, amountBasis:row.amountBasis??scope??funding?.basis??'',
      products, ...prompts,
    });
  }
  return result;
}
