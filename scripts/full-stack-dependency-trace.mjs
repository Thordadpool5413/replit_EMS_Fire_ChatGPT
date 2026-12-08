// Read-only static dependency evidence for the existing full-stack inventory.
// A reachable import or file reference is not a runtime invocation or rendered delivery.
import ts from 'typescript';
import {posix as path} from 'node:path';
const extensions=['.ts','.tsx','.mts','.cts','.js','.jsx','.mjs','.cjs'];
const sourceExt=/\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
const line=(sf,n)=>sf.getLineAndCharacterOfPosition(n.getStart(sf)).line+1;
const allTypeBindings=b=>b&&ts.isNamedImports(b)&&b.elements.length>0&&b.elements.every(x=>x.isTypeOnly);
const allTypeExports=b=>b&&ts.isNamedExports(b)&&b.elements.length>0&&b.elements.every(x=>x.isTypeOnly);
export function traceModuleDependencies({paths,read,roots,packages={}}){
 const tracked=new Set(paths),nodes=paths.filter(p=>sourceExt.test(p)&&!p.includes('.test.')&&!p.endsWith('.d.ts')).sort();
 const nodeSet=new Set(nodes),edges=[],reviewSites=[],external=new Map(),out=new Map(nodes.map(p=>[p,[]]));
 function resolvePath(p){
  const normalized=path.normalize(p);
  if(normalized.startsWith('../')||normalized.startsWith('/'))return {status:'outside_repository'};
  if(tracked.has(normalized))return {status:'exact_tracked_path',target:normalized};
  const ext=path.extname(normalized);
  const variants=ext==='.js'||ext==='.jsx'||ext==='.mjs'||ext==='.cjs'
   ? [normalized.slice(0,-ext.length)+(ext==='.mjs'?'.mts':ext==='.cjs'?'.cts':'.ts'),normalized.slice(0,-ext.length)+'.tsx']
   : !ext?[...extensions.map(e=>normalized+e),...extensions.map(e=>normalized+'/index'+e)]:[];
  const matches=[...new Set(variants.filter(v=>tracked.has(v)))];
  return matches.length===1?{status:'resolved_extension_or_index',target:matches[0]}:matches.length>1?{status:'ambiguous_local_path',candidates:matches}:{status:'unresolved_local_path'};
 }
 function resolve(from,value){
  if(value.startsWith('.'))return resolvePath(path.join(path.dirname(from),value));
  if(value.startsWith('@/')&&from.startsWith('artifacts/ems-territory-intelligence/src/'))return resolvePath('artifacts/ems-territory-intelligence/src/'+value.slice(2));
  if(value.startsWith('@workspace/')){
   const name=value.split('/').slice(0,2).join('/'),pkg=packages[name],suffix=value.slice(name.length);
   const exportKey=suffix?'.'+suffix:'.';
   const destination=pkg?.exports?.[exportKey]??(!suffix&&typeof pkg?.exports==='string'?pkg.exports:undefined);
   if(typeof destination!=='string'||!destination.startsWith('./'))return {status:'workspace_export_review'};
   return resolvePath(path.join(pkg.directory,destination));
  }
  if(value.startsWith('/')||value.startsWith('@/'))return {status:'unresolved_local_path'};
  return {status:'external_package_or_url'};
 }
 for(const from of nodes){
  const sf=ts.createSourceFile(from,read(from),ts.ScriptTarget.Latest,true);
  function add(n,value,kind,typeOnly=false){
   if(!value||!ts.isStringLiteralLike(value)){
    reviewSites.push({from,line:line(sf,n),kind,status:'nonliteral_dependency_review'});return;
   }
   const r=resolve(from,value.text);
   if(r.status==='external_package_or_url'){
    const specifier=value.text;
    // Do not persist external URL values, which can contain query credentials.
    const key=/^[a-z]+:\/\//i.test(specifier)?'external_url':specifier;
    const row=external.get(key)??{name:key,modules:new Set()};row.modules.add(from);external.set(key,row);return;
   }
   const edge={from,line:line(sf,n),kind,typeOnly,...r};
   edges.push(edge);
   if(r.target&&!typeOnly)out.get(from).push(r.target);
   if(!r.target)reviewSites.push({from,line:edge.line,kind,status:r.status,...(r.candidates?{candidates:r.candidates}:{})});
  }
  const visit=n=>{
   if(ts.isImportDeclaration(n)){
    const clause=n.importClause;
    add(n,n.moduleSpecifier,'import',Boolean(clause&&(clause.isTypeOnly||(!clause.name&&allTypeBindings(clause.namedBindings)))));
   }else if(ts.isExportDeclaration(n)&&n.moduleSpecifier){
    add(n,n.moduleSpecifier,'reexport',Boolean(n.isTypeOnly||allTypeExports(n.exportClause)));
   }else if(ts.isImportEqualsDeclaration(n)&&ts.isExternalModuleReference(n.moduleReference)){
    add(n,n.moduleReference.expression,'import_equals',Boolean(n.isTypeOnly));
   }else if(ts.isCallExpression(n)){
    if(n.expression.kind===ts.SyntaxKind.ImportKeyword)add(n,n.arguments[0],'dynamic_import');
    else if(ts.isIdentifier(n.expression)&&n.expression.text==='require')add(n,n.arguments[0],'require');
   }
   ts.forEachChild(n,visit);
  };
  visit(sf);
 }
 const reachable=new Map(nodes.map(n=>[n,[]])),entrypaths={};
 for(const [kind,root] of Object.entries(roots)){
  if(!nodeSet.has(root)){entrypaths[kind]={root,status:'root_missing',reachableModules:0};continue;}
  const queue=[root],parent=new Map([[root,null]]);
  for(let i=0;i<queue.length;i++)for(const next of out.get(queue[i])??[])if(nodeSet.has(next)&&!parent.has(next)){parent.set(next,queue[i]);queue.push(next);}
  for(const n of queue)reachable.get(n).push(kind);
  entrypaths[kind]={root,status:'static_paths_only',reachableModules:queue.length};
 }
 return {schemaVersion:1,scope:'Tracked JavaScript and TypeScript module graph; static paths only. Type-only references do not establish runtime reachability. Dynamic, Python, API request, generated output, authorization and behavior verification remain separate.',
  entrypaths,nodes:nodes.map(p=>({path:p,reachableFrom:reachable.get(p),status:reachable.get(p).length?'static_entry_path_not_runtime_verified':'no_static_entry_path_review'})),
  edges,reviewSites,external:[...external.values()].map(r=>({name:r.name,modules:[...r.modules].sort()})).sort((a,b)=>a.name.localeCompare(b.name))};
}
