/** Public identifier rules shared by API projection and browser reconciliation. */
export function validNpiChecksum(value) {
  return typeof value === 'string' && /^\d{10}$/.test(value) &&
    [...('80840' + value)].reverse().reduce((sum, d, i) => {
      const n = Number(d) * (i % 2 ? 2 : 1);
      return sum + (n > 9 ? n - 9 : n);
    }, 0) % 10 === 0;
}
export function registryIdentityKey(identity) {
  if (!identity || typeof identity !== 'object') return;
  const id = typeof identity.identifier === 'string' ? identity.identifier.trim().toUpperCase() : '';
  const state = typeof identity.stateCode === 'string' ? identity.stateCode.toUpperCase() : '';
  if (!id || !/^[-A-Z0-9.]{1,80}$/.test(id) || /^LOCATION-/i.test(id) || !/^[A-Z]{2}$/.test(state)) return;
  if (identity.sourceName === 'NPPES') return /^\d{10}$/.test(id) ? 'NPI:' + id : undefined;
  if (identity.sourceName === 'NERIS') return /^[-A-Z0-9]{1,14}$/.test(id) ? 'NERIS:' + id : undefined;
  if (identity.sourceName === 'USFA NFDR') return /^(?:[A-Z]{2}-(?:FD|EMS)-\d{5})/i.test(id) ? undefined : 'FDID:' + state + ':' + id;
  if (identity.sourceName === 'State EMS' && ['agency-code', 'license'].includes(identity.identifierKind)) {
    return 'STATE-EMS:' + state + ':' + identity.identifierKind + ':' + id;
  }
}
export function confirmedRegistryKey(s, state) {
  if (!s || typeof s !== 'object' || s.decision !== 'confirmed' || s.sourceFields?.stateCode !== state ||
      typeof s.matchBasis !== 'string' || !s.matchBasis.trim() || typeof s.decidedAt !== 'string' || !Number.isFinite(Date.parse(s.decidedAt))) return;
  const fields = s.sourceFields, source = s.sourceName, record = s.sourceRecordId;
  let id, kind;
  try {
    const u = new URL(s.sourceUrl);
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return;
    if (source === 'USFA NFDR' && u.hostname === 'apps.usfa.fema.gov') {
      id = fields.fdid; if (record !== state + ':' + id) return;
    } else if (source === 'NPPES' && u.hostname === 'npiregistry.cms.hhs.gov') {
      id = fields.npi; if (record !== id || !validNpiChecksum(id)) return;
    } else if (source === 'NERIS' && ['services5.arcgis.com', 'www.usfa.fema.gov'].includes(u.hostname)) {
      id = fields.nerisId; if (record !== id || typeof id !== 'string' || !/^[-A-Z0-9]{1,14}$/.test(id.toUpperCase())) return;
    } else if (source === 'State EMS' && (
      state === 'OH' && u.hostname === 'ems.ohio.gov' && fields.identifierKind === 'agency-code' ||
      state === 'FL' && u.href === 'https://www.floridahealth.gov/wp-content/uploads/2025/08/ems-providers.pdf' && fields.identifierKind === 'license' ||
      state === 'MA' && u.href === 'https://www.mass.gov/info-details/find-an-ambulance-service-in-massachusetts' && fields.identifierKind === 'license'
    )) {
      id = fields.stateAgencyId; kind = fields.identifierKind;
      if (record !== state + ':' + id ||
          state === 'FL' && (typeof id !== 'string' || !/^\d{1,12}$/.test(id) || fields.headquartersState !== 'FL') ||
          state === 'MA' && (typeof id !== 'string' || !/^AMB-\d{4}$/.test(id) || fields.headquartersState !== 'MA')) return;
    } else return;
  } catch { return; }
  if (typeof id === 'string') return registryIdentityKey({ sourceName: source, identifier: id, stateCode: state, identifierKind: kind });
}
function validKey(key, state) {
  if (typeof key !== 'string') return false;
  const parts = key.split(':');
  if (parts[0] === 'NPI') return parts.length === 2 && /^\d{10}$/.test(parts[1]);
  if (parts[0] === 'NERIS') return parts.length === 2 && /^[-A-Z0-9]{1,14}$/.test(parts[1]);
  if (parts[0] === 'FDID') return parts.length === 3 && parts[1] === state &&
    registryIdentityKey({ sourceName: 'USFA NFDR', identifier: parts[2], stateCode: state }) === key;
  return parts.length === 4 && parts[0] === 'STATE-EMS' && parts[1] === state &&
    registryIdentityKey({ sourceName: 'State EMS', identifierKind: parts[2], identifier: parts.slice(3).join(':'), stateCode: state }) === key;
}
/** Transport metadata only. Never copy private source fields, review text, actors or dates. */
export function projectRegistryLinks(payload) {
  const state = payload.stateCode;
  if (typeof state !== 'string' || !/^[A-Z]{2}$/.test(state)) return;
  const keys = new Set();
  const native = registryIdentityKey(payload.registryIdentity);
  let blocked = !!payload.registryIdentity && (!native || payload.registryIdentity.stateCode !== state);
  if (native) keys.add(native);
  const associations = Array.isArray(payload.sourceRecordAssociations) ? payload.sourceRecordAssociations : [];
  let claims = !!payload.registryIdentity;
  for (const row of associations) {
    if (!row || row.decision !== 'confirmed' || !['USFA NFDR', 'NPPES', 'NERIS', 'State EMS'].includes(row.sourceName)) continue;
    claims = true;
    const key = confirmedRegistryKey(row, state);
    if (key) keys.add(key); else blocked = true;
  }
  const families = new Set();
  for (const key of keys) {
    const family = key.split(':')[0];
    if (families.has(family)) blocked = true;
    families.add(family);
  }
  if (!claims) return;
  return { version: 1, stateCode: state, keys: blocked ? [] : [...keys].sort(), blocked };
}
export function readPublicRegistryLinks(payload) {
  const p = payload.publicRegistryLinks;
  if (!p || typeof p !== 'object' || p.version !== 1 || p.stateCode !== payload.stateCode ||
      typeof p.stateCode !== 'string' || !/^[A-Z]{2}$/.test(p.stateCode) || typeof p.blocked !== 'boolean' ||
      !Array.isArray(p.keys) || p.keys.length > 16 || !p.keys.every(k => validKey(k, p.stateCode)) ||
      new Set(p.keys).size !== p.keys.length || p.blocked && p.keys.length) return;
  return p;
}
