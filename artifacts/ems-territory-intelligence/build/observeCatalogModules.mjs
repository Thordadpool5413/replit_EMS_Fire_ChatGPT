// Preload in the isolated catalog worker only. Observe its ordinary loads without
// importing datasets for the audit. Never retain source bytes or external paths.
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { relative, sep } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';

const receipt = process.env.ATLAS_BUILD_LOADER_RECEIPT;
const root = fileURLToPath(new URL('../../../', import.meta.url));
const loaded = new Set();
if (receipt) {
  registerHooks({
    load(url, context, nextLoad) {
      const result = nextLoad(url, context);
      if (url.startsWith('file:') && result.source != null) {
        const file = relative(root, fileURLToPath(url)).split(sep).join('/');
        if (/^(?:research|artifacts\/ems-territory-intelligence\/(?:src\/data|build\/data|public\/(?:registry|data)))\//.test(file)
            && /\.(?:ts|json)$/.test(file) && !file.includes('/node_modules/')) loaded.add(file);
      }
      return result;
    }
  });
  process.once('exit', code => {
    if (code !== 0) return;
    const report = JSON.parse(readFileSync(receipt, 'utf8'));
    report.catalogModules = [...loaded].sort();
    writeFileSync(receipt, JSON.stringify(report, null, 2) + '\n');
  });
}
