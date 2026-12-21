import React from 'react';
import type { ProviderEvidenceSource } from '../../data/providerProfileEvidence';

export function ProviderSourceLink({ source }: { source: ProviderEvidenceSource }) {
  const link = <a className="pr-source-link" href={source.url} target="_blank" rel="noreferrer">
    {source.label} <span>· {source.date}</span>
  </a>;
  if (!source.excerpt) return link;
  return <div className="pr-evidence-excerpt"><blockquote>{source.excerpt}</blockquote>{link}</div>;
}
