// Static inventory only. No database connection, credentials, source values or private payloads.
import ts from 'typescript';
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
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
const sources=files(front).filter(p=>/\.(ts|tsx)$/.test(p)&&!p.includes('.test.'));
const sourceText=new Map(sources.map(p=>[p,readFileSync(p,'utf8')]));
const endpoints=[],dynamic=[];
for(const p of files(routeDir).filter(p=>p.endsWith('.ts')&&!p.includes('.test.'))){
 const sf=parse(p);walk(sf,n=>{
 if(!ts.isCallExpression(n)||!ts.isPropertyAccessExpression(n.expression)||!['get','post','put','patch','delete','head','options'].includes(n.expression.name.text))return;
 const owner=n.expression.expression.getText(sf);if(!/router$/i.test(owner))return;
 const arg=n.arguments[0];if(!arg||!ts.isStringLiteral(arg)){dynamic.push({path:p,line:line(sf,n),status:'dynamic_route_review'});return;}
 const url=arg.text, prefix=url.split('/:')[0];const candidates=[...sourceText].filter(([,s])=>prefix.length>1&&s.includes(prefix)).map(([p])=>p);
 endpoints.push({method:n.expression.name.text.toUpperCase(),route:url,path:p,line:line(sf,n),candidateConsumers:candidates,status:'static_reference_only'});
 });
}
const spec=readFileSync('lib/api-spec/openapi.yaml','utf8');
const schemaFields=[];let section='',current='',op='',route='';
for(const [i,row] of spec.split('\n').entries()){
 if(/^\S/.test(row))section=row.split(':')[0];
 if(section==='paths'&&/^  \/.*:$/.test(row))route=row.trim().slice(0,-1);
 if(section==='paths'&&/^    (get|post|put|patch|delete|head|options):$/.test(row))op=row.trim().slice(0,-1);
 if(section==='paths'&&/^      operationId:/.test(row))schemaFields.push({kind:'operation',route,method:op,id:row.trim().slice(13).trim(),line:i+1});
 if(section==='components'&&/^    [A-Za-z0-9_]+:$/.test(row))current=row.trim().slice(0,-1);
 if(section==='components'&&/^        [A-Za-z0-9_]+:$/.test(row))schemaFields.push({kind:'schema_field_candidate',schema:current,field:row.trim().slice(0,-1),line:i+1,status:'review_nested_schema'});
}
const modules=sources.filter(p=>/\/(services|utils|components|navigation|hooks)\//.test(p)).map(p=>{
 const sf=parse(p);const exports=[];walk(sf,n=>{if((ts.isFunctionDeclaration(n)||ts.isVariableStatement(n)||ts.isClassDeclaration(n))&&n.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)){const names=ts.isVariableStatement(n)?n.declarationList.declarations.map(d=>d.name.getText(sf)):[n.name?.getText(sf)];for(const name of names.filter(Boolean))exports.push({name,line:line(sf,n)});}});
 return {path:p,exports,status:'inventoried_not_behavior_verified'};
});
const tracked=execFileSync('git',['ls-files','-z'],{encoding:'utf8',maxBuffer:32*1024*1024}).split('\0').filter(Boolean);
const datasets=tracked.filter(p=>/^(research\/|artifacts\/ems-territory-intelligence\/(public\/(registry|data)\/|build\/data\/|src\/data\/))/.test(p)&&/\.(json|gz|csv|zip|ts|pdf|xlsx|parquet)$/.test(p)).map(path=>({path,status:'retained_path_only'}));
const report={schemaVersion:1,scope:'Static declarations and candidate references only. No production row, access or runtime verification.',tables,endpoints,dynamic,schemaFields,modules,datasets};
mkdirSync('generated-artifacts/provider-intelligence',{recursive:true});
writeFileSync('generated-artifacts/provider-intelligence/full-stack-inventory.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({tables:tables.length,columns:tables.reduce((n,t)=>n+t.fields.length,0),endpoints:endpoints.length,dynamicRoutes:dynamic.length,schemaEntries:schemaFields.length,modules:modules.length,datasets:datasets.length}));
