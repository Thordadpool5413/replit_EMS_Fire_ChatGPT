-- Run with a read-only connection to the intended workspace. Aggregate results only.
WITH population AS (
 SELECT id, revision, payload->'registryIdentity' AS identity_value,
        jsonb_typeof(payload->'fieldNotes')='array' AND payload->'fieldNotes' <> '[]'::jsonb AS has_notes
 FROM public.agency_records
), identities AS (
 SELECT identity_value, count(*) AS copies FROM population
 WHERE identity_value IS NOT NULL AND identity_value NOT IN ('null'::jsonb,'{}'::jsonb,'""'::jsonb)
 GROUP BY identity_value
)
SELECT count(*) AS saved_rows,
 count(*) FILTER (WHERE revision > 1) AS later_revisions,
 count(*) FILTER (WHERE has_notes) AS with_notes,
 (SELECT count(*) FROM identities) AS distinct_identity_payloads,
 (SELECT count(*) FROM identities WHERE copies > 1) AS repeated_identity_payloads,
 (SELECT count(*) FROM public.agency_mutation_receipts) AS mutation_receipts,
 (SELECT count(*) FROM public.working_pipeline) AS pipeline_rows,
 (SELECT count(*) FROM public.provider_source_snapshots) AS source_snapshots,
 (SELECT count(*) FROM public.working_pipeline w WHERE NOT EXISTS (SELECT 1 FROM population p WHERE p.id=w.agency_id)) AS unmatched_pipeline,
 (SELECT count(*) FROM public.provider_source_snapshots s WHERE NOT EXISTS (SELECT 1 FROM population p WHERE p.id=s.agency_id)) AS unmatched_snapshots
FROM population;
