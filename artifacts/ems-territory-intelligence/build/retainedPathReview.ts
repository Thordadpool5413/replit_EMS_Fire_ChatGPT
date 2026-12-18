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
  snapshot() { return Object.fromEntries(this.sources); }
}
