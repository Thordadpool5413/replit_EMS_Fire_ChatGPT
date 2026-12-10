import test from 'node:test';
import assert from 'node:assert/strict';
import {traceModuleDependencies,resolveStaticRouteArgument} from './full-stack-dependency-trace.mjs';
import ts from 'typescript';

test('dependency trace follows exact imports, workspace exports and literal lazy routes, not type-only or ambiguous references',()=>{
 const files={
  'artifacts/ems-territory-intelligence/src/main.tsx':"import type {A} from './types'; import {type B} from './type2'; import './client'; import('@/page'); import('./'+target); import './ambiguous';",
  'artifacts/ems-territory-intelligence/src/types.ts':"export type A=string;",
  'artifacts/ems-territory-intelligence/src/type2.ts':"export type B=string;",
  'artifacts/ems-territory-intelligence/src/client.ts':"export {a} from '@workspace/client';",
  'artifacts/ems-territory-intelligence/src/page.tsx':"import './client.js';",
  'artifacts/ems-territory-intelligence/src/ambiguous.ts':"export {};",
  'artifacts/ems-territory-intelligence/src/ambiguous.tsx':"export {};",
  'lib/client/src/index.ts':"export {a} from './internal';",
  'lib/client/src/internal.ts':"export const a=1;",
  'artifacts/api-server/src/index.ts':"import './routes';",
  'artifacts/api-server/src/routes/index.ts':"import {a} from '@workspace/client'; import './missing';",
  'artifacts/ems-territory-intelligence/vite.config.ts':"import './build/publish';",
  'artifacts/ems-territory-intelligence/build/publish.ts':"import '../src/client';",
  'scripts/external.mjs':"import 'node:fs';"
 };
 const result=traceModuleDependencies({paths:Object.keys(files),read:p=>files[p],packages:{'@workspace/client':{directory:'lib/client',exports:{'.':'./src/index.ts'}}},roots:{frontend:'artifacts/ems-territory-intelligence/src/main.tsx',api:'artifacts/api-server/src/index.ts',build:'artifacts/ems-territory-intelligence/vite.config.ts'}});
 const nodes=new Map(result.nodes.map(n=>[n.path,n.reachableFrom]));
 assert.deepEqual(nodes.get('lib/client/src/internal.ts'),['frontend','api','build']);
 assert.deepEqual(nodes.get('artifacts/ems-territory-intelligence/src/page.tsx'),['frontend']);
 assert.deepEqual(nodes.get('artifacts/ems-territory-intelligence/src/types.ts'),[]);
 assert.deepEqual(nodes.get('artifacts/ems-territory-intelligence/src/type2.ts'),[]);
 assert.deepEqual(nodes.get('artifacts/ems-territory-intelligence/src/ambiguous.ts'),[]);
 assert.ok(result.reviewSites.some(r=>r.status==='ambiguous_local_path'));
 assert.ok(result.reviewSites.some(r=>r.status==='nonliteral_dependency_review'));
 assert.ok(result.reviewSites.some(r=>r.status==='unresolved_local_path'));
 assert.ok(result.edges.some(e=>e.kind==='dynamic_import'&&e.target?.endsWith('/page.tsx')));
 assert.ok(result.external.some(e=>e.name==='node:fs'));
});

test('unresolved workspace export, missing roots and type-only reexports remain explicit',()=>{
 const files={'lib/a/src/index.ts':"export type {X} from './type'; import '@workspace/unknown';",'lib/a/src/type.ts':"export type X=string;"};
 const r=traceModuleDependencies({paths:Object.keys(files),read:p=>files[p],roots:{api:'lib/a/src/index.ts',frontend:'missing.ts'}});
 assert.equal(r.entrypaths.frontend.status,'root_missing');
 assert.deepEqual(r.nodes.find(n=>n.path.endsWith('type.ts')).reachableFrom,[]);
 assert.ok(r.reviewSites.some(s=>s.status==='workspace_export_review'));
 assert.equal(r.edges.find(e=>e.kind==='reexport').typeOnly,true);
});

test('route extraction resolves arrays, local constants and suffixes without guessing dynamic expressions',()=>{
 const sf=ts.createSourceFile('routes.ts',`const path='/agency/:id'; router.get([path,path+'-coverage'],handler);
 function nested(){const path='/facilities/:id';router.post(path+'/review',handler);}
 router.get(path+variable,handler);router.get(dynamic(),handler);`,ts.ScriptTarget.Latest,true);
 const actual=[];const visit=n=>{if(ts.isCallExpression(n)&&ts.isPropertyAccessExpression(n.expression)&&n.expression.expression.getText(sf)==='router')actual.push(resolveStaticRouteArgument(n.arguments[0],sf));ts.forEachChild(n,visit);};visit(sf);
 assert.deepEqual(actual,[['/agency/:id','/agency/:id-coverage'],['/facilities/:id/review'],undefined,undefined]);
});
test('tracked nonmodule inputs resolve without pretending they are executable modules',()=>{
 const files={'src/main.ts':"import mapping from '../DATA_DISPLAY_MAPPING.json';"};
 const r=traceModuleDependencies({paths:Object.keys(files),trackedPaths:[...Object.keys(files),'DATA_DISPLAY_MAPPING.json'],read:p=>files[p],roots:{frontend:'src/main.ts'}});
 assert.equal(r.edges[0].target,'DATA_DISPLAY_MAPPING.json');assert.equal(r.reviewSites.length,0);assert.equal(r.nodes.length,1);
});

test('Vite URL imports identify exact packed geographic assets but not executable modules',()=>{
 const main='artifacts/ems-territory-intelligence/src/main.tsx',asset='artifacts/ems-territory-intelligence/src/data/geo.json.gz';
 const files={[main]:"import url from './data/geo.json.gz?url'; import './missing.gz?url';"};
 const r=traceModuleDependencies({paths:[main],trackedPaths:[main,asset],read:p=>files[p],roots:{frontend:main}});
 assert.equal(r.edges[0].target,asset);assert.equal(r.edges[0].assetMode,'url');assert.equal(r.nodes.length,1);
 assert.ok(r.reviewSites.some(s=>s.status==='unresolved_asset_url_review'));
});
