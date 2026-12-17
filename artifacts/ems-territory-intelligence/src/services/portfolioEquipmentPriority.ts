import { fetchCompressedCatalogJson } from './providerCatalogAssets';
import {providerEquipmentTextReferences, providerEquipmentReferenceRows} from './equipmentSourceRecovery';
import {assetEvidenceFlags} from './equipmentAssetLifecycle';
import { matchesProviderService, type ProviderServiceClassification } from './providerServiceClassification';
import type { ProviderEquipmentEvidence, ProviderEvidence, ProviderFundingEvidence, ProviderProcurementEvidence } from '../data/providerProfileEvidence';
import { parseProviderProfileRef, type ProviderProfileRef } from '../navigation/providerProfileUrl';

export const PORTFOLIO_EQUIPMENT_PRIORITY = [
  { category: 'aed', label: 'AEDs', rank: 0 },
  { category: 'monitor', label: 'Monitors & defibrillators', rank: 1 },
  { category: 'cpr', label: 'Mechanical CPR', rank: 2 },
  { category: 'ventilator', label: 'Transport ventilators', rank: 2 },
  { category: 'supplies', label: 'Accessories & supplies', rank: 3 },
] as const;

export type PortfolioEquipmentProviderInput = {
  ref: ProviderProfileRef;
  name: string;
  city: string;
  countyFips?: string;
  countyName?: string;
  associatedCounties?: {fips:string;name:string}[];
  kind: 'ems' | 'fire' | 'combined';
  serviceClassification?:ProviderServiceClassification;
  /** Documentary references are a separate research measure, never inventory. */
  documentReferenceFamilies?:PrimaryEquipmentCategory[];
  /** Exact source-bound textual mentions; independent of structured equipment. */
  documentReferences?:ReturnType<typeof providerEquipmentReferenceRows>;
  documentaryPurchasingRecords?:DocumentaryPurchasingRecord[];
  purchasingEvidence?:Pick<ProviderEvidence,'registryKey'|'registryName'|'funding'|'procurement'>;
  equipment: ProviderEquipmentEvidence[];
};

/** Directory associations describe the provider, not where any device is installed. */
export function equipmentDirectoryCounties(provider:PortfolioEquipmentProviderInput){
  return [...new Map([...(provider.countyFips?[{fips:provider.countyFips,name:provider.countyName??'FIPS '+provider.countyFips}]:[]),...(provider.associatedCounties??[])].map(c=>[c.fips,c])).values()].sort((a,b)=>a.fips.localeCompare(b.fips));
}
/** The population is independent of evidence availability. Directory county associations
 * are not device locations or service territories. */
export type PortfolioDirectoryProvider = Omit<PortfolioEquipmentProviderInput,'equipment'>;
export const PRIMARY_EQUIPMENT_CATEGORIES=['aed','monitor','cpr','ventilator'] as const;
export type PrimaryEquipmentCategory=typeof PRIMARY_EQUIPMENT_CATEGORIES[number];
export type EquipmentCategoryCoverage={withEvidence:number;withoutEvidence:number;inServiceReported:number;inServiceQuantity:number;namedInServiceManufacturer:number;otherLifecycleOnly:number};
export function portfolioProviderKey(ref:ProviderProfileRef){return ref.state+'/'+ref.source+'/'+ref.id;}
/** Documentary research gaps are category-specific, not installed assets or qualified sales.
 * A provider with structured AED evidence can still have a monitor reference-only gap. */
export function referenceOnlyFamilies(provider:Pick<PortfolioDirectoryProvider,'documentReferenceFamilies'>,rows:readonly ProviderEquipmentEvidence[],category='all'){
 return PRIMARY_EQUIPMENT_CATEGORIES.filter(family=>(category==='all'||family===category)&&
   provider.documentReferenceFamilies?.includes(family)&&!rows.some(row=>row.category===family));
}
export function portfolioDocumentReferences(provider:Pick<PortfolioDirectoryProvider,'documentReferences'>,families:readonly string[]){
 return (provider.documentReferences??[]).filter(r=>families.includes(r.family));
}
export type DocumentaryPurchasingRecord=(
 {kind:'funding';record:ProviderFundingEvidence}|{kind:'procurement';record:ProviderProcurementEvidence}
)&{sourceIndex:number;referenceIndexes:number[]};
/** Source ordinal derives from the same canonical extractor, not a title, dollar
 * amount, recipient name or product match. One original row per source index,
 * even when its title, detail and archive transactions contain many mentions. */
export function portfolioDocumentaryPurchasingRecords(evidence:ProviderEvidence|undefined):DocumentaryPurchasingRecord[]{
 if(!evidence)return [];
 const groups=new Map<string,DocumentaryPurchasingRecord>();
 let offset=0;
 for(const entry of providerEquipmentTextReferences(evidence)){
  const [kind,indexText]=entry.key.split(':');
  const sourceIndex=Number(indexText),key=kind+':'+indexText;
  if(!Number.isSafeInteger(sourceIndex)||sourceIndex<0)throw Error('Invalid documentary purchasing ordinal');
  let group=groups.get(key);
  if(!group){
   if(kind==='funding'&&evidence.funding?.[sourceIndex])group={kind,sourceIndex,referenceIndexes:[],record:evidence.funding[sourceIndex]};
   else if(kind==='procurement'&&evidence.procurement?.[sourceIndex])group={kind,sourceIndex,referenceIndexes:[],record:evidence.procurement[sourceIndex]};
   else throw Error('Original documentary purchasing record missing');
   groups.set(key,group);
  }
  for(const _ of entry.reference.mentions)group.referenceIndexes.push(offset++);
 }
 return [...groups.values()];
}
export function selectDocumentaryPurchasingRecords(provider:Pick<PortfolioDirectoryProvider,'documentReferences'|'documentaryPurchasingRecords'>,families:readonly string[]){
 return (provider.documentaryPurchasingRecords??[]).filter(group=>group.referenceIndexes.some(i=>families.includes(provider.documentReferences?.[i]?.family??'')));
}
export function documentaryPurchasingSearchText(records:readonly DocumentaryPurchasingRecord[]){
 return records.flatMap(g=>{
  const r=g.record;
  return [r.title,r.status,r.amount,r.transactionId,r.source.label,r.source.date,
   ...(g.kind==='funding'?[g.record.evidenceId,g.record.awardCode,g.record.recipient,g.record.rowId,g.record.reportedCounty,g.record.amountBasis,g.record.stateAward,g.record.projectTotal,g.record.localMatch,g.record.fundingStatus,g.record.purchasingVehicle,g.record.spendBy,g.record.basis]:[g.record.evidenceId,g.record.supplier,g.record.amountBasis,g.record.eventDate,g.record.startsOn,g.record.endsOn,g.record.details])];
 }).join(' ');
}
/** Reuse the canonical public transaction bindings without copying unrelated
 * contact, clinical or billing evidence into the geographic portfolio. */
export function portfolioPurchasingEvidence(evidence:ProviderEvidence|undefined){
 if(!evidence)return undefined;
 const funding=(evidence.funding??[]).filter(row=>row.transactionId?.trim());
 const procurement=evidence.procurement??[];
 return {registryKey:evidence.registryKey,registryName:evidence.registryName,...(funding.length?{funding}:{}),...(procurement.length?{procurement}:{})};
}
export function portfolioPurchasingContext(provider:PortfolioDirectoryProvider,rows:ProviderEquipmentEvidence[]):ProviderEvidence|undefined{
 return provider.purchasingEvidence?{...provider.purchasingEvidence,equipment:rows}:undefined;
}
export function equipmentDocumentSearchText(rows:NonNullable<PortfolioDirectoryProvider['documentReferences']>){
 return rows.flatMap(r=>[r.family,r.manufacturer,r.model,r.matchedText,r.originalText,r.recordId,r.title,r.status,r.role,r.sourceField,r.source.label,r.source.date,r.source.excerpt,r.contractStartsOn,r.contractEndsOn,r.quantityText]).join(' ');
}
export function documentaryResearchQueue(snapshot:PortfolioEquipmentPrioritySnapshot,providers:readonly PortfolioDirectoryProvider[],category='all',query=''){
 if(!snapshot.population)return [];
 const byKey=new Map(snapshot.providers.map(p=>[p.evidenceKey,p.equipment]));
 const terms=query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 return providers.flatMap(provider=>{
  const key=portfolioProviderKey(provider.ref);
  const families=referenceOnlyFamilies(provider,byKey.get(key)??[],category);
  if(!families.length)return [];
  const references=portfolioDocumentReferences(provider,families);
  const purchasingRecords=selectDocumentaryPurchasingRecords(provider,families);
  const labels=families.map(f=>PORTFOLIO_EQUIPMENT_PRIORITY.find(item=>item.category===f)!.label);
  const searchable=[provider.name,provider.city,provider.ref.state,...equipmentDirectoryCounties({...provider,equipment:[]}).map(c=>c.name),...families,...labels,equipmentDocumentSearchText(references),documentaryPurchasingSearchText(purchasingRecords)].join(' ').toLocaleLowerCase();
  // Match numeric components in full: a provider number must not match a
  // fragment of a county FIPS code or a different numbered provider.
  const numericTokens=new Set(searchable.match(/\d+/g)??[]);
  if(!terms.every(term=>/^\d+$/.test(term)?numericTokens.has(term):searchable.includes(term)))return [];
  return [{provider,key,families,labels,references,purchasingRecords}];
 }).sort((a,b)=>b.families.length-a.families.length||a.provider.ref.state.localeCompare(b.provider.ref.state)||a.provider.name.localeCompare(b.provider.name)||a.key.localeCompare(b.key));
}

export function portfolioEquipmentCoverage(snapshot:PortfolioEquipmentPrioritySnapshot,state='all',county='all',clinical='all',transport='all'){
  // An older evidence-only snapshot cannot establish the denominator.
  if(!snapshot.population)return undefined;
  const selected=snapshot.population.filter(p=>(state==='all'||p.ref.state===state)&&
    (county==='all'||equipmentDirectoryCounties({...p,equipment:[]}).some(c=>p.ref.state+'/'+c.fips===county))&&matchesProviderService(p.serviceClassification,clinical,transport));
  const evidence=new Map(snapshot.providers.map(p=>[p.evidenceKey,p.equipment]));
  const categories=Object.fromEntries(PRIMARY_EQUIPMENT_CATEGORIES.map(c=>[c,{withEvidence:0,withoutEvidence:0,inServiceReported:0,inServiceQuantity:0,namedInServiceManufacturer:0,otherLifecycleOnly:0}])) as Record<PrimaryEquipmentCategory,EquipmentCategoryCoverage>;
  const documentReferenceCoverage=Object.fromEntries(PRIMARY_EQUIPMENT_CATEGORIES.map(c=>[c,{withReferences:0,referenceOnly:0,withoutEither:0}])) as Record<PrimaryEquipmentCategory,{withReferences:number;referenceOnly:number;withoutEither:number}>;
  const assetCoverage=Object.fromEntries(PRIMARY_EQUIPMENT_CATEGORIES.map(c=>[c,Object.fromEntries(Object.keys(assetEvidenceFlags([])).map(k=>[k,0]))])) as Record<PrimaryEquipmentCategory,Record<keyof ReturnType<typeof assetEvidenceFlags>,number>>;
  for(const p of selected){
    const rows=evidence.get(portfolioProviderKey(p.ref))??[];
    for(const category of PRIMARY_EQUIPMENT_CATEGORIES){
      const c=categories[category],facts=rows.filter(r=>r.category===category),active=facts.filter(r=>r.status==='In service reported');
      const asset=assetEvidenceFlags(facts);
      for(const k of Object.keys(asset) as (keyof typeof asset)[])if(asset[k])assetCoverage[category][k]++;
      const doc=documentReferenceCoverage[category],hasReference=p.documentReferenceFamilies?.includes(category)??false;
      if(hasReference)doc.withReferences++;
      if(referenceOnlyFamilies(p,facts,category).length)doc.referenceOnly++;
      if(!hasReference&&!facts.length)doc.withoutEither++;
      if(facts.length)c.withEvidence++;else c.withoutEvidence++;
      if(active.length)c.inServiceReported++;
      if(active.some(r=>Number.isSafeInteger(r.quantity)&&r.quantity!>=0))c.inServiceQuantity++;
      if(active.some(r=>Boolean(r.manufacturer?.trim()||r.brand?.trim())))c.namedInServiceManufacturer++;
      if(facts.length&&!active.length)c.otherLifecycleOnly++;
    }
  }
  return {providerCount:selected.length,evaluationCount:selected.length*PRIMARY_EQUIPMENT_CATEGORIES.length,categories,documentReferenceCoverage,assetCoverage,providers:selected};
}
export type PortfolioEquipmentProvider = PortfolioEquipmentProviderInput & {
  evidenceKey: string;
  priorityRank: number;
  priorityLabel: string;
};

export type PortfolioEquipmentPrioritySnapshot = {
  schemaVersion: 1;
  providerCount: number;
  equipmentRecordCount: number;
  categoryProviderCounts: Record<(typeof PORTFOLIO_EQUIPMENT_PRIORITY)[number]['category'], number>;
  providers: PortfolioEquipmentProvider[];
  population?: PortfolioDirectoryProvider[];
};

const categoryLabel = new Map(PORTFOLIO_EQUIPMENT_PRIORITY.map(row => [row.category, row.label]));
const categoryRank = new Map(PORTFOLIO_EQUIPMENT_PRIORITY.map(row => [row.category, row.rank]));
const categoryNames = PORTFOLIO_EQUIPMENT_PRIORITY.map(row => row.category);

/** One evidence-backed category decision for the directory queue and individual profile. */
export function equipmentPriorityDecision(rows:readonly ProviderEquipmentEvidence[]){
  const categories=PORTFOLIO_EQUIPMENT_PRIORITY.filter(c=>rows.some(row=>row.category===c.category));
  const rank=categories[0]?.rank??null;
  const selected=categories.filter(c=>c.rank===rank);
  return {
    categories,rank,label:selected.map(c=>c.label).join(' + '),
    supportingObservations:rows.filter(r=>selected.some(c=>c.category===r.category)).map(r=>({
      category:r.category,status:r.status,sourceUrl:r.source.url,reportingPeriod:r.source.date
    }))
  };
}

export function buildPortfolioEquipmentPriority(
  input: PortfolioEquipmentProviderInput[],
): PortfolioEquipmentPrioritySnapshot {
  const unique = new Map<string, PortfolioEquipmentProvider>();
  const categoryProviderCounts = Object.fromEntries(
    categoryNames.map(category => [category, 0]),
  ) as PortfolioEquipmentPrioritySnapshot['categoryProviderCounts'];
  let equipmentRecordCount = 0;
  const population = new Map<string,PortfolioDirectoryProvider>();

  for (const provider of input) {
    const canonicalRef = parseProviderProfileRef(`${provider.ref.state}/${provider.ref.source}/${provider.ref.id}`);
    if (!provider.name.trim() || !canonicalRef ||
        canonicalRef.state !== provider.ref.state ||
        canonicalRef.source !== provider.ref.source ||
        canonicalRef.id !== provider.ref.id) {
      throw new Error('Equipment priority rows require a named provider and state-qualified profile route.');
    }
    const key=portfolioProviderKey(provider.ref);
    if(population.has(key))throw new Error('Equipment priority contains a duplicate provider profile: '+key);
    if(!['ems','fire','combined'].includes(provider.kind)||equipmentDirectoryCounties(provider).some(c=>!/^\d{5}$/.test(c.fips)))throw new Error('Invalid equipment directory scope: '+key);
    if(provider.documentReferenceFamilies&&(!Array.isArray(provider.documentReferenceFamilies)||new Set(provider.documentReferenceFamilies).size!==provider.documentReferenceFamilies.length||provider.documentReferenceFamilies.some(f=>!PRIMARY_EQUIPMENT_CATEGORIES.includes(f))))throw Error('Invalid equipment documentary reference families: '+key);
    if(provider.documentReferences!==undefined){
      const refs=provider.documentReferences;
      if(!Array.isArray(refs)||refs.some(r=>!r||!PRIMARY_EQUIPMENT_CATEGORIES.includes(r.family)||typeof r.originalText!=='string'||typeof r.matchedText!=='string'||!r.matchedText||!Number.isSafeInteger(r.start)||!Number.isSafeInteger(r.end)||r.start<0||r.end<=r.start||r.originalText.slice(r.start,r.end)!==r.matchedText||!r.source?.label||!r.source.date||!/^https:\/\//i.test(r.source.url)||!r.sourceField||!r.role||!r.title||!r.status))throw Error('Invalid equipment document source: '+key);
      if(JSON.stringify([...new Set(refs.map(r=>r.family))].sort())!==JSON.stringify([...(provider.documentReferenceFamilies??[])].sort()))throw Error('Equipment document families and original values disagree: '+key);
    }
    if(provider.documentaryPurchasingRecords!==undefined){
      const groups=provider.documentaryPurchasingRecords,refs=provider.documentReferences??[];
      if(!Array.isArray(groups))throw Error('Invalid documentary purchasing records: '+key);
      const claimed=new Set<number>(),ordinals=new Set<string>();
      for(const g of groups){
        const id=g.kind+':'+g.sourceIndex;
        if(!['funding','procurement'].includes(g.kind)||!Number.isSafeInteger(g.sourceIndex)||g.sourceIndex<0||ordinals.has(id)||!g.record?.source?.url||!Array.isArray(g.referenceIndexes)||!g.referenceIndexes.length)throw Error('Invalid documentary purchasing source: '+key);
        ordinals.add(id);
        const expected=providerEquipmentReferenceRows({registryKey:'document',registryName:'document',...(g.kind==='funding'?{funding:[g.record]}:{procurement:[g.record]})});
        const actual=g.referenceIndexes.map(i=>{
          if(!Number.isSafeInteger(i)||i<0||i>=refs.length||claimed.has(i))throw Error('Invalid documentary purchasing mention index: '+key);
          claimed.add(i);
          return refs[i];
        });
        if(JSON.stringify(expected)!==JSON.stringify(actual))throw Error('Documentary purchasing source mismatch: '+key);
      }
      if(claimed.size!==refs.length)throw Error('Documentary purchasing mention without original record: '+key);
    }
    if(provider.purchasingEvidence){
      const e=provider.purchasingEvidence;
      if(!e.registryKey||!e.registryName||Object.keys(e).some(k=>!['registryKey','registryName','funding','procurement'].includes(k))||e.funding?.some(r=>!r.transactionId?.trim())||e.procurement?.some(r=>!r.transactionId?.trim()||!r.evidenceId))throw Error('Invalid portfolio purchasing context: '+key);
    }
    const {equipment,...directory}=provider;
    population.set(key,{...directory,associatedCounties:equipmentDirectoryCounties(provider)});
    if(!equipment.length)continue;

    const categories = new Set(provider.equipment.map(row => row.category));
    if ([...categories].some(category => !categoryLabel.has(category))) {
      throw new Error('Equipment priority contains an unsupported equipment category for ' + key);
    }
    for (const row of provider.equipment) {
      if (!row.source.label.trim() || !/^https:\/\//i.test(row.source.url) || !row.status || !row.details.trim()) {
        throw new Error('Equipment evidence requires its source, status, and reporting context for ' + key);
      }
    }

    for (const category of categories) categoryProviderCounts[category]++;
    equipmentRecordCount += provider.equipment.length;
    const decision=equipmentPriorityDecision(provider.equipment);
    const priorityRank=decision.rank!;
    const priorityLabel=decision.label;
    unique.set(key, {
      ...provider,
      associatedCounties:equipmentDirectoryCounties(provider),
      evidenceKey: key,
      priorityRank,
      priorityLabel,
      equipment: [...provider.equipment].sort((a, b) =>
        categoryRank.get(a.category)! - categoryRank.get(b.category)! ||
        a.status.localeCompare(b.status) ||
        (a.manufacturer ?? a.brand ?? '').localeCompare(b.manufacturer ?? b.brand ?? '') ||
        (a.model ?? '').localeCompare(b.model ?? ''),
      ),
    });
  }

  const providers = [...unique.values()].sort((a, b) =>
    a.priorityRank - b.priorityRank ||
    b.equipment.length - a.equipment.length ||
    a.ref.state.localeCompare(b.ref.state) ||
    a.name.localeCompare(b.name) ||
    a.evidenceKey.localeCompare(b.evidenceKey),
  );
  return { schemaVersion: 1, providerCount: providers.length, equipmentRecordCount, categoryProviderCounts, providers, population:[...population.values()] };
}

export function parsePortfolioEquipmentPriority(value: unknown): PortfolioEquipmentPrioritySnapshot {
  if (!value || typeof value !== 'object') throw new Error('Equipment evidence priority is unavailable.');
  const snapshot = value as Partial<PortfolioEquipmentPrioritySnapshot>;
  if (snapshot.schemaVersion !== 1 || !Array.isArray(snapshot.providers) ||
      !Number.isSafeInteger(snapshot.providerCount) || !Number.isSafeInteger(snapshot.equipmentRecordCount) ||
      !snapshot.categoryProviderCounts) {
    throw new Error('Unexpected equipment evidence priority format.');
  }
  let rebuilt:PortfolioEquipmentPrioritySnapshot;
  if(snapshot.population!==undefined){
    if(!Array.isArray(snapshot.population))throw Error('Invalid equipment coverage population');
    const byKey=new Map(snapshot.providers.map(p=>[portfolioProviderKey(p.ref),p]));
    if(byKey.size!==snapshot.providers.length)throw Error('Duplicate equipment evidence route');
    rebuilt=buildPortfolioEquipmentPriority(snapshot.population.map(p=>{
      const row=byKey.get(portfolioProviderKey(p.ref));
      if(row&&(row.name!==p.name||row.kind!==p.kind||row.city!==p.city||row.countyFips!==p.countyFips||JSON.stringify(row.serviceClassification)!==JSON.stringify(p.serviceClassification)||JSON.stringify(row.documentReferenceFamilies)!==JSON.stringify(p.documentReferenceFamilies)||JSON.stringify(row.documentReferences)!==JSON.stringify(p.documentReferences)||JSON.stringify(row.purchasingEvidence)!==JSON.stringify(p.purchasingEvidence)||JSON.stringify(row.documentaryPurchasingRecords)!==JSON.stringify(p.documentaryPurchasingRecords)||
        JSON.stringify(equipmentDirectoryCounties(row))!==JSON.stringify(equipmentDirectoryCounties({...p,equipment:[]}))))throw Error('Equipment evidence and directory scope disagree');
      return {...p,equipment:row?.equipment??[]};
    }));
  }else{
    rebuilt=buildPortfolioEquipmentPriority(snapshot.providers);
    delete rebuilt.population; // Legacy snapshots did not include unknown providers.
  }
  if (rebuilt.providerCount !== snapshot.providerCount ||
      rebuilt.equipmentRecordCount !== snapshot.equipmentRecordCount ||
      PORTFOLIO_EQUIPMENT_PRIORITY.some(({ category }) =>
        rebuilt.categoryProviderCounts[category] !== snapshot.categoryProviderCounts?.[category],
      ) ||
      rebuilt.providers.some((row, index) =>
        row.evidenceKey !== snapshot.providers?.[index]?.evidenceKey ||
        row.priorityRank !== snapshot.providers?.[index]?.priorityRank,
      )) {
    throw new Error('Equipment evidence priority totals or ordering do not match its provider rows.');
  }
  return rebuilt;
}

export async function loadPortfolioEquipmentPriority(href: string, signal: AbortSignal) {
  return parsePortfolioEquipmentPriority(await fetchCompressedCatalogJson(href, { signal }));
}

export function portfolioEquipmentRows(evidence?: ProviderEvidence): ProviderEquipmentEvidence[] {
  return evidence?.equipment ?? [];
}
