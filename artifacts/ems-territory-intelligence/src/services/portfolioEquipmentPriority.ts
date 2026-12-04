import type { ProviderEquipmentEvidence, ProviderEvidence } from '../data/providerProfileEvidence';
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
  equipment: ProviderEquipmentEvidence[];
};

/** Directory associations describe the provider, not where any device is installed. */
export function equipmentDirectoryCounties(provider:PortfolioEquipmentProviderInput){
  return [...new Map([...(provider.countyFips?[{fips:provider.countyFips,name:provider.countyName??'FIPS '+provider.countyFips}]:[]),...(provider.associatedCounties??[])].map(c=>[c.fips,c])).values()].sort((a,b)=>a.fips.localeCompare(b.fips));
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

  for (const provider of input) {
    const canonicalRef = parseProviderProfileRef(`${provider.ref.state}/${provider.ref.source}/${provider.ref.id}`);
    if (!provider.name.trim() || !canonicalRef ||
        canonicalRef.state !== provider.ref.state ||
        canonicalRef.source !== provider.ref.source ||
        canonicalRef.id !== provider.ref.id) {
      throw new Error('Equipment priority rows require a named provider and state-qualified profile route.');
    }
    if (!provider.equipment.length) continue;
    const key = `${provider.ref.state}/${provider.ref.source}/${provider.ref.id}`;
    if (unique.has(key)) throw new Error('Equipment priority contains a duplicate provider profile: ' + key);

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
  return { schemaVersion: 1, providerCount: providers.length, equipmentRecordCount, categoryProviderCounts, providers };
}

export function parsePortfolioEquipmentPriority(value: unknown): PortfolioEquipmentPrioritySnapshot {
  if (!value || typeof value !== 'object') throw new Error('Equipment evidence priority is unavailable.');
  const snapshot = value as Partial<PortfolioEquipmentPrioritySnapshot>;
  if (snapshot.schemaVersion !== 1 || !Array.isArray(snapshot.providers) ||
      !Number.isSafeInteger(snapshot.providerCount) || !Number.isSafeInteger(snapshot.equipmentRecordCount) ||
      !snapshot.categoryProviderCounts) {
    throw new Error('Unexpected equipment evidence priority format.');
  }
  const rebuilt = buildPortfolioEquipmentPriority(snapshot.providers);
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

export function portfolioEquipmentRows(evidence?: ProviderEvidence): ProviderEquipmentEvidence[] {
  return evidence?.equipment ?? [];
}
