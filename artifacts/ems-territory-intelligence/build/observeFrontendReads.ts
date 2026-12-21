import ts from 'typescript';
import path from 'node:path';
import type { Plugin } from 'vite';

// CI preview only. Observe evaluated import references, never values or account data.
// Work on transformed JS so type references and JSX tags cannot count as reads.
export function observeFrontendReads(): Plugin {
  const root = path.resolve(import.meta.dirname, '../../..');
  return {
    name: 'atlas-ci-import-reads',
    enforce: 'post',
    apply: 'build',
    transform(code, id) {
      if (!id.includes('/src/') || id.includes('/node_modules/') ||
          !/\.[jt]sx?$/.test(id) || !/from\s*["'][^"']*(?:data\/|CountyData|CountiesDatabase|GeographicData|\.json\.gz)/.test(code)) return;
      const file = ts.createSourceFile('consumer.js',code,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
      const options = {allowJs:true,noLib:true,noResolve:true};
      const host = ts.createCompilerHost(options);
      host.getSourceFile = name => name === file.fileName ? file : undefined;
      const checker = ts.createProgram([file.fileName],options,host).getTypeChecker();
      const imported = new Map<ts.Symbol,string>();
      for (const stmt of file.statements) {
        if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) continue;
        const spec = stmt.moduleSpecifier.text.split('?')[0];
        if (!spec.startsWith('.')) continue;
        const target = path.relative(root,path.resolve(path.dirname(id),spec)).split(path.sep).join('/');
        if (!target.startsWith('artifacts/ems-territory-intelligence/src/data/') &&
            !target.startsWith('scripts/data/evidence/')) continue;
        const clause = stmt.importClause;
        const bindings = clause?.namedBindings;
        const names = bindings && ts.isNamedImports(bindings) ? bindings.elements.map(e=>e.name) : [];
        if (clause?.name) names.push(clause.name);
        for (const name of names) {
          const symbol = checker.getSymbolAtLocation(name);
          if (symbol) imported.set(symbol, target + (path.extname(target) ? '' : '.ts'));
        }
      }
      if (!imported.size) return;
      const changes: [number,number,string][] = [];
      function visit(node:ts.Node) {
        if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
        if (ts.isIdentifier(node) && !ts.isShorthandPropertyAssignment(node.parent)) {
          const sym = checker.getSymbolAtLocation(node);
          const source = sym && imported.get(sym);
          if (source) {
            const label = JSON.stringify([source,path.relative(root,id),node.text]);
            changes.push([node.getStart(file),node.end,
              '((globalThis.__atlasReads ??= new Set()).add('+JSON.stringify(label)+'),'+node.text+')']);
          }
        }
        ts.forEachChild(node,visit);
      }
      visit(file);
      if (!changes.length) return;
      for (const [start,end,value] of changes.reverse()) code=code.slice(0,start)+value+code.slice(end);
      return {code,map:null};
    },
  };
}
