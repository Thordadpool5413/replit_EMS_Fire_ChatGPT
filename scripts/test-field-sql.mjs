// Emit a transaction for the disposable integration database only.
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const code=read('artifacts/api-server/src/routes/fieldReview.ts').replace(/^import .*;$/gm,'').replace(/^export /gm,'');
const {directory,listing,history,insert}=Function(stripTypeScriptTypes(code)+';return {directory,listing,history,insert}')();
const identityCode=read('artifacts/api-server/src/routes/retainedIdentity.ts').replace(/^import .*;$/gm,'').replace(/^export /gm,'');
const {snapshot,latest,append,coreReports,queueDetails}=Function(stripTypeScriptTypes(identityCode)+';return {snapshot,latest,append,coreReports,queueDetails}')();
const rehearsal=read('scripts/atlas-private-rehearsal.sql').replace(/^\\ir (atlas-[a-z-]+\.sql)$/gm,(_,file)=>read('scripts/'+file));
const output=String.raw`
${rehearsal}
${rehearsal}
BEGIN;
DO $$ BEGIN IF current_database()<>'atlas_ci' OR current_user<>'atlas_ci' THEN RAISE EXCEPTION 'Expected disposable test database'; END IF; END $$;
CREATE SCHEMA atlas_private;
CREATE TABLE atlas_private.profiles(state text,slug text,payload jsonb,PRIMARY KEY(state,slug));
${read('scripts/atlas-field-review.sql')}
INSERT INTO atlas_private.profiles VALUES ('FL','registry/example','{"name":"Fixture","points":[{"slug":"registry/example","registry":{"countyFips":"12009"}},{"slug":"registry/example","registry":{"countyFips":"12009"}}]}'),('OH','registry/example','{"name":"Other","points":[]}');
${read('scripts/atlas-retained-links.sql')}
CREATE TEMPORARY TABLE agency_records(id text,revision integer,state_code text,payload jsonb);
PREPARE state_snapshot(text) AS ${snapshot};
PREPARE page_details(text,text[]) AS ${queueDetails};
EXECUTE page_details('FL',ARRAY['registry/example']) \gset detail_
SELECT 1 / (jsonb_array_length(:'detail_points'::jsonb)=2)::integer;
PREPARE link(text,text,integer,text,text,integer,text,text) AS ${append};
PREPARE decision(text,text) AS ${latest};
EXECUTE state_snapshot('FL') \gset state_
EXECUTE link('FL','registry/example',0,'sample','example',1,'linked','fixture');
EXECUTE link('FL','registry/example',0,'sample','example',1,'linked','fixture');
EXECUTE link('FL','registry/example',1,'sample','example',1,'withdrawn','fixture');
EXECUTE decision('FL','registry/example') \gset link_
SELECT 1 / ( :link_revision=2 AND :'link_decision'='withdrawn' AND json_array_length(:'state_routes'::json)=1 )::integer;
PREPARE record_report(text,text,text,integer,text,jsonb) AS ${insert};
PREPARE find_report(text,text,text,text,text,integer,text,text,text) AS ${directory};
PREPARE queue(text,text,integer) AS ${listing};
SAVEPOINT check_core;
PREPARE core(text,text) AS ${coreReports};
EXECUTE record_report('FL','registry/example','extra-provideraddress',0,'fixture','{"topic":"provideraddress","status":"confirmed","value":"Fixture"}');
EXECUTE core('FL','registry/example') \gset core_
SELECT 1 / (:'core_topic'='providerAddress' AND :'core_value'='Fixture')::integer;
ROLLBACK TO check_core;
PREPARE versions(text,text) AS ${history};
EXECUTE record_report('FL','registry/example','extra-fleet',0,'fixture','{"topic":"fleet","status":"confirmed","equipment":"Test model","model":"Monitor","replacement":"2028"}');
EXECUTE find_report('ALL','fleet','model','2028','2028',0,'','confirmed','') \gset first_
EXECUTE find_report('FL','fleet','monitor','','',0,'','confirmed','model') \gset typed_
SELECT 1 / (:typed_total=1 AND EXISTS (
 SELECT FROM json_array_elements(:'typed_fieldCounts'::json) v
 WHERE v->>'field'='model' AND v->>'topic'='fleet' AND v->>'providers'='1'
))::integer;
EXECUTE find_report('ALL','all','','','',0,'','all','') \gset all_
EXECUTE record_report('FL','registry/example','extra-fleet',1,'fixture','{"topic":"fleet","status":"disputed"}');
EXECUTE find_report('ALL','fleet','model','2028','2028',0,'','confirmed','') \gset last_
EXECUTE find_report('ALL','fleet','','','',0,'12009','missing','') \gset gap_
SELECT 1 / (:gap_total=1 AND :gap_mapped=1 AND (:'gap_coverage'::json->0->>'confirmed')::integer=0)::integer;
EXECUTE queue('ALL','all',0) \gset queue_
EXECUTE versions('FL','registry/example') \gset history_
SELECT 1 / ( :first_total=1 AND :first_mapped=1 AND :all_total=2 AND :all_locations=2 AND :last_total=0 AND json_array_length(:'last_fieldCounts'::json)=0
 AND :queue_total=1 AND :queue_done=0 AND json_array_length(:'history_reviews'::json)=2 )::integer;
ROLLBACK;
`;
process.stdout.write(output);
