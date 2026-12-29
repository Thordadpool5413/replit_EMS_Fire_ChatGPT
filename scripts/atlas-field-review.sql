-- Shared by initial setup and the additive Phase 14 transaction. Never truncate existing history.
CREATE SCHEMA IF NOT EXISTS atlas_field;
REVOKE ALL ON SCHEMA atlas_field FROM PUBLIC;
CREATE TABLE IF NOT EXISTS atlas_field.tasks (
 state text NOT NULL, slug text NOT NULL, task text NOT NULL, topic text NOT NULL,
 priority smallint NOT NULL CHECK(priority BETWEEN 1 AND 3), label text NOT NULL, name text NOT NULL,
 PRIMARY KEY(state,slug,task)
);
CREATE TABLE IF NOT EXISTS atlas_field.reviews (
 state text NOT NULL, slug text NOT NULL, task text NOT NULL,
 revision integer NOT NULL CHECK(revision>0), editor text NOT NULL,
 recorded timestamptz NOT NULL DEFAULT now(), entry jsonb NOT NULL,
 PRIMARY KEY(state,slug,task,revision)
);
REVOKE ALL ON atlas_field.tasks, atlas_field.reviews FROM PUBLIC;
CREATE OR REPLACE VIEW atlas_field.current_reviews AS
 SELECT DISTINCT ON (state,slug,task) * FROM atlas_field.reviews ORDER BY state,slug,task,revision DESC;
REVOKE ALL ON atlas_field.current_reviews FROM PUBLIC;
