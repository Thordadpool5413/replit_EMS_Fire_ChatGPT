import { createRequire } from 'node:module';
import { readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const require = createRequire(new URL('./package.json', import.meta.url));
const root = fileURLToPath(new URL('../artifacts/ems-territory-intelligence/', import.meta.url));
const providerImportRegression = fileURLToPath(new URL('./provider-import/contract.test.mts', import.meta.url));
async function files(dir) {
  const entries=await readdir(dir,{withFileTypes:true});
  return (await Promise.all(entries.map(e=>e.isDirectory()?files(`${dir}/${e.name}`):/\.test\.tsx?$/.test(e.name)?[`${dir}/${e.name}`]:[]))).flat();
}
const sourceDeliveryTests=['providerSourceDelivery.test.ts','providerCatalog.test.ts'].map(name=>fileURLToPath(new URL('../artifacts/ems-territory-intelligence/build/'+name,import.meta.url)));
const result=spawnSync(process.execPath,['--import',require.resolve('tsx'),'--import',new URL('./register-unit-test-styles.mjs',import.meta.url).href,'--test',providerImportRegression,...sourceDeliveryTests,...(await files(root+'src')),fileURLToPath(new URL('../artifacts/ems-territory-intelligence/build/nationalReconciliation.test.ts',import.meta.url)),fileURLToPath(new URL('../artifacts/ems-territory-intelligence/build/stationHistory.test.ts',import.meta.url)),fileURLToPath(new URL('../artifacts/api-server/src/lib/fireRegistry.test.ts',import.meta.url)),fileURLToPath(new URL('../artifacts/api-server/src/lib/publicIntelligenceDiscovery.test.ts',import.meta.url)),fileURLToPath(new URL('../artifacts/api-server/src/lib/federalSpendingDiscovery.test.ts',import.meta.url)),fileURLToPath(new URL('../artifacts/api-server/src/lib/municipalSpendingDiscovery.test.ts',import.meta.url)),fileURLToPath(new URL('../artifacts/api-server/src/lib/chicagoDiscovery.test.ts',import.meta.url)),fileURLToPath(new URL('../artifacts/api-server/src/lib/samSolicitationDiscovery.test.ts',import.meta.url)),fileURLToPath(new URL('../artifacts/api-server/src/lib/recurringDiscovery.test.ts',import.meta.url)),fileURLToPath(new URL('../artifacts/api-server/src/lib/nationalProcurementCollector.test.ts',import.meta.url)),fileURLToPath(new URL('../artifacts/api-server/src/lib/providerLocation.test.ts',import.meta.url)),fileURLToPath(new URL('../artifacts/api-server/src/lib/nerisGridAddressContract.test.ts',import.meta.url)),fileURLToPath(new URL('../artifacts/api-server/src/lib/nppesPracticeEvidence.test.ts',import.meta.url)),fileURLToPath(new URL('../artifacts/api-server/src/lib/cmsAmbulanceEvidence.test.ts',import.meta.url)),fileURLToPath(new URL('../artifacts/api-server/src/middlewares/browserOrigin.test.ts',import.meta.url))],{cwd:root,stdio:'inherit'});
process.exitCode=result.status ?? 1;
