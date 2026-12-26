import React from 'react';

type RelatedListing = {
  keys: string[];
  name: string;
  license: string;
  npi: string;
  reason: string;
  date: string;
};
declare const __ATLAS_FLORIDA_RELATED__: RelatedListing[];
const reviewed = typeof __ATLAS_FLORIDA_RELATED__ === 'undefined' ? [] : __ATLAS_FLORIDA_RELATED__;

/** Read only. Do not add identifiers from this panel to the profile or account claims. */
export function FloridaRelatedRecords({state, keys, rows = reviewed}: {
  state: string;
  keys: string[];
  rows?: readonly RelatedListing[];
}) {
  if (state !== 'FL' || !keys.length) return null;
  const matches = rows.filter(row => keys.every(key => row.keys.includes(key)));
  if (matches.length !== 1) return null;
  const row = matches[0];
  const fdid = row.keys.find(key => key.startsWith('FDID:FL:'))?.slice(8);
  return <details className="pr-panel" aria-label="Related Florida records">
    <summary>Related records · {row.name}</summary>
    <p>Florida EMS license {row.license} · Billing NPI {row.npi}{fdid && ' · Fire ID ' + fdid}</p>
    <p>{row.reason}</p>
    <small>Florida roster dated {row.date} · CMS enrollment and provider records{fdid && ' · USFA and NERIS'}</small>
  </details>;
}
