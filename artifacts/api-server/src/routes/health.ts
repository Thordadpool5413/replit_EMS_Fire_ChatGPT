import { Router, type IRouter, type RequestHandler } from "express";
import { db, pool } from "@workspace/db";
import * as workspace from "@workspace/db";
import { PgDialect, PgTable } from "drizzle-orm/pg-core";
import { is, sql, type SQL } from "drizzle-orm";
import { leasedProbe, makeReadinessHandler, needsConnection } from "../lib/releaseReadiness";
import { HealthCheckResponse } from "@workspace/api-zod";

import { logger } from "../lib/logger";

const router: IRouter = Router();

// pg removes disconnected idle clients before emitting this event. Without
// a listener an idle socket reset can terminate the entire API process.
pool.on('error', () => logger.warn({ scope: 'idle' }, 'Storage connection closed'));

function storageReadiness(scope: 'required' | 'workspace', statement: SQL) {
  const query = new PgDialect().sqlToQuery(statement);
  const probe = leasedProbe(
    () => pool.connect(),
    client => client.query(query.sql, query.params),
  );
  return makeReadinessHandler(probe, 3000, {
    cold: () => needsConnection(pool),
    retryTransient: true,
    coldTimeoutMs: 5000,
    observe: sample => logger.warn({ scope, ...sample }, 'Storage readiness diagnostic'),
  });
}

export const apiReadinessHandler: RequestHandler = (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.set("Cache-Control", "no-store").json(data);
};

router.get("/", apiReadinessHandler);
router.get("/healthz", apiReadinessHandler);
// Verify database connectivity and required workspace columns; never select provider data.
router.get("/readyz", storageReadiness('required', sql`
  select s.sid, a.id, a.revision, p.agency_id, p.identity_key, p.binding,
         p.revision, p.record, p.updated_by, p.updated_at,
         h.agency_id, h.revision, h.identity_key, h.binding, h.record, h.actor_uid, h.created_at,
         i.agency_id, i.binding, i.kind, i.revision, i.digest, i.report, i.author_uid, i.created_at,
         n.agency_id, n.parent_id, n.station_id, n.submission_id, n.note, n.author_uid, n.source_snapshot, n.created_at,
         e.agency_id, e.parent_id, e.station_id, e.submission_id, e.observation, e.source_snapshot,
         e.author_uid, e.created_at, e.decision, e.review_note, e.reviewer_uid, e.reviewed_at,
         d.agency_id, d.submission_id, d.identity_key, d.observation, d.author_uid, d.created_at,
         d.decision, d.review_note, d.reviewer_uid, d.reviewed_at
  from sessions s cross join agency_records a
  cross join working_pipeline p cross join working_pipeline_history h cross join provider_source_snapshots i
  cross join facility_notes n cross join facility_equipment_observations e cross join agency_authority_observations d
  limit 0
`));

// Explicit release probe. Retain the lightweight readiness contract for existing clients.
// Compile each full projection independently so PostgreSQL checks column and read
// permissions without reading records or planning a cross product of all tables.
const projections = Object.values(workspace)
  .filter((value): value is Extract<typeof value, PgTable> => is(value, PgTable))
  .map(table => sql`select 1 from (${db.select().from(table).limit(0).getSQL()}) as checked`);
router.get('/readyz/workspace', projections.length
  ? storageReadiness('workspace', sql.join(projections, sql` union all `))
  : makeReadinessHandler(async () => { throw new Error('Missing workspace schema'); }));

// Keep the core application routable during staged installation. This probe
// must pass separately before calling the retained workspace available.
router.get('/readyz/retained', storageReadiness('workspace', sql`
  select 1 from (
    select state,slug,payload from atlas_private.profiles limit 0
  ) as profiles
  union all select 1 from (select state,payload from atlas_private.maps limit 0) as maps
  union all select 1 from (select state,slug,task,topic,priority,label,name from atlas_field.tasks limit 0) as tasks
  union all select 1 from (select state,slug,task,revision,entry,editor,recorded from atlas_field.reviews limit 0) as reviews
  union all select 1 from (select state,slug,task,revision,entry,recorded from atlas_field.current_reviews limit 0) as latest
  union all select 1 from (select state,slug,revision,agency_id,registry_key,saved_revision,decision,editor,recorded from atlas_field.identity_events limit 0) as decisions
`));
export default router;
