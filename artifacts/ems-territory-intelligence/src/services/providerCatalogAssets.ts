import { gunzipSync, strFromU8 } from 'fflate';

export async function fetchCompressedCatalogJson(href: string, options?: RequestInit): Promise<unknown> {
  const response = await fetch(href, options);
  if (!response.ok) throw new Error('Provider catalog asset is unavailable.');
  const payload = new Uint8Array(await response.arrayBuffer());
  const compressed = payload[0] === 0x1f && payload[1] === 0x8b;
  return JSON.parse(strFromU8(compressed ? gunzipSync(payload) : payload));
}

export function reconciliationSourceLedgerHref(dataset: string) {
  return (import.meta.env?.BASE_URL ?? '/') + 'data/providers/reconciliation-source-' + encodeURIComponent(dataset) + '.json.gz';
}

export async function loadReconciliationSourceLedger<Row>(dataset: string, options?: RequestInit): Promise<Row[]> {
  const data = await fetchCompressedCatalogJson(reconciliationSourceLedgerHref(dataset), options) as {
    schemaVersion?: number;
    dataset?: string;
    records?: Row[];
  } | null;
  if (data?.schemaVersion !== 1 || data.dataset !== dataset || !Array.isArray(data.records)) {
    throw new Error('Unexpected reconciliation source ledger.');
  }
  return data.records;
}
