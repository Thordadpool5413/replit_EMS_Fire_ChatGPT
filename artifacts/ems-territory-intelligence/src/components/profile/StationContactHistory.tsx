import { useQuery } from '@tanstack/react-query';
import { Phone, Warehouse } from 'lucide-react';
import { stationIdentityLabel, loadStationHistory, stationHistorySource } from '../../services/stationHistory';
import { departmentProfile, profileSourceKey } from '../../services/departmentIdentity';
import type { ProviderProfileRef } from '../../navigation/providerProfileUrl';
import { HistoricalStationSourceRecords } from '../HistoricalStationSourceRecords';

export function StationContactHistory({ record }: { record: ProviderProfileRef }) {
  const query = useQuery({
    queryKey: ['station-directory-history', record.state],
    queryFn: () => loadStationHistory(record.state),
    staleTime: Infinity,
  });
  const rows = query.data?.[profileSourceKey(departmentProfile(record))];
  // Keep original ledger delivery independent of the compact directory,
  // including when the latter has no positive measures or is unavailable.
  return (<>
    {query.isError ? (
      <p role="status">
        Archived station records unavailable. <button onClick={() => void query.refetch()}>Retry</button>
      </p>
    ) : rows?.length ? (
    <section className="pr-panel db-contacts">
      <h2>
        <Warehouse size={20} />
        Archived station directory
      </h2>
      <p className="pr-muted">
        {rows.length} matched {rows.length === 1 ? 'site' : 'sites'} · HIFLD fire and EMS station listings.
        Contact dates identify the age of each entry.
      </p>
      <div className="pr-source-grid">
        {rows.map((site) => (
          <article className="pr-source-tile" key={site.sourceId}>
            <h3>{site.name}</h3>
            <p>{site.address}</p>
            {site.identityBasis&&<p className="pr-muted">Historical association · {stationIdentityLabel(site.identityBasis)}</p>}
            {site.stationId&&<p className="pr-muted">Corroborating NERIS station ID: {site.stationId}</p>}
            {site.phone && (
              <p>
                <a className="pr-source-link" href={'tel:' + site.phone.replace(/[^\d+]/g, '')}>
                  <Phone size={15} />
                  {site.phone}
                </a>
              </p>
            )}
            {Object.entries(site.figures).map(([label, value]) => (
              <p key={label}>
                {label} on archived listing · {value}
              </p>
            ))}
            <small>
              {site.date ? 'Source contact date ' + site.date : 'Contact date unreported'} ·{' '}
              <a href={stationHistorySource + '/' + site.sourceId} target="_blank" rel="noreferrer">
                HIFLD site {site.sourceId}
              </a>
            </small>
          </article>
        ))}
      </div>
    </section>) : null}
    <HistoricalStationSourceRecords key={[record.state,record.source,record.id].join('/')} record={record}/>
  </>);
}
