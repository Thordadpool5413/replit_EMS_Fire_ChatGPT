-- Apply with psql -X -v ON_ERROR_STOP=1 after checking a restorable backup.
-- Additive only. No changes to provider records, review history or shared credentials.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='60s';
SELECT pg_advisory_xact_lock(140045581);
\ir atlas-field-review.sql
\ir atlas-retained-links.sql
-- Check the existing table layout as well as each new object before committing.
SELECT state,slug,task,topic,priority,label,name FROM atlas_field.tasks LIMIT 0;
SELECT state,slug,task,revision,editor,recorded,entry FROM atlas_field.current_reviews LIMIT 0;
SELECT state,slug,revision,agency_id,registry_key,saved_revision,decision,editor,recorded
  FROM atlas_field.identity_events LIMIT 0;
COMMIT;
