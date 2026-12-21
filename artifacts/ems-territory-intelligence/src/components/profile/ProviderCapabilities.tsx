import React from 'react';
import type { ProviderEvidence } from '../../data/providerProfileEvidence';
import { ProviderSourceLink } from './ProviderSourceLink';

/** The same public, source-attributed capabilities in saved and public profiles. */
export function ProviderCapabilities({ evidence }: { evidence?: ProviderEvidence }) {
  if (!evidence?.serviceCapabilities?.length) return null;
  return <section className="pr-reported pr-capabilities" data-testid="provider-service-capabilities">
    <h3>Reported department capabilities</h3>
    <dl className="pr-metrics">
      {evidence.serviceCapabilities.map((row, index) => <div key={row.source.label + row.label + index}>
        <dt>{row.label}</dt>
        <dd>{row.url
          ? <a href={row.url} target="_blank" rel="noopener noreferrer" style={{ overflowWrap: 'anywhere' }}>{row.value}</a>
          : row.value}</dd>
        <ProviderSourceLink source={row.source} />
      </div>)}
    </dl>
  </section>;
}
