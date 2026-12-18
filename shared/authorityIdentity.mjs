// Exact saved account binding, shared between authorized client and server.
const object=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const clean=(v,max)=>typeof v==='string'&&v.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v)&&v.trim()?v.trim():undefined;
export function authorityIdentityMaterial(value){
 const p=object(value);
 const id=clean(p.id,300),name=clean(p.name,300),state=clean(p.stateCode,2),source=typeof p.verificationSource==='string'?p.verificationSource:'';
 if(!id||!name||!state||!/^[A-Z]{2}$/.test(state)||p.dataProvenanceTier==='generated_prospect'||/^(?:zoll-agency-|zoll-lead-|territory-[a-z]{2}-(?:ems|fire)-|(?:ems|fire)-[a-z]{2}-\d{5}(?:-|$))/i.test(id)||/geographic prospect generator|generated geography-based prospect|Imported public-facing directory candidate|Imported account candidate/i.test(source))return undefined;
 const direct=object(p.registryIdentity);
 const links=(Array.isArray(p.sourceRecordAssociations)?p.sourceRecordAssociations:[]).map(object).filter(a=>a.decision==='confirmed').map(a=>JSON.stringify([a.sourceName,a.sourceRecordId,object(a.sourceFields).stateCode,object(a.sourceFields).identifierKind])).sort();
 return JSON.stringify([id,name,state,direct.sourceName,direct.identifier,direct.stateCode,direct.identifierKind,direct.deactivatedAt,links]);
}
