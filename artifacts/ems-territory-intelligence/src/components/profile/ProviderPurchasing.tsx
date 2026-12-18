import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Receipt } from 'lucide-react';
import { commercialResearchStatus, COMMERCIAL_RESEARCH_LABELS } from '../../services/nationalCompetitiveResearch';
import { loadProviderPurchases, providerProcurementSource, providerPurchaseSourceFields, PURCHASE_SOURCE_LIMITATION } from '../../services/providerProcurement';

export function ProviderPurchasing({ registryKey }: { registryKey?: string }) {
  const source = providerProcurementSource(registryKey);
  const query = useQuery({
    queryKey: ['provider-purchases', registryKey],
    queryFn: ({ signal }) => loadProviderPurchases(registryKey!, signal),
    enabled: Boolean(source),
    retry: false,
    staleTime: 10 * 60_000,
  });
  if (!source) return null;
  const rows = query.data?.records ?? [];
  return <section className="pr-panel">
    <h2 className="pr-icon-heading"><Receipt size={20} aria-hidden="true" /> Department purchasing records</h2>
    <p className="pr-muted">{source.label} · {source.kind === 'nyc' ? 'past year' : 'past three years'} · equipment and EMS topics.</p>
    {query.isPending && <p role="status">Looking up published purchasing records…</p>}
    {query.isError && <p>Purchasing records unavailable. <button className="pr-source-link" onClick={() => void query.refetch()}>Retry</button></p>}
    {Boolean(query.data?.incomplete) && <p>Some purchasing searches returned partial results.</p>}
    {Boolean(query.data?.conflicts) && <p>{query.data?.conflicts} conflicting source record identities withheld.</p>}
    {query.isSuccess && rows.length === 0 && <p>{query.data?.incomplete || query.data?.conflicts ? 'No unambiguous matches in the partial results.' : 'No department buyer or issuer matches in the records checked.'}</p>}
    <ul className="pr-source-grid">
      {rows.map(row => <li key={row.key} className="pr-source-tile">
        <span className="pr-evidence-status"><CalendarDays size={14} aria-hidden="true" />{row.publishedDay} · {COMMERCIAL_RESEARCH_LABELS[commercialResearchStatus(row)]}</span>
        <h3>{row.title}</h3>
        {providerPurchaseSourceFields(row).map(field => <p key={field.label}>{field.label} · {field.value}</p>)}
        <p className="pr-muted">{PURCHASE_SOURCE_LIMITATION}</p>
        <a className="pr-source-link" href={row.sourceUrl} target="_blank" rel="noreferrer">Original purchasing record</a>
      </li>)}
    </ul>
  </section>;
}
