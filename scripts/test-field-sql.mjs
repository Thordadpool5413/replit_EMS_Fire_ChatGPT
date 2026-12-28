// Emit a transaction for the disposable integration database only.
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const code=read('artifacts/api-server/src/routes/fieldReview.ts').replace(/^import .*;$/gm,'').replace(/^export /gm,'');
const {directory,listing,history,insert}=Function(stripTypeScriptTypes(code)+';return {directory,listing,history,insert}')();
const output=String.raw`
BEGIN;
DO $$ BEGIN IF current_database()<>'atlas_ci' OR current_user<>'atlas_ci' THEN RAISE EXCEPTION 'Expected disposable test database'; END IF; END $$;
CREATE SCHEMA atlas_private;
CREATE TABLE atlas_private.profiles(state text,slug text,payload jsonb,PRIMARY KEY(state,slug));
${read('scripts/atlas-field-review.sql')}
INSERT INTO atlas_private.profiles VALUES ('FL','registry/example','{"name":"Fixture","points":[{}]}'),('OH','registry/example','{"name":"Other","points":[]}');
PREPARE record_report(text,text,text,integer,text,jsonb) AS ${insert};
PREPARE find_report(text,text,text,text,text,integer) AS ${directory};
PREPARE queue(text,text,integer) AS ${listing};
PREPARE versions(text,text) AS ${history};
EXECUTE record_report('FL','registry/example','extra-fleet',0,'fixture','{"topic":"fleet","status":"confirmed","equipment":"Test model","replacement":"2028"}');
EXECUTE find_report('ALL','fleet','model','2028','2028',0) \gset first_
EXECUTE find_report('ALL','all','','','',0) \gset all_
EXECUTE record_report('FL','registry/example','extra-fleet',1,'fixture','{"topic":"fleet","status":"disputed"}');
EXECUTE find_report('ALL','fleet','model','2028','2028',0) \gset last_
EXECUTE queue('ALL','all',0) \gset queue_
EXECUTE versions('FL','registry/example') \gset history_
SELECT 1 / ( :first_total=1 AND :first_mapped=1 AND :all_total=2 AND :all_locations=1 AND :last_total=0
 AND :queue_total=1 AND :queue_done=0 AND json_array_length(:'history_reviews'::json)=2 )::integer;
ROLLBACK;
`;
process.stdout.write(output);
