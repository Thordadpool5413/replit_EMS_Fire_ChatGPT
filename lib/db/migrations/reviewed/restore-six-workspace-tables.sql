-- Reviewed migration candidate; NOT automatically applied.
-- Requires verified production backup, restore rehearsal, exact target review,
-- explicit migration approval, and a transaction that stops on the first error.
-- No IF NOT EXISTS: an unexpected existing table must stop execution.
-- All six definitions mirror lib/db/src/schema/index.ts.
CREATE TABLE public.facility_notes (
 agency_id text NOT NULL REFERENCES public.agency_records(id),
 parent_id text NOT NULL,
 station_id text NOT NULL,
 submission_id text NOT NULL,
 note text NOT NULL,
 author_uid text NOT NULL,
 source_snapshot jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (agency_id,parent_id,station_id,submission_id)
);
CREATE INDEX facility_notes_lookup_idx ON public.facility_notes (agency_id,parent_id,station_id,created_at);

CREATE TABLE public.facility_equipment_observations (
 agency_id text NOT NULL REFERENCES public.agency_records(id),
 parent_id text NOT NULL,
 station_id text NOT NULL,
 submission_id text NOT NULL,
 observation jsonb NOT NULL,
 source_snapshot jsonb NOT NULL,
 author_uid text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 decision text,
 review_note text,
 reviewer_uid text,
 reviewed_at timestamptz,
 PRIMARY KEY (agency_id,parent_id,station_id,submission_id)
);
CREATE INDEX facility_equipment_lookup_idx ON public.facility_equipment_observations (agency_id,parent_id,station_id,created_at);

CREATE TABLE public.agency_authority_observations (
 agency_id text NOT NULL REFERENCES public.agency_records(id),
 submission_id text NOT NULL,
 identity_key text NOT NULL,
 observation jsonb NOT NULL,
 author_uid text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 decision text,
 review_note text,
 reviewer_uid text,
 reviewed_at timestamptz,
 PRIMARY KEY (agency_id,submission_id)
);
CREATE INDEX agency_authority_lookup_idx ON public.agency_authority_observations (agency_id,identity_key,created_at);

CREATE TABLE public.working_pipeline (
 agency_id text PRIMARY KEY REFERENCES public.agency_records(id),
 identity_key text NOT NULL,
 binding text NOT NULL,
 revision integer NOT NULL,
 record jsonb NOT NULL,
 updated_by text NOT NULL,
 updated_at timestamptz NOT NULL
);
CREATE UNIQUE INDEX working_pipeline_identity_unique ON public.working_pipeline (identity_key);

CREATE TABLE public.working_pipeline_history (
 agency_id text NOT NULL REFERENCES public.working_pipeline(agency_id),
 revision integer NOT NULL,
 identity_key text NOT NULL,
 binding text NOT NULL,
 record jsonb NOT NULL,
 actor_uid text NOT NULL,
 created_at timestamptz NOT NULL,
 PRIMARY KEY (agency_id,revision)
);

CREATE TABLE public.provider_source_snapshots (
 agency_id text NOT NULL REFERENCES public.agency_records(id),
 binding text NOT NULL,
 kind text NOT NULL,
 revision integer NOT NULL,
 digest text NOT NULL,
 report jsonb NOT NULL,
 author_uid text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (agency_id,binding,kind,revision)
);
