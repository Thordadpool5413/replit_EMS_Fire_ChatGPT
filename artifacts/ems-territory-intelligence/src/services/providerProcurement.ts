import { loadChicagoDiscovery } from './chicagoDiscovery';
import { MUNICIPAL_SOURCE, type MunicipalTopic } from './municipalDiscoveryContract';
import { loadMunicipalDiscovery } from './municipalSpendingDiscovery';
import { chicagoResearch, municipalResearch, COMMERCIAL_RESEARCH_LABELS, commercialResearchStatus, RESEARCH_SOURCES, researchMentions, type ResearchCandidate } from './nationalCompetitiveResearch';

const sources = {
  'FDID:IL:CS931': { kind: 'chicago', label: 'Chicago purchase orders', owners: ['Fire Department', 'Chicago Fire Department'] },
  'FDID:NY:31000': { kind: 'nyc', label: 'NYC City Record', owners: ['Fire Department', 'Fire Department of the City of New York', 'FDNY'] },
} as const;

export function providerProcurementSource(registryKey?: string) {
  return registryKey && Object.hasOwn(sources, registryKey) ? sources[registryKey as keyof typeof sources] : undefined;
}
const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function providerPurchaseSelection(records: ResearchCandidate[], registryKey: string) {
  const source = providerProcurementSource(registryKey);
  if (!source) return { records: [], conflicts: 0 };
  const nameKeys = new Set(source.owners.map(normalize));
  const matched = new Map<string, ResearchCandidate>();
  const conflicts = new Set<string>();
  for (const row of records) {
    const eligible = source.kind === 'nyc'
      ? row.source === 'municipal' && row.state === 'NY' && row.role === 'notice-issuer'
      : row.source === 'chicago' && row.state === 'IL' && row.role === 'contracting-department';
    if (!eligible || !nameKeys.has(normalize(row.organization))) continue;
    const prior = matched.get(row.key);
    if (prior && JSON.stringify(prior) !== JSON.stringify(row)) conflicts.add(row.key);
    matched.set(row.key, row);
  }
  return { records: [...matched.values()].filter(row => !conflicts.has(row.key))
    .sort((a, b) => (b.publishedDay ?? '').localeCompare(a.publishedDay ?? '')), conflicts: conflicts.size };
}

export function providerPurchases(records: ResearchCandidate[], registryKey: string) {
  return providerPurchaseSelection(records, registryKey).records;
}

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const PURCHASE_SOURCE_LIMITATION = 'Published source record only; not proof of current installed inventory, expenditure, or a qualified opportunity.';
/** One lossless presentation path for profile and Discovery. A reported zero is not missing. */
export function providerPurchaseSourceFields(row: ResearchCandidate) {
  const fields: { field: string; label: string; value: string; raw: string | number }[] = [];
  const add = (field: string, label: string, raw: string | number | null | undefined, display?: string) => {
    if (raw !== null && raw !== undefined && raw !== '') fields.push({field, label, value: display ?? String(raw), raw});
  };
  add('organization', 'Organization', row.organization);
  add('role', 'Source role', row.role);
  add('state', 'Source state', row.state);
  add('sourceType', 'Record type', row.sourceType);
  add('nativeId', 'Native record ID', row.nativeId);
  add('number', 'Record number', row.number);
  add('contractRevision', 'Revision', row.contractRevision);
  add('vendor', 'Vendor', row.vendor);
  add('amount', 'Published amount', row.amount, row.amount === null ? undefined : currency.format(row.amount));
  add('amountNote', 'Amount basis', row.amountNote);
  add('fiscalYear', 'Fiscal year', row.fiscalYear);
  add('deadlineLocal', 'Published bid deadline (local time)', row.deadlineLocal);
  add('periodStart', 'Reported term start', row.periodStart);
  add('periodEnd', 'Reported term end', row.periodEnd);
  add('documentProductText', 'Document product text', researchMentions(row).document.map(hit => hit.term).join(', '));
  add('description', 'Published description', row.description);
  return fields;
}

export function providerPurchaseDiscoveryFacts(rows: ResearchCandidate[], registryKey: string, now = Date.now()) {
  return providerPurchases(rows, registryKey).map(row => ({
    topic: 'Procurement',
    detail: [row.title, COMMERCIAL_RESEARCH_LABELS[commercialResearchStatus(row, now)], PURCHASE_SOURCE_LIMITATION,
      ...providerPurchaseSourceFields(row).map(field => field.label + ': ' + field.value)].join(' · '),
    source: {label: RESEARCH_SOURCES[row.source], date: row.publishedDay ?? 'Unreported', url: row.sourceUrl},
    fields: providerPurchaseSourceFields(row).map(field=>({field:field.field,path:field.label,value:field.raw})),
  }));
}

const topics: MunicipalTopic[] = ['cardiac', 'cpr', 'ventilation', 'ambulance', 'software', 'brands'];

export async function loadProviderPurchases(registryKey: string, signal: AbortSignal) {
  const source = providerProcurementSource(registryKey);
  if (!source) return { records: [], conflicts: 0, incomplete: 0 };
  const results = await Promise.allSettled(topics.map(async topic => {
    const records: ResearchCandidate[] = [];
    let incomplete = false;
    let page: number | null = 1;
    for (let count = 0; page !== null && count < 3; count++) {
      if (source.kind === 'nyc') {
        const data = await loadMunicipalDiscovery({ source: MUNICIPAL_SOURCE, topic, days: 365, page }, signal);
        records.push(...municipalResearch(data).candidates);
        incomplete ||= data.scopeCapped || data.withheld > 0;
        page = data.nextPage;
      } else {
        const data = await loadChicagoDiscovery({ topic, days: 1095, page }, signal);
        records.push(...chicagoResearch(data).candidates);
        incomplete ||= data.scopeCapped || data.withheld > 0;
        page = data.nextPage;
      }
    }
    return { records, incomplete: incomplete || page !== null };
  }));
  signal.throwIfAborted();
  if (results.every(result => result.status === 'rejected')) throw Error('Purchasing source unavailable.');
  return {
    ...providerPurchaseSelection(results.flatMap(result => result.status === 'fulfilled' ? result.value.records : []), registryKey),
    incomplete: results.filter(result => result.status === 'rejected' || result.value.incomplete).length,
  };
}
