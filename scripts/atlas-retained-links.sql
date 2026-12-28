-- Owner migration for the existing single shared workspace. No public grants.
-- Install separately after atlas-field-review.sql. Runtime needs SELECT, INSERT only.
CREATE TABLE IF NOT EXISTS atlas_field.identity_events (
  state text NOT NULL, slug text NOT NULL, revision integer NOT NULL CHECK (revision>0),
  agency_id text NOT NULL, registry_key text NOT NULL, saved_revision integer NOT NULL,
  decision text NOT NULL CHECK (decision IN ('linked','withdrawn')),
  editor text NOT NULL, recorded timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(state,slug,revision)
);
REVOKE ALL ON atlas_field.identity_events FROM PUBLIC;
