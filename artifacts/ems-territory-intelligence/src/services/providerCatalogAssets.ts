import { gunzipSync, strFromU8 } from 'fflate';

export async function fetchCompressedCatalogJson(href: string, options?: RequestInit): Promise<unknown> {
  const response = await fetch(href, options);
  if (!response.ok) throw new Error('Provider catalog asset is unavailable.');
  const payload = new Uint8Array(await response.arrayBuffer());
  const compressed = payload[0] === 0x1f && payload[1] === 0x8b;
  return JSON.parse(strFromU8(compressed ? gunzipSync(payload) : payload));
}

export function reconciliationSourceLedgerHref(dataset: string, state?: string) {
  if (state !== undefined && !/^[A-Z]{2}$/.test(state)) throw new Error('Invalid reconciliation state scope');
  const prefix=state?'reconciliation-scope-'+state+'-':'reconciliation-source-';
  return (import.meta.env?.BASE_URL ?? '/') + 'data/providers/' + prefix + encodeURIComponent(dataset) + '.json.gz';
}

export async function loadReconciliationSourceLedger<Row>(dataset: string, options?: RequestInit, state?: string): Promise<Row[]> {
  const data = await fetchCompressedCatalogJson(reconciliationSourceLedgerHref(dataset,state), options) as {
    schemaVersion?: number;
    dataset?: string;
    state?: string;
    records?: Row[];
  } | null;
  if (data?.schemaVersion !== 1 || data.dataset !== dataset || data.state !== state || !Array.isArray(data.records)) {
    throw new Error('Unexpected reconciliation source ledger.');
  }
  return data.records;
}
