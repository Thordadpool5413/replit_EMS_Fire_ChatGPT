import assert from 'node:assert/strict';
import type {NerisNativeDepartmentObservation} from '../src/services/nerisDepartmentFacts';
import {departmentTextFields, type DepartmentTextField} from '../src/services/nerisDepartmentFactsContract';
import {publicFieldGroups} from '../src/services/publicFieldLineage';
import type {ProviderEvidence} from '../src/data/providerProfileEvidence';

// Pre-projection counts at the adapter boundary. Keep aggregate technical paths
// only. Arrays contribute their original scalar leaves, including false and 0.
export class RetainedPathReview {
  private readonly sources = new Map<string, {rows:number; fields:Record<string,number>}>();
  observe(group:string, input:unknown) {
    const record = this.sources.get(group) ?? {rows:0,fields:{} as Record<string,number>};
    this.sources.set(group,record);
    function visit(value:unknown, key:string) {
      if (value == null || value === '') return;
      if (Array.isArray(value)) { for (const item of value) visit(item,key+'[]'); return; }
      if (typeof value==='object') {
        for (const [name,item] of Object.entries(value)) visit(item,key ? key+'.'+name : name);
        return;
      }
      if (typeof value==='string'||typeof value==='boolean'||(typeof value==='number'&&Number.isFinite(value)))
        record.fields[key]=(record.fields[key]??0)+1;
    }
    for (const row of Array.isArray(input) ? input : input==null ? [] : [input]) {
      record.rows++;
      visit(row,'');
    }
  }
  provider(row:ProviderEvidence) {
    for(const {id,root} of publicFieldGroups) {
      if(!/^evidence\.[a-zA-Z]+$/.test(root))continue;
      this.observe(id,row[root.slice('evidence.'.length) as keyof ProviderEvidence]);
    }
    this.observe('evidence-identity',{identitySources:row.identitySources});
  }
  checkCapabilities(native: readonly NerisNativeDepartmentObservation[],
                    delivered: Readonly<NonNullable<ProviderEvidence['serviceCapabilities']>>) {
    if (!native.length && !delivered.length) return;
    // Compare within the current provider. Preserve duplicate observations and provenance.
    const key = (label:string,value:string,source:{label:string;date?:string;url?:string}) =>
      JSON.stringify([label,value,source.label,source.date,source.url]);
    const expected:string[] = [];
    for (const row of native) {
      for (const [field,value] of Object.entries(row.capabilities)) {
        expected.push(key(departmentTextFields[field as DepartmentTextField],value,row.source));
      }
      if (row.website) expected.push(key('NERIS reported department website',row.website,row.source));
      this.observe('neris-native-sources',row.source);
    }
    const actual = delivered.map(row=>key(row.label,row.value,row.source));
    assert.deepEqual(actual.sort(),expected.sort(),'NERIS native and delivered capabilities diverged within provider');
    this.observe('neris-delivered-capabilities',delivered);
  }
  snapshot() { return Object.fromEntries(this.sources); }
}
