import type {EquipmentAssetAllocation,EquipmentAssetScope,EquipmentQuantityBasis,ProviderEquipmentEvidence,ProviderEvidence,ProviderStation,ProviderEvidenceSource} from '../data/providerProfileEvidence';

export const assetScopeLabels:Record<EquipmentAssetScope,string>={
 'response-fleet':'Response fleet','public-access':'Public access program','municipal-mixed':'Mixed municipal program',
 'department-allocation':'Department allocation','leased-assets':'Leased / right-to-use assets','maintenance-scope':'Maintenance / covered fleet','unresolved':'Asset scope unreported'
};
export const quantityBasisLabels:Record<EquipmentQuantityBasis,string>={
 'dated-inventory':'Dated reported inventory','purchase':'Purchase quantity','authorized':'Authorized quantity','requested':'Requested quantity',
 'service-covered':'Service coverage quantity','allocation':'Reported allocation','ordered-bundles':'Ordered bundles','leased-units':'Leased units','replacement':'Reported replacement quantity','unresolved':'Quantity basis unverified'
};
export function equipmentQuantityBasis(row:ProviderEquipmentEvidence):EquipmentQuantityBasis{
 if(row.assetContext)return row.assetContext.quantityBasis;
 // Without a row-level review, a historical record has no exact quantity grain.
 if(row.status==='Proposed purchase')return 'requested';
 if(row.status==='Purchase approved')return 'authorized';
 return 'unresolved';
}
export function equipmentQuantityLabel(row:ProviderEquipmentEvidence){
 if(row.quantity===undefined)return undefined;
 return row.quantity.toLocaleString('en-US')+' · '+quantityBasisLabels[equipmentQuantityBasis(row)];
}
export function equipmentAssetScope(row:ProviderEquipmentEvidence){return row.assetContext?.scope??'unresolved';}
export function assetLifecycleObservations(evidence:ProviderEvidence|undefined){
 return (evidence?.equipment??[]).map((row,index)=>({row,index,scope:equipmentAssetScope(row),quantityBasis:equipmentQuantityBasis(row),events:row.assetContext?.events??[],allocations:row.assetContext?.allocations??[]}));
}
/** Only an exact explicitly cited directory relationship can attach an allocation
 * to a station. No proximity, apparatus-number, name or current-station guess. */
export function stationAllocationMatches(a:EquipmentAssetAllocation,station:ProviderStation,source:ProviderEvidenceSource,directories:NonNullable<ProviderEvidence['stationDirectories']>){
 if(a.kind!=='station'||!a.stationNumber||!a.stationAddress||!a.stationDirectoryUrl)return false;
 if(a.stationDirectoryUrl!==source.url||a.stationNumber!==station.number||a.stationAddress!==station.address)return false;
 return directories.flatMap(d=>d.source.url===a.stationDirectoryUrl?d.stations.filter(s=>s.number===a.stationNumber&&s.address===a.stationAddress):[]).length===1;
}
/** Counts of evidence-bearing providers, never summed device quantities. */
export function assetEvidenceFlags(rows:readonly ProviderEquipmentEvidence[]){
 const inventory=rows.filter(r=>equipmentQuantityBasis(r)==='dated-inventory'||r.status==='In service reported'&&r.assetContext?.quantityBasis==='allocation');
 return {
  responseFleetInventory:inventory.some(r=>equipmentAssetScope(r)==='response-fleet'),
  publicAccessInventory:inventory.some(r=>equipmentAssetScope(r)==='public-access'),
  mixedMunicipalInventory:inventory.some(r=>equipmentAssetScope(r)==='municipal-mixed'),
  datedReceipt:rows.some(r=>r.assetContext?.events?.some(e=>e.kind==='received')),
  namedApparatus:rows.some(r=>r.assetContext?.allocations?.some(a=>a.kind==='apparatus')),
  namedPublicSite:rows.some(r=>r.assetContext?.allocations?.some(a=>a.kind==='public-site')),
  serviceDate:rows.some(r=>!!r.serviceEnds||!!r.warrantyEnds),
  manufacturerLifecycleReference:rows.some(r=>!!manufacturerLifecycleContext(r)),
  datedAcquisition:rows.some(r=>!!(r.acquiredOn||r.lastPurchasedOn)),
  datedWarrantyEnd:rows.some(r=>!!r.warrantyEnds),
  datedServiceEnd:rows.some(r=>!!r.serviceEnds),
  documentedReplacementProposal:rows.some(r=>r.assetContext?.events?.some(e=>e.kind==='replacement-proposed')),
  documentedReplacementAuthorization:rows.some(r=>r.assetContext?.events?.some(e=>e.kind==='replacement-authorized')),
  historicalReplacement:rows.some(r=>r.assetContext?.events?.some(e=>e.kind==='replacement-reported')),
  reviewedScope:rows.some(r=>!!r.assetContext&&r.assetContext.scope!=='unresolved'),
 };
}

/** Documentary signals are not a live pipeline. Do not infer dates, age or intent
 * from equipment model introductions, generic ownership, awards or maintenance. */
export function replacementEvidence(row:ProviderEquipmentEvidence){
 const events=row.assetContext?.events??[];
 const replacementEvents=events.filter(e=>e.kind==='replacement-proposed'||e.kind==='replacement-authorized'||e.kind==='replacement-reported');
 const dates=[{label:'Acquisition reported',date:row.acquiredOn},{label:'Purchase reported',date:row.lastPurchasedOn},{label:'Warranty end reported',date:row.warrantyEnds},{label:'Service end reported',date:row.serviceEnds}].filter((d):d is {label:string;date:string}=>!!d.date);
 const signals=replacementEvents.map(e=>({label:e.kind==='replacement-authorized'?'Replacement authorization documented':e.kind==='replacement-proposed'?'Replacement proposal documented':'Replacement reported historically',date:e.date,note:e.note}));
 return {dates,signals,serviceTerm:row.assetContext?.serviceTerm,hasDocumentedPlan:replacementEvents.some(e=>e.kind==='replacement-proposed'||e.kind==='replacement-authorized'),currentOpportunityVerified:false as const};
}

/** Historical manufacturer notice is model context, not an observation of a
 * provider's device age, warranty, part number or current support eligibility. */
export function manufacturerLifecycleContext(row:ProviderEquipmentEvidence){
 const manufacturer=(row.manufacturer??row.brand??'').trim().toLowerCase();
 const model=(row.model??'').trim().toLowerCase();
 if(!['stryker','physio-control'].includes(manufacturer)||!/^lifepak 15(?: v[124])?$/.test(model))return undefined;
 return {
  manufacturer:'Stryker', model:'LIFEPAK 15', publicationDate:'2020-06',
  expectedLifeYears:8, ageBasis:'Manufacture date, not purchase date',
  detail:'June 2020 notice describes an eight-year expected life and parts-dependent service limitations for part numbers beginning V15-2. V15-5 and V15-7 were excluded from those limitations.',
  limitation:'Exact part number, manufacture date, latest manufacturer terms and current asset status require confirmation. No device expiration, present service eligibility or replacement date inferred.',
  sourceUrl:'https://www.stryker.com/content/dam/stryker/ems/resources/customer-letters/lifepak_15_v1-v2_service-disc-cust-ltr.pdf'
 };
}
