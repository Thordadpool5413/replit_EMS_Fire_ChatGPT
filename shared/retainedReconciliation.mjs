import { confirmedRegistryKey, projectRegistryLinks, registryIdentityKey, validNpiChecksum } from './registryIdentity.mjs';

// Identity comparisons never consider names, addresses or shared phone numbers.
export function routeIdentity(state,slug) {
  if (!/^[A-Z]{2}$/.test(state)) return;
  let sourceName, identifier, identifierKind;
  if (slug.startsWith('registry/usfa:'+state+':')) {
    sourceName='USFA NFDR';
    identifier=slug.slice(('registry/usfa:'+state+':').length);
  } else if(slug.startsWith('registry/nppes:')) {
    sourceName='NPPES';
    identifier=slug.slice('registry/nppes:'.length);
    if(!validNpiChecksum(identifier))return;
  } else if(slug.startsWith('neris/')) {
    sourceName='NERIS';
    identifier=slug.slice(6);
  } else if(slug.startsWith('state-ems/')) {
    sourceName='State EMS';
    identifier=slug.slice(10);
    identifierKind=state==='OH'?'agency-code':'license';
    if(!(state==='OH'&&/^[-A-Z0-9]+$/i.test(identifier) ||
       state==='FL'&&/^\d{1,12}$/.test(identifier) ||
       state==='MA'&&/^AMB-\d{4}$/.test(identifier)))return;
  } else return;
  return registryIdentityKey({stateCode:state,sourceName,identifier,identifierKind});
}

export function reconcile(state,routes,saved) {
  const claims=new Map(),used=new Set(),frequency=new Map();
  for(const {id,payload:p} of saved) {
    const links=projectRegistryLinks(p);
    const keys=new Set(links?.keys||[]);
    // Hidden and blocked claimants still reserve their individual keys.
    keys.add(registryIdentityKey(p.registryIdentity));
    if(p.fdid)keys.add(registryIdentityKey({sourceName:'USFA NFDR',stateCode:state,identifier:p.fdid}));
    if(p.npiNumber)keys.add(registryIdentityKey({sourceName:'NPPES',stateCode:state,identifier:p.npiNumber}));
    if(Array.isArray(p.sourceRecordAssociations))
      for(const a of p.sourceRecordAssociations)keys.add(confirmedRegistryKey(a,state));
    keys.delete(undefined);
    const conflict=new Set([...keys].map(k=>k.split(':')[0])).size!==keys.size;
    for(const k of keys) {
      const owners=claims.get(k)||[];
      owners.push({id,eligible:!conflict&&p.stateCode===state&&(!p.id||p.id===id)&&
        links?.blocked===false&&links.keys.includes(k)});
      claims.set(k,owners);
    }
  }
  const entries=routes.map(r=>{
    const key=routeIdentity(state,r.slug);
    if(key)frequency.set(key,(frequency.get(key)||0)+1);
    return {slug:r.slug,key};
  });
  for(const row of entries){
    const owners=claims.get(row.key)||[];
    row.status=!row.key?'unsupported':frequency.get(row.key)>1?'duplicate':
      owners.length>1?'ambiguous':!owners.length?'unlinked':!owners[0].eligible?'held':'exact';
    if(row.status==='exact'){
      row.agencyId=owners[0].id;
      used.add(row.agencyId);
    }
  }
  return {entries,unmatched:saved.filter(r=>!used.has(r.id)).map(r=>r.id)};
}
