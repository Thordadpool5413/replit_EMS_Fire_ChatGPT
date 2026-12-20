import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {addressRecovery,streetTarget,siteLeads} from '../artifacts/ems-territory-intelligence/src/services/addressRecovery';
import {stateFips} from '../artifacts/ems-territory-intelligence/src/services/retainedGeographicScope';
import {fieldReviewRows} from '../artifacts/ems-territory-intelligence/src/services/fieldReview';
import {attachDirectoryServiceEdition} from '../artifacts/ems-territory-intelligence/src/services/providerCatalog';
import {missingPaths} from '../artifacts/ems-territory-intelligence/src/services/fieldPathCoverage';
const app=join(import.meta.dirname,'../artifacts/ems-territory-intelligence');
const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
const built=(name:string)=>read(join(app,'dist/public/data/providers',name+'.json'));
const total={records:0,targets:0,siteTargets:0,siteRecords:0,routed:0,unassigned:0,designation:0,held:0,unobserved:0};
for(const state of Object.keys(stateFips)){
 const providers=attachDirectoryServiceEdition(built(state),state,built('service-classification-'+state));
 const rows=fieldReviewRows(state,undefined,providers);
 total.unassigned+=rows.filter(r=>r.flags.unassigned).length;
 total.designation+=rows.filter(r=>r.flags.designation).length;
 const groups=addressRecovery(state,undefined,read(join(app,'public/registry/locations',state+'.json')),providers);
 const leads=siteLeads(state,read(join(app,'public/registry/neris-stations',state+'.json')));
 total.targets+=groups.length;
 for(const group of groups)if(leads.has(streetTarget(group[0].row.address!))){
  total.siteTargets++;total.siteRecords+=group.length;
 }
 for(const g of groups)for(const {row,provider} of g){
  total.records++;
  assert.equal(row.state,state);
  if(provider){assert.equal(provider.ref.state,state);total.routed++}
 }
}
const field=built('field-lineage-national'),supplement=built('integration-verification-national');
assert.equal(Object.values<number>(supplement.mappedPaths).reduce((n,v)=>n+v,0),supplement.national.mapped);
total.unobserved=missingPaths(field.groups,field.national.mapped,supplement.mappedPaths).length;
for(const counts of Object.values<Record<string,number>>(built('reconciliation-national').national))
 for(const k of ['identity_unresolved','geography_unresolved','ambiguous','identity_conflict','review_required'])total.held+=counts[k];
console.log(JSON.stringify(total));
if(process.argv[2]){
 const baseline=read(process.argv[2]);
 assert.equal(total.records,baseline.totals.recoverable);
 assert.equal(total.targets,baseline.distinctAddressTargets);
}
