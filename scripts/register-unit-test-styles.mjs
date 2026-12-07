// Node's static React markup tests do not apply styles. Keep Vite/browser
// CSS behavior unchanged and require real application stylesheets to exist.
// Named/default CSS imports still fail: only side-effect imports are supported.
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
const appSource = new URL('../artifacts/ems-territory-intelligence/src/', import.meta.url).href;
registerHooks({
  load(url, context, nextLoad) {
    if (url.startsWith(appSource) && url.endsWith('.css')) {
      readFileSync(new URL(url));
      return { format: 'module', source: 'export {};', shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});
