import { Router, type Request } from 'express';
import { pool } from '@workspace/db';
import { sameOriginRequest } from '../middlewares/browserOrigin';
import { checkProblem, publicRoute } from '../../../../shared/publicVisit.mjs';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const rates = new Map<string, { until: number; count: number }>();
function canPost(req: Request) {
  const now = Date.now();
  const addr = req.ip || 'unknown';
  const previous = rates.get(addr);
  if (previous && previous.until > now) return ++previous.count <= 30;
  for (const [k, v] of rates) if (v.until <= now) rates.delete(k);
  if (rates.size >= 5000) return false;
  rates.set(addr, { until: now + 60000, count: 1 });
  return true;
}
const cols =
  "sequence::text AS cursor, id, route, name, to_char(recorded AT TIME ZONE 'UTC','YYYY-MM-DD') AS recorded, fields";
export function publicVisits(db: Pick<typeof pool, 'query'> = pool) {
  const api = Router();
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  api.get('/', async (req, res) => {
    const { route, before } = req.query;
    if (
      (route !== undefined && !publicRoute(route)) ||
      (before !== undefined && (typeof before !== 'string' || !/^[1-9]\d{0,17}$/.test(before))) ||
      Object.keys(req.query).some((k) => !['route', 'before'].includes(k))
    )
      return void res.status(400).json({ code: 'invalid_query' });
    try {
      const { rows } = await db.query(
        'SELECT ' +
          cols +
          ' FROM public.atlas_visit_checks WHERE ($1::text IS NULL OR route=$1) AND ($2::bigint IS NULL OR sequence<$2) ORDER BY sequence DESC LIMIT 101',
        [route ?? null, before ?? null],
      );
      res.json({ records: rows.slice(0, 100), next: rows.length > 100 ? rows[99].cursor : null });
    } catch {
      res.status(503).json({ code: 'sharing_unavailable' });
    }
  });
  api.post('/', async (req, res) => {
    if (!req.headers.origin || !sameOriginRequest(req.headers))
      return void res.status(403).json({ code: 'same_origin_required' });
    if (!req.is('application/json')) return void res.status(415).json({ code: 'json_required' });
    if (!canPost(req)) return void res.status(429).set('Retry-After', '60').json({ code: 'slow_down' });
    const { id, route, name, fields, publish } = req.body ?? {};
    if (
      publish !== true ||
      !publicRoute(route) ||
      typeof id !== 'string' ||
      !uuid.test(id) ||
      typeof name !== 'string' ||
      !name.trim() ||
      name.length > 400 ||
      Object.keys(req.body).some((k) => !['id', 'route', 'name', 'fields', 'publish'].includes(k)) ||
      checkProblem(fields, new Date().toISOString().slice(0, 10)) ||
      Buffer.byteLength(JSON.stringify(fields)) > 12000
    )
      return void res.status(400).json({ code: 'invalid_record' });
    try {
      // The public directory is authoritative. A client cannot invent a provider.
      const [state, ...slug] = route.split('/');
      const values = [id, route, name, JSON.stringify(fields), state, slug.join('/')];
      const created = await db.query(
        `INSERT INTO public.atlas_visit_checks (id,route,name,fields)
    SELECT $1,$2,$3,$4::jsonb WHERE EXISTS (
      SELECT 1 FROM atlas_private.profiles WHERE state=$5 AND slug=$6 AND payload->>'name'=$3
    ) ON CONFLICT(id) DO NOTHING RETURNING ` + cols,
        values,
      );
      if (created.rows[0]) return void res.status(201).json(created.rows[0]);
      const retry = await db.query(
        'SELECT ' +
          cols +
          ' FROM public.atlas_visit_checks WHERE id=$1 AND route=$2 AND name=$3 AND fields=$4::jsonb',
        values.slice(0, 4),
      );
      if (retry.rows[0]) return void res.json(retry.rows[0]);
      res.status(409).json({ code: 'check_profile_or_revision' });
    } catch {
      res.status(503).json({ code: 'sharing_unavailable' });
    }
  });
  return api;
}
