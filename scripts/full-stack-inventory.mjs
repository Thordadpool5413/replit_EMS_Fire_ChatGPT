import {gunzipSync} from 'node:zlib';
// Static inventory only. No database connection, credentials, source values or private payloads.
import ts from 'typescript';
import {traceModuleDependencies,resolveStaticRouteArgument} from './full-stack-dependency-trace.mjs';
import {readFileSync,readdirSync,mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join,dirname,normalize,basename} from 'node:path';
import {execFileSync} from 'node:child_process';
const files=(dir)=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name)):[join(dir,e.name)]);
const parse=p=>ts.createSourceFile(p,readFileSync(p,'utf8'),ts.ScriptTarget.Latest,true);
const walk=(node,fn)=>{fn(node);ts.forEachChild(node,n=>walk(n,fn));};
const line=(sf,n)=>sf.getLineAndCharacterOfPosition(n.getStart(sf)).line+1;
const schema='lib/db/src/schema/index.ts',db=parse(schema),tables=[];
walk(db,n=>{if(!ts.isVariableDeclaration(n)||!n.initializer||!ts.isCallExpression(n.initializer)||n.initializer.expression.getText(db)!=='pgTable')return;
 const [name,fields]=n.initializer.arguments;
 if(!ts.isStringLiteral(name)||!ts.isObjectLiteralExpression(fields))throw Error('Unrecognized table declaration');
 tables.push({table:name.text,symbol:n.name.getText(db),path:schema,line:line(db,n),fields:fields.properties.map(f=>({name:f.name?.getText(db),line:line(db,f),type:ts.isPropertyAssignment(f)?f.initializer.getText(db).split('(')[0]:null,status:'declared_not_runtime_verified'})),access:'restricted metadata; do not publish row values'});
});
const routeDir='artifacts/api-server/src/routes',front='artifacts/ems-territory-intelligence/src';
const provenance={
 gitHead:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
 trackedWorkingTreeChanged:Boolean(execFileSync('git',['status','--porcelain=v1','--untracked-files=no'],{encoding:'utf8'}).trim()),
 untrackedApplicationFiles:execFileSync('git',['ls-files','--others','--exclude-standard','-z','--',front,routeDir],{encoding:'utf8'}).split('\0').filter(Boolean).length,
 scope:'Files are read from the working tree. Release CI uses a checked-out revision. A local report can include changes beyond Git HEAD.',
};
const sources=files(front).filter(p=>/\.(ts|tsx)$/.test(p)&&!p.includes('.test.'));
const sourceText=new Map(sources.map(p=>[p,readFileSync(p,'utf8')]));
const endpoints=[],dynamic=[];
for(const p of files(routeDir).filter(p=>p.endsWith('.ts')&&!p.includes('.test.'))){
 const sf=parse(p);
 walk(sf,n=>{
 if(!ts.isCallExpression(n)||!ts.isPropertyAccessExpression(n.expression)||!['get','post','put','patch','delete','head','options'].includes(n.expression.name.text))return;
 const owner=n.expression.expression.getText(sf);if(!/router$/i.test(owner)&&!(owner==='retained'&&p===routeDir+'/retainedWorkspace.ts'))return;
 const routes=resolveStaticRouteArgument(n.arguments[0],sf);
 if(!routes?.length||routes.some(url=>!url.startsWith('/'))){dynamic.push({path:p,line:line(sf,n),method:n.expression.name.text.toUpperCase(),status:'dynamic_route_review'});return;}
 for(const relative of new Set(routes)){
  // Both route factories receive the authenticated retained subrouter.
  const nested=owner==='retained'||p===routeDir+'/fieldReview.ts'||p===routeDir+'/retainedIdentity.ts';
  const url=nested?'/agencies/retained'+relative:relative;
  const prefix=url.split('/:')[0];const candidates=[...sourceText].filter(([,s])=>prefix.length>1&&s.includes(prefix)).map(([p])=>p);
  endpoints.push({method:n.expression.name.text.toUpperCase(),route:url,path:p,line:line(sf,n),candidateConsumers:candidates,status:'static_reference_only'});
 }
 });
}
const spec=readFileSync('lib/api-spec/openapi.yaml','utf8');
const schemaFields=[];let section='',current='',op='',route='';
for(const [i,row] of spec.split('\n').entries()){
 if(/^\S/.test(row))section=row.split(':')[0];
 if(section==='paths'&&/^  \/.*:$/.test(row))route=row.trim().slice(0,-1);
 if(section==='paths'&&/^    (get|post|put|patch|delete|head|options):$/.test(row))op=row.trim().slice(0,-1);
 if(section==='paths'&&/^      operationId:/.test(row))schemaFields.push({kind:'operation',route,method:op,id:row.trim().slice(13).trim().replace(/^["']|["']$/g,''),line:i+1});
 if(section==='components'&&/^    [A-Za-z0-9_]+:$/.test(row))current=row.trim().slice(0,-1);
 if(section==='components'&&/^        [A-Za-z0-9_]+:$/.test(row))schemaFields.push({kind:'schema_field_candidate',schema:current,field:row.trim().slice(0,-1),line:i+1,status:'review_nested_schema'});
}
// A generated client hides its URL behind a named operation. Match imports
// and call sites independently of literal URL candidates, retaining locations.
const generatedMethods=new Map();
for(const op of schemaFields.filter(f=>f.kind==='operation')){
 const endpoint=endpoints.find(e=>e.route===op.route.replace(/\{([^}]+)\}/g,':$1')&&e.method===op.method.toUpperCase());
 if(!endpoint)continue;
 endpoint.operationId=op.id;
 endpoint.generatedClientCalls=[];
 for(const symbol of [op.id,'use'+op.id[0].toUpperCase()+op.id.slice(1)])generatedMethods.set(symbol,endpoint);
}
for(const [path,text] of sourceText){
 if(!text.includes('@workspace/api-client-react'))continue;
 const sf=parse(path),bindings=new Map();
 for(const node of sf.statements){
  if(!ts.isImportDeclaration(node)||node.moduleSpecifier.text!=='@workspace/api-client-react'||node.importClause?.isTypeOnly)continue;
  const names=node.importClause?.namedBindings;
  if(!names||!ts.isNamedImports(names))continue;
  for(const item of names.elements){
   const symbol=(item.propertyName??item.name).text;
   if(!item.isTypeOnly&&generatedMethods.has(symbol))bindings.set(item.name.text,symbol);
  }
 }
 walk(sf,node=>{
  if(!ts.isCallExpression(node)||!ts.isIdentifier(node.expression))return;
  const symbol=bindings.get(node.expression.text);
  if(!symbol)return;
  const endpoint=generatedMethods.get(symbol);
  endpoint.generatedClientCalls.push({path,line:line(sf,node),symbol,status:'static_call_only'});
  if(!endpoint.candidateConsumers.includes(path))endpoint.candidateConsumers.push(path);
 });
}
// Record named table imports and explicit column references. A router can
// serve several handlers, so a module import cannot certify each endpoint.
for(const table of tables){
 table.moduleReferences=[];
 for(const field of table.fields)field.references=[];
}
for(const path of files('artifacts/api-server/src').filter(p=>p.endsWith('.ts')&&!p.includes('.test.'))){
 const sf=parse(path),bindings=new Map();
 for(const node of sf.statements){
  if(!ts.isImportDeclaration(node)||node.moduleSpecifier.text!=='@workspace/db'||node.importClause?.isTypeOnly)continue;
  const names=node.importClause?.namedBindings;
  if(!names||!ts.isNamedImports(names))continue;
  for(const entry of names.elements){
   const table=tables.find(t=>t.symbol===(entry.propertyName??entry.name).text);
   if(!table||entry.isTypeOnly)continue;
   const local=entry.name.text;
   bindings.set(local,table);
   table.moduleReferences.push({path,local,line:line(sf,entry),status:'named_import_only'});
  }
 }
 walk(sf,node=>{
  if(!ts.isPropertyAccessExpression(node)||!ts.isIdentifier(node.expression))return;
  const table=bindings.get(node.expression.text);
  const field=table?.fields.find(f=>f.name===node.name.text);
  if(field)field.references.push({path,line:line(sf,node),status:'static_column_reference'});
 });
}
for(const endpoint of endpoints){
 endpoint.routerTableImports=tables.filter(t=>t.moduleReferences.some(m=>m.path===endpoint.path)).map(t=>t.table);
 if(!endpoint.route.startsWith('/branding/'))continue;
 const asset=endpoint.route.slice('/branding/'.length);
 for(const [path,text] of sourceText){
  if(text.includes('api/branding/')&&text.includes(asset)&&!endpoint.candidateConsumers.includes(path))endpoint.candidateConsumers.push(path);
 }
}
const modules=sources.filter(p=>/\/(services|utils|components|navigation|hooks)\//.test(p)).map(p=>{
 const sf=parse(p);const exports=[];walk(sf,n=>{if((ts.isFunctionDeclaration(n)||ts.isVariableStatement(n)||ts.isClassDeclaration(n))&&n.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)){const names=ts.isVariableStatement(n)?n.declarationList.declarations.map(d=>d.name.getText(sf)):[n.name?.getText(sf)];for(const name of names.filter(Boolean))exports.push({name,line:line(sf,n)});}});
 return {path:p,exports,status:'inventoried_not_behavior_verified'};
});
const tracked=execFileSync('git',['ls-files','-z'],{encoding:'utf8',maxBuffer:32*1024*1024}).split('\0').filter(Boolean);
const previousDataRoots=/^(research\/|artifacts\/ems-territory-intelligence\/(public\/(registry|data)\/|build\/data\/|src\/data\/))/;
const previousFileExtensions=/\.(json|gz|csv|zip|ts|pdf|xlsx|parquet)$/;
const datasetKinds=new Map();
for(const path of tracked){
 if(path.startsWith('scripts/data/evidence/')){
  datasetKinds.set(path,'retained_evidence_file');
 }else if(path.startsWith('artifacts/ems-territory-intelligence/public/registry/')&&path.endsWith('.b64')){
  datasetKinds.set(path,'encoded_registry_file');
 }else if(path==='scripts/fixtures/census-2026-county-identities.json'){
  datasetKinds.set(path,'build_reference_file');
 }else if(previousDataRoots.test(path)&&previousFileExtensions.test(path)){
  datasetKinds.set(path,'previous_scope_file');
 }
}
const datasetPaths=[...datasetKinds.keys()];
const pathSet=new Set(datasetPaths),trackedPathSet=new Set(tracked),byBase=new Map(),references=new Map();
for(const p of datasetPaths){const base=basename(p),paths=byBase.get(base)??[];paths.push(p);byBase.set(base,paths);}
const code=tracked.filter(p=>/^(artifacts\/(api-server|ems-territory-intelligence)\/|lib\/|scripts\/)/.test(p)&&/\.(ts|tsx|mts|mjs|js|py)$/.test(p)&&!p.includes('/evidence/')&&!p.includes('.test.'));
function record(path,consumer,kind){
 const refs=references.get(path)??new Map();
 refs.set(consumer+'|'+kind,{consumer,kind});
 references.set(path,refs);
}
for(const p of code){
 const content=readFileSync(p,'utf8');
 // Match only complete literal file references. Variable-built shard paths
 // remain review items; a reference does not prove runtime consumption.
 for(const m of content.matchAll(/['"]([^'"\n]{1,400}\.(?:json|gz|csv|zip|pdf|xlsx|parquet|b64))['"]/g)){
  const value=m[1];if(value.includes('://'))continue;
  const relative=normalize(join(dirname(p),value)),direct=normalize(value);
  const exact=pathSet.has(relative)?relative:pathSet.has(direct)?direct:undefined;
  if(exact)record(exact,p,'exact_static_path');
  else for(const candidate of byBase.get(basename(value))??[])record(candidate,p,'basename_candidate');
 }
}
const datasets=datasetPaths.map(path=>{
 const consumers=[...(references.get(path)?.values()??[])];
 return {path,inventoryKind:datasetKinds.get(path),consumers,status:consumers.some(r=>r.kind==='exact_static_path')?'exact_static_reference_not_runtime_verified':consumers.length?'candidate_reference_review':'no_literal_reference_review_dynamic_or_documentary'};
});
const fileCountsByKind=Object.fromEntries(
 ['previous_scope_file','retained_evidence_file','encoded_registry_file','build_reference_file'].map(kind=>[kind,datasets.filter(row=>row.inventoryKind===kind).length]),
);
const datasetInventory={
 scope:'Tracked files in the previous data roots, scripts/data/evidence, encoded public registry assets and the Census county identity reference used by the catalog build. Evidence folders can include originals, manifests and derived diagnostics. Sources and runtime delivery require separate measures.',
 fileCountsByKind,
};
const workspacePackages={};
for(const p of tracked.filter(p=>/^(lib|artifacts)\/.+\/package\.json$/.test(p))){
 const pkg=JSON.parse(readFileSync(p,'utf8'));
 if(typeof pkg.name==='string'&&pkg.name.startsWith('@workspace/'))workspacePackages[pkg.name]={directory:dirname(p),exports:pkg.exports};
}
const graphPaths=tracked.filter(p=>/^(artifacts\/(api-server|ems-territory-intelligence)\/|lib\/|scripts\/|shared\/)/.test(p)&&!p.includes('/evidence/'));
const dependencyTrace=traceModuleDependencies({paths:graphPaths,trackedPaths:tracked,read:p=>readFileSync(p,'utf8'),packages:workspacePackages,roots:{frontend:'artifacts/ems-territory-intelligence/src/main.tsx',api:'artifacts/api-server/src/index.ts',build:'artifacts/ems-territory-intelligence/vite.config.ts','build-worker':'artifacts/ems-territory-intelligence/build/assembleProviders.ts'}});
const reach=new Map(dependencyTrace.nodes.map(n=>[n.path,n.reachableFrom]));
for(const item of modules)item.staticEntryPaths=reach.get(item.path)??[];
for(const endpoint of endpoints){endpoint.backendEntryPaths=reach.get(endpoint.path)??[];endpoint.candidateConsumerEntryPaths=endpoint.candidateConsumers.map(path=>({path,staticEntryPaths:reach.get(path)??[]}));}
// Exact module/asset imports are stronger evidence than basename candidates.
const incoming=new Map();
for(const edge of dependencyTrace.edges){
 if(!edge.target||!pathSet.has(edge.target))continue;
 const list=incoming.get(edge.target)??[];
 list.push({path:edge.from,line:edge.line,kind:edge.kind,typeOnly:edge.typeOnly,assetMode:edge.assetMode??null,staticEntryPaths:reach.get(edge.from)??[]});
 incoming.set(edge.target,list);
}
for(const item of datasets){
 for(const consumer of item.consumers)consumer.staticEntryPaths=reach.get(consumer.consumer)??[];
 item.importReferences=incoming.get(item.path)??[];
}
// Resolve exact literal or template route references in shared clients rather
// than treating a common URL prefix as proof of a frontend consumer.
const routeKey=value=>value.replace(/\$\{[^}]+\}|:[A-Za-z_][A-Za-z0-9_]*/g,':param').split('?')[0];
for(const endpoint of endpoints){
 const expected=routeKey('/api'+(endpoint.route==='/'?'':endpoint.route));
 endpoint.sharedClientReferences=[];
 for(const p of tracked.filter(p=>/^lib\/(api-client-react|replit-auth-web)\/src\/.+\.ts$/.test(p))){
  const sf=parse(p);
  walk(sf,n=>{
   if(!ts.isStringLiteral(n)&&!ts.isNoSubstitutionTemplateLiteral(n)&&!ts.isTemplateExpression(n))return;
   const value=ts.isTemplateExpression(n)?n.head.text+n.templateSpans.map(span=>':param'+span.literal.text).join(''):n.text;
   if(!value.startsWith('/api'))return;
   if(routeKey(value)!==expected&&!(expected==='/api'&&routeKey(value)==='/api/'))return;
   endpoint.sharedClientReferences.push({path:p,line:line(sf,n),staticEntryPaths:reach.get(p)??[],status:'exact_client_route_reference_not_runtime_verified'});
  });
 }
}
// Match whole URL shapes. A route reference alone cannot establish HTTP verb or execution.
const frontendRoutes=new Map();
const clientCalls=new Map(Object.entries({
 '/fema/afg-grants':'useGetAfgGrants','/ems-registry/matches':'useGetEmsRegistryMatches',
 '/fire-registry/matches':'useGetFireRegistryMatches','/geography/nri-county-context':'useGetNriCountyContext',
 '/providers/verify-live':'useVerifyProviderLive','/gemini/chat':'useSendTerritoryResearchMessage',
 '/gemini/maps-grounding':'useSearchGroundedPlaces',
}));
for(const path of sources){
 const sf=parse(path);
 const bindings=new Map();
 function shape(n){
  if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n))return n.text;
  if(ts.isTemplateExpression(n))return n.head.text+n.templateSpans.map(span=>':param'+span.literal.text).join('');
  if(ts.isIdentifier(n))return bindings.get(n.text)??':param';
  if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.PlusToken){
   const left=shape(n.left);
   if(ts.isParenthesizedExpression(n.right)&&ts.isConditionalExpression(n.right.expression)){
    const {whenTrue,whenFalse}=n.right.expression;
    if([whenTrue,whenFalse].every(v=>shape(v)===''||shape(v).startsWith('?')))return left;
   }
   return left+shape(n.right);
  }
  return ':param';
 }
 walk(sf,n=>{
  if(ts.isVariableDeclaration(n)&&ts.isIdentifier(n.name)&&n.initializer&&n.name.text==='url'){
   const value=shape(n.initializer);
   if(value.startsWith('/api/'))bindings.set(n.name.text,value);
  }
  const add=(key,kind)=>{
   if(!frontendRoutes.has(key))frontendRoutes.set(key,[]);
   frontendRoutes.get(key).push({path,line:line(sf,n),kind,staticEntryPaths:reach.get(path)??[]});
  };
  if(ts.isCallExpression(n)&&ts.isIdentifier(n.expression)&&n.expression.text.startsWith('use'))
   add(n.expression.text,'hook_call');
  const plus=node=>node&&ts.isBinaryExpression(node)&&node.operatorToken.kind===ts.SyntaxKind.PlusToken;
  if(plus(n.parent)||(!plus(n)&&!ts.isStringLiteral(n)&&!ts.isNoSubstitutionTemplateLiteral(n)&&!ts.isTemplateExpression(n)))return;
  let value=shape(n);
  if(path.endsWith('/replitAgencyApi.ts')&&value.startsWith('/agencies'))value='/api'+value;
  if(path.endsWith('/sharedEvidenceReplit.ts')&&value===''&&ts.isCallExpression(n.parent)&&n.parent.arguments[2]===n&&n.parent.expression.getText(sf)==='request')value='/api/evidence';
  if(path.endsWith('/sharedEvidenceReplit.ts')&&value.startsWith('/workspaces/'))value='/api/evidence'+value;
  if(value.startsWith('/api/'))add(routeKey(value),'url_shape');
 });
}
const tableSymbols=new Map(tables.map(t=>[t.symbol,t]));
for(const table of tables)table.backendReferences=[];
for(const path of tracked.filter(p=>p.startsWith('artifacts/api-server/src/')&&p.endsWith('.ts')&&!p.includes('.test.'))){
  const sf=parse(path);
  const aliases=new Map();
  for(const statement of sf.statements){
   if(!ts.isImportDeclaration(statement)||statement.moduleSpecifier.text!=='@workspace/db')continue;
   const imports=statement.importClause?.namedBindings;
   if(!imports||!ts.isNamedImports(imports))continue;
   for(const spec of imports.elements){
    const table=tableSymbols.get((spec.propertyName??spec.name).text);
    if(table)aliases.set(spec.name.text,table);
   }
  }
  walk(sf,n=>{
   const table=ts.isIdentifier(n)&&aliases.get(n.text);
   if(table&&!ts.isImportSpecifier(n.parent))
    table.backendReferences.push({path,line:line(sf,n),staticEntryPaths:reach.get(path)??[]});
  });
}
for(const endpoint of endpoints){
 endpoint.frontendReferences=[
  ...(endpoint.generatedClientCalls??[]).map(c=>({...c,kind:'generated_operation_call',staticEntryPaths:reach.get(c.path)??[]})),
  ...(frontendRoutes.get(routeKey('/api'+endpoint.route))??[]),
  ...(frontendRoutes.get(clientCalls.get(endpoint.route))??[])];
 endpoint.routeModuleTables=tables.filter(t=>t.backendReferences.some(r=>r.path===endpoint.path)).map(t=>t.table);
 endpoint.review=endpoint.frontendReferences.some(r=>r.staticEntryPaths.length)
  ?'reachable_reference_check_method_and_runtime':'inspect_indirect_or_server_only';
}
// Inventory legacy literals without executing modules or copying private record values.
// Route purpose is separate from observation of a live request.
const routePurposes=new Map([
 ['/agencies/:agencyId/working-pipeline',['retired_workspace_endpoint','artifacts/api-server/src/routes/index.ts']],
 ['/auth/user',['session','lib/replit-auth-web/src/use-auth.ts']],
 ['/login',['login_redirect','lib/replit-auth-web/src/use-auth.ts']],
 ['/logout',['logout_redirect','lib/replit-auth-web/src/use-auth.ts']],
 ['/callback',['auth_callback',null]],
 ['/branding/opening-splash-v1.mp4',['video',front+'/components/OpeningSplash.tsx']],
 ['/branding/opening-splash-mobile-v1.mp4',['video',front+'/components/OpeningSplash.tsx']],
 ['/agencies/:agencyId/authority-coverage',['conditional_coverage',front+'/services/authorityWorkspace.ts']],
 ['/agencies/:agencyId/facilities/:parentId/equipment-lifecycle',['filtered_endpoint_alternative',front+'/components/profile/ReviewedLifecycleTimeline.tsx']],
 ['/readyz/retained',['retained_readiness',null]],
 ['/',['service_root',null]],['/readyz',['readiness',null]],['/readyz/workspace',['workspace_readiness',null]],
]);
for(const endpoint of endpoints){
 const purpose=routePurposes.get(endpoint.route);
 endpoint.classification=purpose?{purpose:purpose[0],relatedModule:purpose[1]??endpoint.path,
  evidence:purpose[0]==='filtered_endpoint_alternative'?'Timeline reads equipment-conversion including acquisition, service and warranty fields. No direct lifecycle request inferred.':'Static review only.'}
  :{purpose:endpoint.frontendReferences.some(r=>r.staticEntryPaths.length)?'frontend_reference':'needs_review',relatedModule:null};
}
for(const table of tables){
 table.classification=table.backendReferences.length?'api_module_reference':'needs_review';
 if(!table.backendReferences.length&&table.table==='workspace_preferences')table.classification='schema_only_no_observed_consumer';
 if(!table.backendReferences.length&&table.table==='imported_legacy_records'){
  const importer='scripts/src/import-replit-records.ts';
  if(readFileSync(importer,'utf8').includes('insert into imported_legacy_records')){
   table.classification='restricted_import_write_no_observed_api_read';
   table.importer=importer;
  }
 }
}
const countyRows=JSON.parse(gunzipSync(readFileSync(front+'/data/all-counties-database.json.gz')).toString('utf8'));
const countyIndex=new Map(countyRows.map(c=>[c.countyFips,c]));
const countyComparison={matched:0,unmatched:[],fields:{}};
const legacySources=[];
const legacyKeys=new Map();
const registryByState=new Map();
const legacyAgencyReview=[];
const normalizedLabel=value=>String(value??'').trim().toLowerCase().replace(/\s+/g,' ');
function compareLegacyAgency(row,path,sf){
 const values=new Map();
 for(const prop of row.properties){
  if(ts.isPropertyAssignment(prop)&&ts.isIdentifier(prop.name)&&ts.isStringLiteral(prop.initializer))
   values.set(prop.name.text,prop.initializer.text);
 }
 const state=values.get('stateCode'),name=normalizedLabel(values.get('name')),city=normalizedLabel(values.get('city'));
 const result={path,line:line(sf,row),status:'missing_identity',matches:0,identifierMatches:0};
 if(!state||!name||!city||!/^[A-Z]{2}$/.test(state))return result;
 if(!registryByState.has(state)){
  const file=front.replace(/\/src$/,'')+'/public/registry/national/'+state+'.json';
  if(!existsSync(file))return {...result,status:'missing_registry'};
  registryByState.set(state,JSON.parse(readFileSync(file,'utf8')));
 }
 const records=registryByState.get(state);
 const matches=records.filter(r=>r[3]===state&&normalizedLabel(r[2])===name&&normalizedLabel(r[4])===city);
 const fdid=values.get('fdid')?.trim().toUpperCase().replace(new RegExp('^'+state+'-'),'');
 const ids=fdid?records.filter(r=>r[0]==='usfa:'+state+':'+fdid):[];
 result.matches=matches.length;
 result.identifierMatches=ids.length;
 result.status=matches.length>1||ids.length>1?'ambiguous':
  matches.length===1&&ids.includes(matches[0])?'concordant_review_only':
  ids.length&&matches.length?'conflict':ids.length?'identifier_only':matches.length?'name_city_only':'no_exact_key';
 return result;
}
for(const name of ['allCountiesDirectory','allStatesAgenciesData','nationalAgenciesData']){
 const path=front+'/data/'+name+'.ts',sf=parse(path);
 const fields=new Map(),keys=new Set();
 let rows=0,duplicateKeys=0,sharedWithEarlierSource=0,missingKeys=0;
 for(const statement of sf.statements){
  if(!ts.isVariableStatement(statement))continue;
  for(const decl of statement.declarationList.declarations){
   if(!decl.initializer||!ts.isArrayLiteralExpression(decl.initializer))continue;
   for(const row of decl.initializer.elements){
    if(!ts.isObjectLiteralExpression(row))continue;
    rows++;
    if(name!=='allCountiesDirectory')legacyAgencyReview.push(compareLegacyAgency(row,path,sf));
    let key;
    for(const prop of row.properties){
     if(!ts.isPropertyAssignment(prop)||!ts.isIdentifier(prop.name))continue;
     const field=prop.name.text;
     fields.set(field,(fields.get(field)??0)+1);
     if(field===(name==='allCountiesDirectory'?'countyFips':'id')&&ts.isStringLiteral(prop.initializer))
      key=field+'-'+prop.initializer.text;
    }
    if(!key){missingKeys++;continue;}
    if(name==='allCountiesDirectory'){
     const fips=key.slice('countyFips-'.length),current=countyIndex.get(fips);
     if(!current)countyComparison.unmatched.push(fips);
     else{
      countyComparison.matched++;
      for(const prop of row.properties){
       if(!ts.isPropertyAssignment(prop)||!ts.isIdentifier(prop.name)||!ts.isNumericLiteral(prop.initializer))continue;
       const field=prop.name.text;
       const counts=countyComparison.fields[field]??={equal:0,different:0,absent:0};
       const value=current[field];
       counts[value==null?'absent':value===Number(prop.initializer.text)?'equal':'different']++;
      }
     }
    }
    if(keys.has(key))duplicateKeys++;
    else if(legacyKeys.has(key))sharedWithEarlierSource++;
    keys.add(key);
   }
  }
 }
 for(const key of keys)legacyKeys.set(key,path);
 legacySources.push({path,rows,distinctKeys:keys.size,missingKeys,duplicateKeys,sharedWithEarlierSource,
  fieldOccurrences:Object.fromEntries(fields),scope:'Literal field presence only. No canonical identity or ownership inferred.'});
}
const loaderPath='generated-artifacts/provider-intelligence/build-loader-reads.json';
let buildLoaderReceipt={status:'not_collected',scope:'Shared build loader receipts only; no browser or external runtime claim.'};
if(existsSync(loaderPath)){
 const receipt=JSON.parse(readFileSync(loaderPath,'utf8'));
 if(receipt.schemaVersion!==1||receipt.sourceCommit!==provenance.gitHead||!Array.isArray(receipt.reads)||receipt.states!==51||!Number.isSafeInteger(receipt.profiles)||receipt.profiles<=0)throw Error('Build loader receipt revision or population mismatch');
 const modulesRead=new Set(receipt.catalogModules??[]);
 if(receipt.catalogModules!==undefined&&(!Array.isArray(receipt.catalogModules)||modulesRead.size!==receipt.catalogModules.length||
    [...modulesRead].some(p=>typeof p!=='string'||!trackedPathSet.has(p)||!pathSet.has(p)))) throw Error('Invalid catalog module receipt');
 if(process.argv.includes('--require-build-loader-receipt')&&!modulesRead.has('artifacts/ems-territory-intelligence/src/data/nationalAmbulanceReconciliation.json'))throw Error('National assembly import receipt missing');
 const reads=new Map();
 for(const row of receipt.reads){
  if(!['generated','retained'].includes(row.kind)||typeof row.asset!=='string'||!/^[-A-Za-z0-9_./]+$/.test(row.asset)||row.asset.split('/').includes('..')||![row.success,row.missing,row.failed].every(v=>Number.isSafeInteger(v)&&v>=0))throw Error('Invalid build loader receipt');
  const key=row.kind+':'+row.asset;if(reads.has(key))throw Error('Duplicate build loader receipt');reads.set(key,row);
 }
 const direct=new Map();
 if(receipt.directReads!==undefined&&!Array.isArray(receipt.directReads))throw Error('Invalid direct filesystem receipt');
 if(process.argv.includes('--require-build-loader-receipt')&&!receipt.directReads?.length)throw Error('Required direct filesystem receipts missing');
 for(const row of receipt.directReads??[]){
  if(typeof row.asset!=='string'||!/^[-A-Za-z0-9_./]+$/.test(row.asset)||row.asset.split('/').some(p=>p==='..'||!p)||![row.success,row.missing,row.failed].every(v=>Number.isSafeInteger(v)&&v>=0)||direct.has(row.asset))throw Error('Invalid or duplicate direct filesystem receipt');
  direct.set(row.asset,row);
 }
 for(const item of datasets){
  const r=reads.get('retained:'+item.path),d=direct.get(item.path);
  item.buildLoaderReceipt=r?{status:r.success?'read_success_observed':'read_not_successful',success:r.success,missing:r.missing,failed:r.failed}:{status:'not_observed_by_shared_build_loader'};
  item.directBuildReadReceipt=d?{status:d.success?'read_success_observed':'read_not_successful',success:d.success,missing:d.missing,failed:d.failed}:{status:'not_observed_by_instrumented_direct_reader'};
  item.catalogModuleLoaded=modulesRead.has(item.path);
  item.runtimeReadStatus=r?.success||d?.success?'build_read_observed':r||d?'build_read_attempt_without_success':'no_build_read_observed';
 }
 buildLoaderReceipt={status:'collected',sourceCommit:receipt.sourceCommit,profiles:receipt.profiles,states:receipt.states,scope:receipt.scope,trackedDatasetsRead:datasets.filter(d=>d.buildLoaderReceipt.status==='read_success_observed').length,generatedAssetsRead:receipt.reads.filter(r=>r.kind==='generated'&&r.success>0).length,retainedAssetsRead:receipt.reads.filter(r=>r.kind==='retained'&&r.success>0).length,directAssetsRead:[...direct.values()].filter(r=>r.success>0).length,trackedDirectDatasetsRead:datasets.filter(d=>d.directBuildReadReceipt.status==='read_success_observed').length,trackedDatasetsReadByEither:datasets.filter(d=>d.runtimeReadStatus==='build_read_observed').length,trackedDatasetsWithoutObservedBuildRead:datasets.filter(d=>d.runtimeReadStatus!=='build_read_observed').length};
}else if(process.argv.includes('--require-build-loader-receipt'))throw Error('Required national build loader receipt missing');
// Review indexed assets against their actual tracked manifest membership.
// These dispositions document scope and consumer contracts, not per-record rendering.
const appRoot='artifacts/ems-territory-intelligence/';
const indexed=new Map();
for(const family of ['national','nppes','usfa-stations']){
 const dir=appRoot+'public/registry/'+family+'/',manifestPath=dir+'index.json';
 const index=JSON.parse(readFileSync(manifestPath,'utf8'));
 if(!Array.isArray(index.chunks))throw Error('Invalid registry manifest: '+manifestPath);
 const seen=new Set();
 for(const chunk of index.chunks){
  if(typeof chunk.file!=='string'||!/^[A-Za-z0-9_.-]+$/.test(chunk.file)||chunk.file==='.'||chunk.file==='..'||seen.has(chunk.file)||!pathSet.has(dir+chunk.file))throw Error('Invalid or missing indexed registry asset: '+manifestPath);
  seen.add(chunk.file);
  const outside=family==='national'&&!Object.hasOwn(index.byState,chunk.state);
  const consumer=appRoot+'src/services/'+(family==='national'?'nationalSourceDirectory.ts':family==='nppes'?'bulkRegistryStore.ts':'usfaStationCatalog.ts');
  const purpose=outside?'retained_outside_51_jurisdiction_catalog':family==='usfa-stations'?'review_only_historical_station_evidence':family==='nppes'?'optional_bulk_registry_candidate_import':'indexed_national_registry_input';
  indexed.set(dir+chunk.file,{manifest:manifestPath,state:chunk.state,consumer,consumerEntryPaths:reach.get(consumer)??[],purpose});
 }
 if(family==='usfa-stations'){
  if(index.publication!=='review-only'||index.endUserValidationRequired!==true)throw Error('Historical station publication scope changed; review required');
  const consumer=appRoot+'src/services/usfaStationCatalog.ts';
  indexed.set(manifestPath,{manifest:manifestPath,consumer,consumerEntryPaths:reach.get(consumer)??[],purpose:'review_only_historical_station_evidence'});
 }
}
// Explicitly disposition the previously unclassified retained inputs. These
// contracts specify source role and remaining work, not runtime certification.
// Unknown new files still enter the unresolved queue. Preserve legacy records
// but fail closed if a production entrypoint starts consuming their claims.
const reviewedSourceContracts=new Map(Object.entries({
  "artifacts/ems-territory-intelligence/public/data/medicaid/areas.json": {
    "purpose": "browser_geographic_source_contract",
    "scope": "Published billing-organization area totals, not transport geography or individual provider revenue.",
    "consumer": "artifacts/ems-territory-intelligence/src/services/medicaidAreaEvidence.ts",
    "remainingVerification": "Actual live consumer and exact deployment remain unverified; existing retained area tests exercise the loader."
  },
  "artifacts/ems-territory-intelligence/public/data/national-public-aed-coverage.json": {
    "purpose": "browser_geographic_source_contract",
    "scope": "Community-mapped AED geography, not provider inventory or complete site census.",
    "consumer": "artifacts/ems-territory-intelligence/src/components/RegionalAedSources.tsx",
    "remainingVerification": "Verify exact snapshot selection, original aggregate values and browser delivery."
  },
  "artifacts/ems-territory-intelligence/public/data/public-provider-evidence-coverage.json": {
    "purpose": "browser_geographic_source_contract",
    "scope": "Dated historical source listing audit, not current canonical provider denominator.",
    "consumer": "artifacts/ems-territory-intelligence/src/components/PublicProviderEvidenceCoverage.tsx",
    "remainingVerification": "Verify historical snapshot and live presentation independently of canonical coverage."
  },
  "artifacts/ems-territory-intelligence/public/registry/state-ems-review/TX-location-index.json": {
    "purpose": "review_only_browser_source_contract",
    "scope": "Texas historical location manifest; explicitly review-only.",
    "consumer": "artifacts/ems-territory-intelligence/src/services/texasLocationReview.ts",
    "remainingVerification": "Verify exact index and candidate bindings; no station promotion."
  },
  "artifacts/ems-territory-intelligence/public/registry/state-ems-review/TX-location-review.json": {
    "purpose": "review_only_browser_source_contract",
    "scope": "Texas historical candidate observations; not current stations.",
    "consumer": "artifacts/ems-territory-intelligence/src/services/texasLocationReview.ts",
    "remainingVerification": "Verify exact source hash and review-only consumer behavior."
  },
  "artifacts/ems-territory-intelligence/public/data/us-counties-boundaries.json": {
    "purpose": "maintenance_reference_contract",
    "scope": "Geographic boundary reference used for validation and regeneration.",
    "consumer": "scripts/check-county-identities.mjs",
    "remainingVerification": "Verify each applicable boundary consumer and current source edition."
  },
  "artifacts/ems-territory-intelligence/src/data/county-geography-manifest.json": {
    "purpose": "maintenance_reference_contract",
    "scope": "Geographic maintenance and provenance manifest.",
    "consumer": "scripts/repair-county-geography.py",
    "remainingVerification": "Verify repair input and derived geography; do not infer runtime display from manifest."
  },
  "artifacts/ems-territory-intelligence/src/data/ct-legacy-counties.json": {
    "purpose": "maintenance_reference_contract",
    "scope": "Historical Connecticut county crosswalk, not current planning-region identities.",
    "consumer": "scripts/check-county-identities.mjs",
    "remainingVerification": "Verify current geography and historical crosswalk semantics."
  },
  "artifacts/ems-territory-intelligence/src/data/reviewedFloridaFederalRecipientLink.json": {
    "purpose": "reviewed_crosswalk_input_contract",
    "scope": "Exact reviewed legal recipient/NPI/state license crosswalk input.",
    "consumer": "scripts/build-provider-site-aliases.py",
    "remainingVerification": "Verify generated alias and actual source-specific consumer; no additional identity propagation."
  },
  "artifacts/ems-territory-intelligence/src/data/allCountiesDirectory.ts": {
    "purpose": "retained_unverified_legacy_no_delivery",
    "scope": "Historical hard-coded county metrics without per-observation source, denominator or reporting period.",
    "remainingVerification": "Retain; do not use as verified county demographics, volumes or clinical measures."
  },
  "artifacts/ems-territory-intelligence/src/data/allStatesAgenciesData.ts": {
    "purpose": "retained_unverified_legacy_no_delivery",
    "scope": "Historical hard-coded provider operational, financial, clinical and equipment assertions without per-record evidence.",
    "remainingVerification": "Retain; never reintroduce as verified account evidence."
  },
  "artifacts/ems-territory-intelligence/src/data/nationalAgenciesData.ts": {
    "purpose": "retained_unverified_legacy_no_delivery",
    "scope": "Historical hard-coded provider fleet, clinical and commercial claims without per-observation evidence.",
    "remainingVerification": "Retain; never reintroduce as verified account evidence."
  },
  "research/authoritative-geography-followup-2-2026-12-05.json": {
    "purpose": "retained_research_value_reconciliation_pending",
    "scope": "Retained provider geography research followup; source candidates are not automatically approved assignments.",
    "remainingVerification": "Reconcile individual original evidence to the existing reviewed geography projection."
  },
  "research/authoritative-geography-followup-2026-12-05.json": {
    "purpose": "retained_research_value_reconciliation_pending",
    "scope": "Retained provider geography research followup; not an authorization for publication.",
    "remainingVerification": "Reconcile exact source-native values and consumer delivery."
  },
  "research/clinical-intelligence/physician-npi-candidates-2026-12-02.json": {
    "purpose": "retained_research_value_reconciliation_pending",
    "scope": "Physician NPI identity research; explicitly authorized professional names and NPIs as unconfirmed original-state candidates; no license, source URL, county or provider affiliation.",
    "consumer": "artifacts/ems-territory-intelligence/build/assembleProviders.ts",
    "remainingVerification": "Verify exact allowlisted rows and geography consumer; preserve unconfirmed status and prohibit medical oversight relationship promotion."
  },
  "research/financial-intelligence/municipal-monitor-purchasing-observations-2026-12-02.json": {
    "purpose": "retained_research_value_reconciliation_pending",
    "scope": "Retained selected municipal purchasing observations; later lifecycle source documents remain authoritative.",
    "consumer": "artifacts/ems-territory-intelligence/src/services/retainedMunicipalPurchasing.ts",
    "remainingVerification": "Replay every original research field on exact existing provider/project source bindings; verify canonical, geographic, functional and preparation delivery separately from lifecycle qualification and production."
  },
  "research/leadership/municipal-leadership-2026-11-25.json": {
    "purpose": "retained_research_value_reconciliation_pending",
    "scope": "Municipal decision maker evidence review; not a verified current title census.",
    "consumer": "artifacts/ems-territory-intelligence/src/data/providerLeadership.ts",
    "remainingVerification": "Replay retained contact records and explicit authority/validation limitations through the canonical People and shared source paths; verify exact deployment separately. Current roles remain for field confirmation."
  },
  "research/idaho-emsave-fy2027-source-receipt.json": {
    "purpose": "maintenance_reference_contract",
    "scope": "Historical acquisition and source-integrity receipt for the pinned FY2027 Idaho EMSAVE award edition. Not a separate award population, current recipient review count, available funds or runtime claim.",
    "consumer": "artifacts/ems-territory-intelligence/build/importIdahoEmsAwards.ts",
    "remainingVerification": "Validate receipt against the pinned importer and retained edition; replay original binary and individually reviewed award rows through public/saved consumers."
  },
  "research/provider-evidence-source-inventory.csv": {
    "purpose": "research_source_catalog_contract",
    "scope": "Historical source discovery catalog, not imported provider observations.",
    "remainingVerification": "Keep source acquisition/availability distinct from value delivery."
  },
  "research/provider-evidence-source-inventory.json": {
    "purpose": "research_source_catalog_contract",
    "scope": "Historical source discovery catalog used for source coverage methodology.",
    "consumer": "scripts/map-provider-source-coverage.mts",
    "remainingVerification": "Verify inventory entries against current retained and acquired source evidence."
  },
  "research/sources.json": {
    "purpose": "research_source_catalog_contract",
    "scope": "Research source references, not an imported national fact population.",
    "remainingVerification": "Preserve source locators and acquisition status; verify applicable original evidence separately."
  }
}));
for(const [source,contract] of reviewedSourceContracts){
 if(!pathSet.has(source)||!datasets.some(d=>d.path===source))throw Error('Reviewed source inventory changed: '+source);
 // Source membership is a dataset invariant; consumer membership is a repository invariant.
 if(contract.consumer&&!trackedPathSet.has(contract.consumer))throw Error('Documented source consumer changed: '+source);
}
// The acquisition receipt is provenance, not another financial input. Check its
// immutable edition against the retained rows, without treating acquisition-time
// recipient review counts as the latest provider-link population.
{
 const receipt=JSON.parse(readFileSync('research/idaho-emsave-fy2027-source-receipt.json','utf8'));
 const importer=readFileSync(appRoot+'build/importIdahoEmsAwards.ts','utf8');
 const rows=JSON.parse(readFileSync(appRoot+'src/data/idahoEmsaveFy2027AwardRecords.json','utf8'));
 const edition=importer.match(/export const idahoFy2027AwardSource = \{ sha256: '([a-f0-9]{64})', layoutSha256: '([a-f0-9]{64})', url: '([^']+)' \}/);
 if(receipt.schemaVersion!==1||receipt.state!=='ID'||!edition||
    receipt.pdfSha256!==edition[1]||receipt.layoutSha256!==edition[2]||receipt.sourceUrl!==edition[3]||
    !Array.isArray(rows)||rows.length!==receipt.sourceRows||
    new Set(rows.map(row=>row.recordId)).size!==rows.length||
    rows.some(row=>row.state!=='ID'||row.cycle!=='FY2027'||row.documentId!=='ID:sha256:'+receipt.pdfSha256||
      row.recordId!==row.documentId+':'+row.rowId||row.sourceUrl!==receipt.sourceUrl||
      !Number.isFinite(row.reportedAward)||row.reportedAward<=0)||
    rows.reduce((sum,row)=>sum+Math.round(row.reportedAward*100),0)!==receipt.awardCents||
    ![receipt.sourceRows,receipt.reviewedRows,receipt.heldRows,receipt.reviewedAwardCents,receipt.awardCents].every(v=>Number.isSafeInteger(v)&&v>=0)||
    receipt.reviewedRows+receipt.heldRows!==receipt.sourceRows||receipt.reviewedAwardCents>receipt.awardCents)
  throw Error('Idaho FY2027 acquisition receipt does not reconcile to the pinned retained edition');
}
for(const item of datasets){
 const index=indexed.get(item.path),imports=item.importReferences.filter(r=>!r.typeOnly&&r.staticEntryPaths.length);
 const contract=reviewedSourceContracts.get(item.path);
 if(contract){
  item.sourceDispositionContract=contract;
  if(contract.purpose==='retained_unverified_legacy_no_delivery'&&(imports.length||item.runtimeReadStatus==='build_read_observed'||item.consumers.some(r=>r.staticEntryPaths.length&&r.kind==='exact_static_path')))throw Error('Unverified legacy data entered a production consumer: '+item.path);
  if(['browser_geographic_source_contract','review_only_browser_source_contract'].includes(contract.purpose)&&!(reach.get(contract.consumer)??[]).includes('frontend'))throw Error('Reviewed browser source lost its static frontend path: '+item.path);
 }
 let disposition;
 if(item.catalogModuleLoaded&&contract?.purpose==='retained_unverified_legacy_no_delivery')throw Error('Legacy dataset loaded by catalog: '+item.path);
 if(item.runtimeReadStatus==='build_read_observed')disposition='build_read_observed';
 else if(item.runtimeReadStatus==='build_read_attempt_without_success')disposition='read_failure_requires_investigation';
 else if(item.catalogModuleLoaded)disposition='catalog_module_loaded';
 else if(imports.length)disposition='exact_reachable_import_not_runtime_verified';
 else if(index)disposition=index.purpose;
 else if(/\.test\.[^.]+$/.test(item.path))disposition='test_source_not_production_dataset';
 else if(item.importReferences.some(r=>r.typeOnly&&r.staticEntryPaths.length))disposition='type_contract_not_value_delivery';
 else if(item.inventoryKind==='retained_evidence_file')disposition='retained_documentary_lineage_requires_review';
 else if(contract)disposition=contract.purpose;
 else disposition='unresolved_consumer_or_source_disposition';
 item.disposition=disposition;
 if(index)item.indexedSourceContract=index;
}
const datasetDispositions=Object.fromEntries([...new Set(datasets.map(d=>d.disposition))].sort().map(k=>[k,datasets.filter(d=>d.disposition===k).length]));
if(buildLoaderReceipt.status==='collected'){
 const remaining=datasets.filter(d=>d.runtimeReadStatus!=='build_read_observed'&&!d.catalogModuleLoaded);
 buildLoaderReceipt.catalogModulesLoaded=datasets.filter(d=>d.catalogModuleLoaded).length;
 buildLoaderReceipt.additionalCatalogModules=buildLoaderReceipt.trackedDatasetsWithoutObservedBuildRead-remaining.length;
 buildLoaderReceipt.withoutObservedReadOrModuleLoad=remaining.length;
 buildLoaderReceipt.remainingByDisposition=Object.fromEntries([...new Set(remaining.map(d=>d.disposition))].sort().map(k=>[k,remaining.filter(d=>d.disposition===k).length]));
 buildLoaderReceipt.moduleScope='Successful Node catalog module loads recorded separately. No inference of field use, browser delivery or provider attribution.';
 console.log('Catalog consumption',JSON.stringify(buildLoaderReceipt));
 console.log('Unresolved retained paths',JSON.stringify(remaining.filter(d=>d.disposition==='unresolved_consumer_or_source_disposition').map(d=>d.path)));
}
const report={schemaVersion:1,buildLoaderReceipt,datasetDispositions,scope:'Static declarations and candidate references only. No production row, access or runtime verification.',provenance,legacySources,legacyAgencyReview,countyComparison,tables,endpoints,dynamic,schemaFields,modules,datasets,datasetInventory,dependencyTrace,pythonModules:code.filter(p=>p.endsWith('.py')).map(path=>({path,status:'python_dependencies_and_behavior_review'}))};
mkdirSync('generated-artifacts/provider-intelligence',{recursive:true});
writeFileSync('generated-artifacts/provider-intelligence/full-stack-inventory.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({tables:tables.length,columns:tables.reduce((n,t)=>n+t.fields.length,0),endpoints:endpoints.length,dynamicRoutes:dynamic.length,schemaEntries:schemaFields.length,modules:modules.length,datasets:datasets.length,trackedModules:dependencyTrace.nodes.length,moduleEdges:dependencyTrace.edges.length,moduleReviewSites:dependencyTrace.reviewSites.length}));
