-- psql -X -v ON_ERROR_STOP=1 -f scripts/atlas-private-rehearsal.sql
-- Only on a separately authorized restore. Nothing is committed.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='120s';
DO $guard$
BEGIN
 IF current_database() NOT IN ('atlas_ci','atlas_isolated_restore')
    OR current_setting('transaction_read_only')='on'
    OR to_regnamespace('atlas_field') IS NOT NULL THEN
   RAISE EXCEPTION 'Use a clean isolated database with a verified restore';
 END IF;
 IF current_database()='atlas_isolated_restore' THEN
 IF (
    (SELECT count(*) FROM atlas_private.profiles)<>45581 OR
    (SELECT count(DISTINCT (state,slug)) FROM atlas_private.profiles)<>45581 OR
    (SELECT count(DISTINCT state) FROM atlas_private.profiles)<>51 OR
    (SELECT count(DISTINCT state) FROM atlas_private.maps)<>51 OR
    NOT EXISTS(SELECT FROM public.agency_records)
 ) THEN RAISE EXCEPTION 'Incomplete restored provider base'; END IF;
 END IF;
END $guard$;
\ir atlas-field-review.sql
\ir atlas-retained-links.sql
DO $verify$
BEGIN
 IF EXISTS(SELECT FROM atlas_field.current_reviews) OR
    EXISTS(SELECT FROM atlas_field.identity_events) OR
    EXISTS(SELECT FROM atlas_field.tasks) THEN RAISE EXCEPTION 'Unexpected data'; END IF;
END $verify$;
ROLLBACK;
SELECT 1 / (to_regnamespace('atlas_field') IS NULL)::integer AS rollback_verified;
