import { checkProblem, publicRoute } from '../../../../shared/publicVisit.mjs';

export type PublicCheck = {
  id: string;
  route: string;
  topic: string;
  status: string;
  detail: string;
  source: string;
  sourceDate: string;
  nextStep: string;
  nextDate: string;
  recorded: string;
  fields: Record<string, string>;
};
export type PublishedCheck = PublicCheck & { name: string; cursor: string };
const api = '/api/public-visit-checks';
export const utcDay = () => new Date().toISOString().slice(0, 10);
export function parseCheck(row: unknown, route?: string): PublishedCheck {
  const r = row as PublishedCheck;
  if (
    !r ||
    !publicRoute(r.route) ||
    (route && r.route !== route) ||
    typeof r.id !== 'string' ||
    !/^[a-f0-9-]{36}$/.test(r.id) ||
    typeof r.name !== 'string' ||
    !r.name.trim() ||
    typeof r.cursor !== 'string' ||
    !/^\d+$/.test(r.cursor) ||
    typeof r.recorded !== 'string' ||
    checkProblem(r.fields, r.recorded)
  )
    throw Error('Invalid public record.');
  const { topic, status, detail, source = '', sourceDate = '', nextStep, nextDate } = r.fields;
  return {
    id: r.id,
    route: r.route,
    name: r.name,
    cursor: r.cursor,
    topic,
    status,
    detail,
    source,
    sourceDate,
    nextStep,
    nextDate,
    recorded: r.recorded,
    fields: r.fields,
  };
}
export async function getChecks(route?: string, signal?: AbortSignal) {
  if (route && !publicRoute(route)) throw Error('Invalid provider route.');
  const records: PublishedCheck[] = [];
  const params = new URLSearchParams(route ? { route } : {});
  let before: string | null = null;
  do {
    if (before) params.set('before', before);
    const res = await fetch(api + '?' + params, { cache: 'no-store', credentials: 'omit', signal });
    if (!res.ok) throw Error('Shared field checks are unavailable.');
    const data = await res.json();
    if (!Array.isArray(data?.records) || data.records.length > 100)
      throw Error('Incomplete field check history.');
    for (const row of data.records) {
      const item = parseCheck(row, route);
      const prev = records.at(-1);
      if (prev && BigInt(item.cursor) >= BigInt(prev.cursor)) throw Error('Field check order changed.');
      records.push(item);
    }
    if (data.next !== null && (!data.records.length || data.next !== records.at(-1)?.cursor))
      throw Error('Invalid field check page.');
    before = data.next;
  } while (before);
  return records;
}
export async function publishCheck(route: string, name: string, fields: Record<string, string>, id: string) {
  const message = checkProblem(fields, utcDay());
  if (message) throw Error(message);
  const res = await fetch(api, {
    method: 'POST',
    cache: 'no-store',
    credentials: 'omit',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, route, name, fields, publish: true }),
  });
  if (res.status === 409)
    throw Error('This profile could not be matched. Check the agency and reload before retrying.');
  if (res.status === 429) throw Error('Too many submissions. Retry in one minute.');
  if (!res.ok)
    throw Error('Unable to confirm publication. Keep a copy and check the shared list before retrying.');
  const row = parseCheck(await res.json(), route);
  if (row.id !== id || row.name !== name) throw Error('Publication could not be confirmed.');
  return row;
}
