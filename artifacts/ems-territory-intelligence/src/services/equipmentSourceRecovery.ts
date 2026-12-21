import type {FederalGrantDetail} from './retainedFederalGrantDetail';
import type {FederalGrantArchiveGroup} from './retainedFederalGrantArchive';
import type {RetainedFederalAwardDetail,FederalCountyConflict,AnnualContractObservation} from './retainedFederalAwardDetail';
/** Recover only explicit equipment references from retained text.
 * A text reference is never a purchase, installed inventory or a device allocation. */
export type EquipmentReferenceFamily='aed'|'monitor'|'cpr'|'ventilator';
type Rule={family:EquipmentReferenceFamily;model?:string;manufacturer?:string;pattern:RegExp};
const rules:Rule[]=[
 {family:'aed',manufacturer:'ZOLL',model:'AED Plus',pattern:/\b(?:ZOLL\s+)?AED\s+Plus\b/gi},
 {family:'aed',manufacturer:'ZOLL',model:'AED Pro',pattern:/\b(?:ZOLL\s+)?AED\s+Pro\b/gi},
 {family:'aed',manufacturer:'ZOLL',model:'AED 3',pattern:/\bZOLL\s+AED\s*3\b/gi},
 {family:'aed',manufacturer:'Stryker / Physio-Control',model:'LIFEPAK 1000',pattern:/\bLIFEPAK[\s-]*1000\b/gi},
 {family:'aed',manufacturer:'Stryker / Physio-Control',model:'LIFEPAK CR2',pattern:/\bLIFEPAK[\s-]*CR2\b/gi},
 {family:'aed',manufacturer:'Stryker / Physio-Control',model:'LIFEPAK CR Plus',pattern:/\bLIFEPAK[\s-]*CR\s+Plus\b/gi},
 {family:'aed',manufacturer:'Philips',model:'HeartStart FRx',pattern:/\b(?:Philips\s+)?HeartStart\s+FRx\b/gi},
 {family:'aed',manufacturer:'Philips',model:'HeartStart FR3',pattern:/\b(?:Philips\s+)?HeartStart\s+FR3\b/gi},
 {family:'aed',manufacturer:'Philips',model:'HeartStart OnSite',pattern:/\b(?:Philips\s+)?HeartStart\s+OnSite\b/gi},
 {family:'aed',manufacturer:'Cardiac Science',model:'Powerheart G5',pattern:/\bPowerheart\s+G5\b/gi},
 {family:'aed',manufacturer:'Cardiac Science',model:'Powerheart G3',pattern:/\bPowerheart\s+G3\b/gi},
 {family:'monitor',manufacturer:'ZOLL',model:'X Series Advanced',pattern:/\bZOLL\s+X\s+Series\s+Advanced\b/gi},
 {family:'monitor',manufacturer:'ZOLL',model:'X Series',pattern:/\bZOLL\s+X[\s-]+Series\b/gi},
 {family:'monitor',manufacturer:'ZOLL',model:'R Series',pattern:/\bZOLL\s+R\s+Series\b/gi},
 {family:'monitor',manufacturer:'ZOLL',model:'Zenix',pattern:/\bZOLL\s+Zenix\b/gi},
 {family:'monitor',manufacturer:'Stryker / Physio-Control',model:'LIFEPAK 15',pattern:/\bLIFEPAK[\s-]*15\b/gi},
 {family:'monitor',manufacturer:'Stryker / Physio-Control',model:'LIFEPAK 35',pattern:/\b(?:(?:Stryker|Physio-Control)\s+)?LIFE[\s-]*PA(?:C)?K[\s-]*35s?\b/gi},
 {family:'monitor',manufacturer:'Stryker / Physio-Control',model:'LIFEPAK 12',pattern:/\bLIFEPAK[\s-]*12\b/gi},
 {family:'monitor',manufacturer:'Philips',model:'HeartStart MRx',pattern:/\b(?:Philips\s+)?HeartStart\s+MRx\b/gi},
 {family:'monitor',manufacturer:'Philips',model:'Tempus Pro',pattern:/\b(?:Philips\s+)?Tempus\s+Pro\b/gi},
 {family:'cpr',manufacturer:'ZOLL',model:'AutoPulse NXT',pattern:/\b(?:ZOLL\s+)?AutoPulse\s+NXT\b/gi},
 {family:'cpr',manufacturer:'ZOLL',model:'AutoPulse',pattern:/\b(?:ZOLL\s+)?AutoPulse\b/gi},
 {family:'cpr',manufacturer:'Stryker',model:'LUCAS 3',pattern:/\b(?:Stryker\s+)?LUCAS[\s-]*3\b/gi},
 {family:'cpr',manufacturer:'Stryker',model:'LUCAS 2',pattern:/\b(?:Stryker\s+)?LUCAS[\s-]*2\b/gi},
 {family:'ventilator',manufacturer:'ZOLL',model:'Z Vent',pattern:/\b(?:ZOLL\s+)?Z[\s-]+Vent\b/gi},
 {family:'ventilator',manufacturer:'Hamilton Medical',model:'HAMILTON-T1',pattern:/\bHamilton[\s-]*T1\b/gi},
 {family:'ventilator',manufacturer:'Dräger',model:'Oxylog',pattern:/\b(?:Dr[aä]ger\s+)?Oxylog\b/gi},
 {family:'ventilator',manufacturer:'WEINMANN',model:'MEDUMAT',pattern:/\b(?:WEINMANN\s+)?MEDUMAT\b/gi},
 {family:'ventilator',manufacturer:'Hamilton Medical',pattern:/\bHamilton(?:\s+Medical)?\s+(?:transport\s+)?ventilators?\b/gi},
 {family:'ventilator',manufacturer:'ZOLL',pattern:/\bZOLL\s+(?:transport\s+)?ventilators?\b/gi},
 {family:'aed',manufacturer:'ZOLL',pattern:/\bZOLL\s+AEDs?\b/gi},
 {family:'aed',manufacturer:'Philips',pattern:/\bPhilips\s+AEDs?\b/gi},
 {family:'aed',manufacturer:'Stryker',pattern:/\bStryker\s+AEDs?\b/gi},
 {family:'monitor',manufacturer:'ZOLL',pattern:/\bZOLL\s+(?:cardiac\s+)?monitors?(?:\s*[/ -]\s*defibrillators?)?\b/gi},
 {family:'aed',manufacturer:'Stryker / Physio-Control',pattern:/\bLIFEPAK\s+AEDs?\b/gi},
 {family:'aed',pattern:/\b(?:automated external defibrillators?|automatic external defibrillators?|AEDs?)\b/gi},
 {family:'monitor',pattern:/\b(?:cardiac monitors?(?:\s*[/ -]\s*defibrillators?)?|monitor[\s/-]+defibrillators?|manual defibrillators?)\b/gi},
 {family:'cpr',manufacturer:'Stryker',pattern:/\b(?:Stryker\s+)?LUCAS\s+(?:devices?|chest compression systems?)\b/gi},
 {family:'cpr',pattern:/\b(?:mechanical CPR(?:\s+devices?)?|mechanical chest compression(?:\s+devices?)?)\b/gi},
 {family:'ventilator',pattern:/\b(?:(?:transport|mechanical|portable)\s+)?ventilators?\b/gi},
];
export type EquipmentTextMention={
 family:EquipmentReferenceFamily;matchedText:string;start:number;end:number;
 manufacturer?:string;model?:string;context:'equipment reference'|'accessory, service or program reference';
 quantity?:number;quantityText?:string;quantityPosition?:'before'|'after';
};
export function equipmentTextMentions(value:string|null|undefined):EquipmentTextMention[]{
 const text=value??'',hits:EquipmentTextMention[]=[];
 for(const rule of rules){
  for(const m of text.matchAll(rule.pattern)){
   const start=m.index!,end=start+m[0].length;
   if(hits.some(h=>start<h.end&&end>h.start))continue;
   // Long designation followed by its parenthesized abbreviation is one mention.
   if(/^AEDs?$/i.test(m[0])&&hits.some(h=>h.family==='aed'&&/defibrillator/i.test(h.matchedText)&&/^\s*\(\s*$/.test(text.slice(h.end,start))&&/^\s*\)/.test(text.slice(end))))continue;
   const before=text.slice(Math.max(0,start-60),start),after=text.slice(end,end+55);
   const ancillary=/\b(?:pads?|electrodes?|batter(?:y|ies)|cabinets?|cases?|cables?|accessor(?:y|ies)|trainers?|training|maintenance|service|repair|warranty|program|supplies|consumables|parts)\s+(?:for\s+)?(?:the\s+)?$/i.test(before)||
    /^\s*(?:\(\s*AEDs?\s*\)\s*)?(?:['’]s\s*)?(?:management\s+program|pads?|electrodes?|batter(?:y|ies)|cabinets?|cases?|cables?|accessor(?:y|ies)|trainers?|training|maintenance|service|repair|warranty|program|supplies|consumables|parts)\b/i.test(after)||
    /^\s+(?:(?:lithium|rechargeable|non-rechargeable|disposable|replacement|spare|adult|pediatric|\d{1,2}[- ]year)\s+){1,4}(?:pads?|electrodes?|batter(?:y|ies)|cabinets?|cases?|cables?|accessor(?:y|ies)|parts)\b/i.test(after);
   // A narrow literal count directly before the named item. No amounts,
   // model numbers, inferred fleet counts, or sums across text fields.
   const q=ancillary?null:before.match(/(?:^|\s)(?:\(([1-9]\d{0,2})\)|([1-9]\d{0,2}))\s+(?:x\s+)?$/i);
   // The Idaho source reports quantities as AED (4) / LIFEPAK 15 (2).
   // A conflicting prefix/suffix is withheld, not resolved by precedence.
   const suffix=ancillary?null:after.match(/^\s*\(([1-9]\d{0,2})\)(?=\s*(?:$|[;,.)]))/i);
   const prefix=q?.[1]??q?.[2];
   const quantityText=prefix&&suffix&&prefix!==suffix[1]?undefined:prefix??suffix?.[1];
   hits.push({family:rule.family,matchedText:m[0],start,end,
    ...(rule.manufacturer?{manufacturer:rule.manufacturer}:{}),...(rule.model?{model:rule.model}:{}),
    context:ancillary?'accessory, service or program reference':'equipment reference',
    ...(quantityText?{quantity:Number(quantityText),quantityText,quantityPosition:prefix?'before':'after'}:{})});
  }
 }
 return hits.sort((a,b)=>a.start-b.start||a.end-b.end);
}
export type RetainedEquipmentReferences={sourceField:string;mentions:EquipmentTextMention[]};
export function recoverEquipmentReferences(sourceField:string,value:string|null|undefined):RetainedEquipmentReferences|undefined{
 const mentions=equipmentTextMentions(value);
 return mentions.length?{sourceField,mentions}:undefined;
}

/** Already reconciled document text, never a projected installed asset. */
export type ProviderEquipmentReferenceEntry={
 key:string;title:string;status:string;source:import('../data/providerProfileEvidence').ProviderEvidenceSource;
 reference:RetainedEquipmentReferences;originalText:string;recordId?:string;role:string;
 contractStartsOn?:string;contractEndsOn?:string;
};
/** Preserve exact original narrative fields and native source record identity.
 * Repeated award and action descriptions are not additive equipment quantities. */
type NarrativeInput={recordId:string;field:string;text:string|null|undefined;role:'grant-recipient'|'contract-recipient';title:string;status:string;source:ProviderEquipmentReferenceEntry['source']};
function narrative(input:NarrativeInput):ProviderEquipmentReferenceEntry[]{
 const reference=recoverEquipmentReferences(input.field,input.text);
 if(!reference||!input.text)return [];
 return [{key:input.recordId+':'+input.field,recordId:input.recordId,role:input.role,title:input.title,status:input.status,source:input.source,reference,originalText:input.text}];
}
export function federalGrantEquipmentNarratives(detail?:FederalGrantDetail,archive?:FederalGrantArchiveGroup){
 const out:ProviderEquipmentReferenceEntry[]=[];
 if(detail)out.push(...narrative({recordId:detail.id,field:'federalGrantDetail.description',text:detail.description,role:'grant-recipient',title:'Federal grant '+detail.awardNumber,status:'Retained grant description',source:{label:'USAspending grant detail',date:detail.observedOn,url:detail.sourceUrl}}));
 if(archive)for(const row of archive.rows)for(const field of ['transaction_description','prime_award_base_transaction_description'] as const){
  out.push(...narrative({recordId:row.nativeObservationKey,field:'federalGrantArchive.rows[].values.'+field,text:row.values[field],role:'grant-recipient',title:'Federal grant '+archive.awardNumber+' / '+row.nativeObservationKey,status:'Retained grant transaction',source:{label:'USAspending official assistance archive · '+archive.archive.member+' · record '+row.sourceRow,date:row.values.action_date||archive.archive.publishedOn,url:archive.archive.url}}));
 }
 return out;
}
export function federalAnnualEquipmentNarratives(rows:readonly AnnualContractObservation[]|undefined,providerBound=false){
 return (rows??[]).filter(r=>!providerBound||r.recipientContext==='same_reported_name').flatMap(row=>narrative({recordId:row.nativeTransactionKey,field:'federalAwardDetail.annualObservations[].values.transaction_description',text:row.values.transaction_description,role:'contract-recipient',title:'Federal contract '+row.awardId+' / '+row.nativeTransactionKey,status:'Retained annual contract transaction',source:{label:'USAspending official contract archive · '+row.source.member+' · record '+row.source.csvLine,date:row.values.action_date||String(row.fiscalYear),url:row.source.fileUrl}}));
}
export function federalContractEquipmentNarratives(record:RetainedFederalAwardDetail,providerBound=false){
 const out=narrative({recordId:record.id,field:'federalAwardDetail.fields.description',text:typeof record.fields.description==='string'?record.fields.description:undefined,role:'contract-recipient',title:'Federal contract '+record.id,status:'Retained contract description',source:{label:'USAspending award detail',date:record.observedOn,url:record.sourceUrl}});
 const history=record.transactionHistory;
 if(history)for(const row of history.rows)out.push(...narrative({recordId:row.id,field:'federalAwardDetail.transactionHistory.rows[].description',text:row.description,role:'contract-recipient',title:'Federal contract '+record.id+' / '+row.id,status:'Retained contract action',source:{label:'USAspending contract action',date:row.actionDate,url:history.endpoint}}));
 return [...out,...federalAnnualEquipmentNarratives(record.annualObservations,providerBound)];
}
export function federalConflictEquipmentNarratives(record:FederalCountyConflict){
 return [...narrative({recordId:record.id,field:'heldFederalCountyConflict.description',text:record.description,role:'contract-recipient',title:'Federal contract '+record.id,status:'Held recipient county conflict',source:{label:'USAspending held award detail',date:record.observedOn,url:record.sourceUrl}}),...federalAnnualEquipmentNarratives(record.annualObservations)];
}
export function providerEquipmentTextReferences(evidence:import('../data/providerProfileEvidence').ProviderEvidence|undefined){
 const entries:ProviderEquipmentReferenceEntry[]=[];
 for(const [i,row] of (evidence?.funding??[]).entries()){
  const originalText=row.equipmentSource?.text??row.title;
  const ref=recoverEquipmentReferences(row.equipmentSource?.field??'funding.title',originalText);
  if(ref)entries.push({key:'funding:'+i,title:row.title,status:row.status,source:row.source,reference:ref,originalText,
    recordId:row.equipmentSource?.recordId??row.evidenceId,role:row.equipmentSource?.role??'provider-linked funding context'});
  entries.push(...federalGrantEquipmentNarratives(row.federalGrantDetail,row.federalGrantArchive).map(r=>({...r,key:'funding:'+i+':'+r.key})));
  if(row.federalAwardDetail)entries.push(...federalContractEquipmentNarratives(row.federalAwardDetail,true).map(r=>({...r,key:'funding:'+i+':'+r.key})));
 }
 for(const [i,row] of (evidence?.procurement??[]).entries()){
  for(const [field,value] of [['title',row.title],['details',row.details]] as const){
   const ref=recoverEquipmentReferences('procurement.'+field,value);
   if(ref)entries.push({key:'procurement:'+i+':'+field,title:row.title,status:row.status,source:row.source,reference:ref,originalText:value,
    recordId:row.evidenceId,role:'provider-linked procurement context',contractStartsOn:row.startsOn,contractEndsOn:row.endsOn});
  }
 }
 return entries;
}
/** Same document references for source context, profile research and geographic coverage.
 * Keep contract dates separate from asset dates; no summed quantities or fleet estimates. */
export function providerEquipmentReferenceRows(evidence:import('../data/providerProfileEvidence').ProviderEvidence|undefined){
 return providerEquipmentTextReferences(evidence).flatMap(entry=>entry.reference.mentions.map(mention=>({
  ...mention,sourceField:entry.reference.sourceField,originalText:entry.originalText,
  recordId:entry.recordId,role:entry.role,title:entry.title,status:entry.status,source:entry.source,
  contractStartsOn:entry.contractStartsOn,contractEndsOn:entry.contractEndsOn,
 })));
}
