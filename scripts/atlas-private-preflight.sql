-- Run as the actual application role on the isolated restore before enabling review.
-- No provider values or database role names are returned.
BEGIN READ ONLY;
SET LOCAL statement_timeout='60s';
WITH required(object_name,needs_insert) AS (VALUES
 ('atlas_private.profiles',false),('atlas_private.maps',false),
 ('atlas_field.reviews',true),('atlas_field.tasks',false),
 ('atlas_field.current_reviews',false),('atlas_field.identity_events',true),
 ('public.agency_records',false)
), objects AS (
 SELECT *,to_regclass(object_name) AS oid FROM required
)
SELECT object_name,oid IS NOT NULL AS installed,
 has_schema_privilege(to_regnamespace(split_part(object_name,'.',1)),'USAGE') AS schema_access,
 has_table_privilege(oid,'SELECT') AS readable,
 CASE WHEN needs_insert THEN has_table_privilege(oid,'INSERT') END AS appendable,
 CASE WHEN needs_insert THEN has_table_privilege(oid,'UPDATE,DELETE,TRUNCATE') END AS unexpected_mutation
FROM objects ORDER BY object_name;
ROLLBACK;
