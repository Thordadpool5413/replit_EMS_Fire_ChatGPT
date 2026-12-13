import type {EquipmentCategory,ProviderEvidence,ProviderEvidenceSource} from '../data/providerProfileEvidence';
import type {AuthorityLink} from './procurementAuthorityInventory';
import {municipalBeneficiaryReviews} from './municipalBeneficiaryEvidence';
export type CommercialPartyRole='legal-grant-recipient'|'assistance-applicant'|'contract-recipient'|'reported-parent'|'named-supplier'|'reported-owner'|'reported-allocation-destination'|'historically-reported-end-user'|'named-intended-beneficiary'|'historical-authority-role'|'corroborated-program-beneficiary';
export type CommercialParty={role:CommercialPartyRole;name:string;recordId:string;projectId?:string;category?:EquipmentCategory;source:ProviderEvidenceSource;basis:string;relationship:'source-reported'|'exact-project'|'program-context';currentAuthorityVerified:false;currentEndUserVerified:false};
const safe=(url:string)=>{try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}};
const mesaSource='https://apps.mesaaz.gov/meetingarchive/ArchiveDocuments/ClerkDetailedMinutes/August%2017,%202026%20RGL.pdf';
export function commercialPartyEvidence(evidence:ProviderEvidence|undefined,authorities:readonly AuthorityLink[]=[]):CommercialParty[]{
 if(!evidence)return [];
 const rows:CommercialParty[]=[];
 type Input=Omit<CommercialParty,'currentAuthorityVerified'|'currentEndUserVerified'>;
 const push=(r:Input)=>{if(r.name.trim()&&r.recordId.trim()&&safe(r.source.url))rows.push({...r,currentAuthorityVerified:false,currentEndUserVerified:false});};
 for(const f of evidence.funding??[]){
  const id=f.evidenceId??f.equipmentSource?.recordId;
  if(id&&f.recipient&&(f.evidenceType||f.equipmentSource?.role==='grant-recipient'))push({role:f.evidenceType==='fema-public-assistance'?'assistance-applicant':'legal-grant-recipient',name:f.recipient,recordId:id,source:f.source,relationship:'source-reported',basis:'Original named award recipient or applicant, not actual equipment user or authority.'});
  if(f.federalGrantDetail){
   const d=f.federalGrantDetail,source={label:'USAspending original grant detail',date:d.observedOn,url:d.sourceUrl};
   push({role:'legal-grant-recipient',name:d.recipient,recordId:d.id,source,relationship:'source-reported',basis:'Legal grant recipient; no end-user allocation inferred.'});
   if(d.parentRecipient)push({role:'reported-parent',name:d.parentRecipient,recordId:d.id,source,relationship:'source-reported',basis:'Source-reported parent, not verified purchasing authority.'});
  }
  if(f.federalGrantArchive){
   const a=f.federalGrantArchive;
   for(const r of a.rows){
    const source={label:'USAspending annual assistance archive · '+a.archive.member+' · record '+r.sourceRow,date:r.values.action_date||a.archive.publishedOn,url:a.archive.url};
    push({role:'legal-grant-recipient',name:r.values.recipient_name,recordId:r.nativeObservationKey,source,relationship:'source-reported',basis:'Original recipient UEI '+r.values.recipient_uei+'; not verified end user.'});
    if(r.values.recipient_parent_name)push({role:'reported-parent',name:r.values.recipient_parent_name,recordId:r.nativeObservationKey,source,relationship:'source-reported',basis:'Parent as reported in this native action; no delegated authority inferred.'});
   }
   for(const review of municipalBeneficiaryReviews(a.rows))for(const party of review.reportedBeneficiaries)push({role:'corroborated-program-beneficiary',name:party.name,recordId:review.nativeTransactionKey,source:{label:'Retained municipal corroboration',date:'2026-12-08',url:review.decisionSources[0]},relationship:'program-context',basis:party.role+'; '+review.matchBasis+' '+review.purpose+' Exact award allocation, provider assignment and current opportunity are not established.'});
  }
  if(f.federalAwardDetail){
   const d=f.federalAwardDetail,source={label:'USAspending original contract detail',date:d.observedOn,url:d.sourceUrl};
   if(typeof d.fields.recipientName==='string')push({role:'contract-recipient',name:d.fields.recipientName,recordId:d.id,source,relationship:'source-reported',basis:'Legal contractor; neither recipient address nor performance geography establishes the equipment end user.'});
   if(typeof d.fields.parentRecipientName==='string')push({role:'reported-parent',name:d.fields.parentRecipientName,recordId:d.id,source,relationship:'source-reported',basis:'Reported contractor parent only.'});
  }
 }
 for(const e of evidence.equipment??[]){
  const project=e.assetContext?.capitalProject,exact=project?.relationship==='exact-project',recordId=exact?project.sourceRecordId: e.source.url+'|'+e.source.date+'|'+e.category+'|'+(e.model??'');
  const base={recordId,category:e.category,projectId:exact?project.projectId:undefined,source:e.source,relationship:exact?'exact-project' as const:'source-reported' as const};
  if(e.supplier)push({...base,role:'named-supplier',name:e.supplier,basis:'Named supplier in '+e.status+' record; not an end user, necessarily manufacturer or proof of delivery.'});
  if(e.owner)push({...base,role:'reported-owner',name:e.owner,basis:'Owner as reported in dated equipment record; current custody and operating use require confirmation.'});
  for(const a of e.assetContext?.allocations??[])push({...base,role:'reported-allocation-destination',name:a.label,basis:a.kind+'; '+e.status+'; '+(e.assetContext?.quantityBasis??'unresolved')+'. Allocation destination is not necessarily operating ownership or current inventory.'});
  // Source-specific historic receipt/use reviews. Do not derive an end user
  // from the account association, a public site, a proposed allocation or an owner.
  const allocated=e.assetContext?.events?.some(x=>x.kind==='allocated');
  const allocations=e.assetContext?.allocations??[];
  if(evidence.registryKey==='FDID:MA:23052'&&e.category==='aed'&&e.model==='LIFEPAK 1000'&&e.status==='Documented historically'&&e.source.url==='https://www.carverma.gov/sites/g/files/vyhlif4221/f/news/2025_february_final_rs.pdf'&&e.source.date==='2025-02'&&allocated&&allocations.some(a=>a.kind==='department'&&a.label==='Carver Fire Department'&&a.quantity===4)){
   push({...base,role:'historically-reported-end-user',name:'Carver Fire Department',basis:'Town reported distribution of four devices to the department on 2024-01-24. Remaining townwide devices not attributed; current count and ownership unverified.'});
  }
  if(evidence.registryKey==='FDID:FL:19112'&&e.category==='aed'&&e.brand==='LIFEPAK'&&e.status==='Documented historically'&&e.source.url==='https://fliphtml5.com/bhgkk/zbdi/Beachcomber,_October_2020/26/'&&e.source.date==='2020-10-12'&&allocated&&allocations.some(a=>a.kind==='apparatus-group'&&a.label==='Every apparatus at the time')){
   push({...base,role:'historically-reported-end-user',name:'Melbourne Beach Volunteer Fire Department',basis:'Town newsletter reported four acquired AEDs deployed on department apparatus in 2020. Exact apparatus IDs and current inventory remain unverified.'});
  }
  if(evidence.registryKey==='FDID:IL:MK332'&&e.category==='monitor'&&e.owner==='Town of Normal'&&e.status==='In service reported'&&e.assetContext?.quantityBasis==='dated-inventory'&&e.source.url==='https://www.normalil.gov/Archive/ViewFile/Item/4597'&&e.source.date==='2023-03-20'&&allocations.some(a=>a.kind==='apparatus-group'&&a.label==='Ambulances and paramedic-staffed engines')){
   push({...base,role:'historically-reported-end-user',name:'Normal Fire Department',basis:'Town staff report described seven monitors in service on department response apparatus in March 2023. Distinct from town ownership and later purchase authorization; current inventory unverified.'});
  }
  // The retained Mesa council item expressly names the department and supplier.
  // This binds the local award, NOT the separately corroborated federal grant.
  if(evidence.registryKey==='FDID:AZ:08183'&&e.category==='cpr'&&exact&&project.projectId==='mesa-council-26-0725'&&project.sourceRecordId==='26-0725'&&project.scopeId==='mesa-26-0725-cpr-package'&&e.source.url===mesaSource&&e.source.date==='2026-08-17'&&project.stage==='award'&&e.status==='Purchase approved'){
   push({...base,role:'named-intended-beneficiary',name:'Mesa Fire and Medical Department',basis:'Named department in approved mechanical CPR council award. Exact federal grant link, execution, delivery, quantity and current use remain unverified.'});
  }
 }
 for(const p of evidence.procurement??[])if(p.supplier)push({role:'named-supplier',name:p.supplier,recordId:p.evidenceId,projectId:p.transactionId,source:p.source,relationship:'source-reported',basis:'Named supplier in '+p.status+' transaction; not a current end-user relationship.'});
 for(const a of authorities)push({role:'historical-authority-role',name:a.name,recordId:a.recordId,projectId:a.projectId,source:a.source,relationship:'exact-project',basis:a.role+' · '+a.basis+' Current delegation not verified.'});
 return [...new Map(rows.map(r=>[JSON.stringify([r.role,r.name,r.recordId,r.category,r.projectId,r.source.url,r.source.date]),r])).values()];
}
export function commercialPartyText(r:CommercialParty){
 return [r.role.replaceAll('-',' ')+': '+r.name,r.category,r.projectId??r.recordId,r.relationship,r.basis,'Current end user and delegated purchasing authority not established by this relationship.'].filter(Boolean).join(' · ');
}
