import type {ProviderEvidence,ProviderFundingEvidence} from '../data/providerProfileEvidence';

export function grantQuestion(purpose:string){
 if(/\b(?:CPR|resuscitation)\b.*\bkits?\b/i.test(purpose))return 'Who received the training kits and how was participation tracked?';
 if(/\b(?:stretchers?|cot|gurney|power[ -]?(?:pro|load)|stair[ -]?(?:chair|pro))\b/i.test(purpose))return 'Which units received the equipment? Confirm the final model, mounting system and service agreement with fleet operations.';
 if(/\b(?:ambulances?|vehicles?)\b/i.test(purpose))return 'Which vehicles entered service? Check each vehicle’s monitor, AED and CPR equipment separately.';
 if(/\b(?:LIFE[ -]?PA[C]?K\d*|ZOLL|LUCAS|AEDs?|monitors?|ventilators?|AutoPulse|defibrillators?)\b/i.test(purpose))return 'What was ordered and delivered? Ask for the model, quantity, station assignments and warranty dates.';
 return 'What did the final order cover? Confirm the purchaser, actual spend and delivery date.';
}

// Group by original item, never by grant program or amount. Keep disputed
// duplicate rows out of this summary. The funding ledger retains the sources.
export function stateGrantReview(evidence?:ProviderEvidence){
 const groups=new Map<string,ProviderFundingEvidence[]>();
 for(const row of evidence?.funding??[]){
  const id=row.evidenceId;
  if(!id)continue;
  const group=groups.get(id)??[];
  group.push(row);
  groups.set(id,group);
 }
 return [...groups].flatMap(([id,rows])=>{
  const row=rows[0],source=row.equipmentSource,review=row.identityReview;
  if(rows.length!==1||row.status!=='Awarded'||row.supersededBy?.length||
   source?.field!=='stateEmsObservation.purpose'||source.role!=='grant-recipient'||
   !source.text.trim()||source.recordId!==id||!review||review.recordId!==id||
   review.providerKey!==evidence?.registryKey||!row.recipient||
   !row.documentId||!row.rowId||row.documentId+':'+row.rowId!==id)return [];
  return [{id,row,purpose:source.text,question:grantQuestion(source.text)}];
 });
}
