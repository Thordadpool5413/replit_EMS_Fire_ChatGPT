-- Additive, repeatable setup for deliberate public contributions only.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE TABLE IF NOT EXISTS public.atlas_visit_checks (
 sequence bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 id uuid NOT NULL UNIQUE,
 route text NOT NULL CHECK (length(route) BETWEEN 5 AND 145),
 name text NOT NULL CHECK (length(name) BETWEEN 1 AND 400),
 recorded timestamptz NOT NULL DEFAULT now(),
 fields jsonb NOT NULL CHECK(jsonb_typeof(fields)='object' AND octet_length(fields::text)<=16384)
);
CREATE INDEX IF NOT EXISTS atlas_visit_route_idx ON public.atlas_visit_checks(route,sequence DESC);
REVOKE ALL ON public.atlas_visit_checks FROM PUBLIC;
COMMIT;
