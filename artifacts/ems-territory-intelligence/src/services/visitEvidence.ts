import type {AccountNote} from './accountResearch';
import type {ProviderEquipmentEvidence} from '../data/providerProfileEvidence';
import {assetScopeLabels,equipmentAssetScope,equipmentQuantityLabel} from './equipmentAssetLifecycle';

const clinical='Clinical performance', fleet='Installed equipment', buying='Purchasing history', timing='Replacement timing';
export function reviewSection(note: AccountNote) {
  const stage=note.label.split(' · ')[0];
  if (stage==='Historical cohort') {
    if (note.ref==='Cohorts 31') return [clinical,'City series · agency unspecified'];
    return [clinical,note.label.includes('Under age 18')?'Pediatric study · under 18':'Historical study · separate cohorts'];
  }
  if (stage==='CRM history') return [fleet,'CRM equipment · verify current assignment'];
  if (note.ref.startsWith('Clinical ')) {
    if (stage==='Operations') return [clinical,'Workload context · no outcome attribution'];
    if (stage.includes('case')) return [clinical,'Individual cases · no agency rate'];
    return [clinical,'Clinical program and review activity'];
  }
  if (!note.ref.startsWith('Purchasing ')) return ['Other','Review source'];
  if (/capital plan|budget request|upgrade plan|maintenance|service agreement/i.test(stage))
    return [timing,'Capital and service records · confirm replacement separately'];
  if (['In service','Installed','Inventory'].includes(stage)) return [fleet,'Historical deployment · verify today'];
  if (['Receipt confirmed','Delivered'].includes(stage)) return [buying,'Receiving records · check deployment'];
  if (['Acquired','Purchased','Reported purchase'].includes(stage)) return [buying,'Purchase records · check receipt'];
  return [buying,'Decisions and funding · check execution'];
}

export function reviewGroups(notes: readonly AccountNote[], section?:string) {
  const result=new Map<string, AccountNote[]>();
  for(const note of notes){
    const [topic,label]=reviewSection(note);
    if(section && section!==topic) continue;
    const list=result.get(label)??[];
    list.push(note);
    result.set(label,list);
  }
  return Array.from(result);
}

const join=(...parts:(string|undefined)[])=>parts.filter(Boolean).join(' · ');
export function deviceHistory(a:ProviderEquipmentEvidence,device:string){
  const context=a.assetContext;
  const scope=assetScopeLabels[equipmentAssetScope(a)];
  const identity=join(device,scope);
  const deployment:string[]=[],purchasing:string[]=[],dates:string[]=[];
  const qty=equipmentQuantityLabel(a);
  for(const event of context?.events??[]){
    if(event.kind.startsWith('replacement-'))continue; // existing timing records
    const line=join(identity,event.kind.replaceAll('-',' '),event.date,event.note);
    if(['allocated','installed','in-service'].includes(event.kind)) deployment.push(line);
    else purchasing.push(line);
  }
  for(const allocation of context?.allocations??[]){
    deployment.push(join(identity,'Reported allocation',allocation.kind.replaceAll('-',' '),allocation.label,
      allocation.quantity===undefined?undefined:'Allocated quantity '+allocation.quantity,
      'Verify current placement.'));
  }
  if(a.maintainedBy) deployment.push(join(identity,'Maintenance provider '+a.maintainedBy,'Confirm ownership separately.'));
  if(qty) {
    const inventory=context?.quantityBasis==='dated-inventory'||context?.quantityBasis==='allocation';
    (inventory?deployment:purchasing).push(join(identity,a.status,qty,'Do not add overlapping counts.'));
  }
  if(a.supplier)purchasing.push(join(identity,a.status,'Supplier listed as '+a.supplier));
  if(context?.serviceTerm)dates.push(join(identity,'Service terms',context.serviceTerm,'Confirm any renewal.'));
  const p=context?.capitalProject;
  if(p?.relationship==='exact-project'&&p.sourceRecordId&&p.eventOn){
    const project=join(identity,p.sourceRecordId,p.stage,p.eventOn);
    purchasing.push(join(project,p.authority,p.procurementMethod,p.fundingStatus,
      p.packageAmount!==undefined&&Number.isFinite(p.packageAmount)&&p.packageAmount>=0?'Project package '+p.packageAmount.toLocaleString('en-US',{style:'currency',currency:'USD'})+' · Count once across devices':undefined,
      p.fundingBasis,p.limitation));
    if(p.plannedProjectStartsOn||p.plannedProjectEndsOn)dates.push(join(project,
      p.plannedProjectStartsOn&&'Planned start '+p.plannedProjectStartsOn,
      p.plannedProjectEndsOn&&'Planned end '+p.plannedProjectEndsOn,
      'Project dates only. Request the approved asset replacement schedule.'));
  }
  return {deployment,purchasing,dates};
}
