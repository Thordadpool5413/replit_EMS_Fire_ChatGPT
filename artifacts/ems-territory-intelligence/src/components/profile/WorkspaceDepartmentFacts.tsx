import { loadAgencyWorkspaceAccess } from '../../services/agencyWorkspaceAccess';
import { workspaceId } from '../../services/privateSession';
import { ProviderDenialDetails } from '../ProviderDenialDetails';
import { getAgencyMedicareDenialMetricForDisplay } from '../../services/agencyMedicareDenialService';
import { AgencyAuthorityEvidence } from './AgencyAuthorityEvidence';
import { ProviderSourceWorkspace } from './ProviderSourceWorkspace';
import { publicProfileSnapshotKinds } from '../../services/privateProviderSourceDisplay';
import { registryIdentityKey, type RegistryIdentity } from '../../services/registryAccountLink';
import { resolveProfileSourceAccount, reconcileProfileWorkspaceMatch } from '../../services/profileSourceAccount';
import { ReviewedLifecycleTimeline } from './ReviewedLifecycleTimeline';
import { StationEquipmentSummary } from './StationEquipmentSummary';
import { useAuth } from '@workspace/replit-auth-web';
import { useQuery } from '@tanstack/react-query';
import { ClipboardList } from 'lucide-react';
import { fetchAgenciesFromReplit } from '../../utils/replitAgencyApi';
import { matchedWorkspaceAgency, workspaceFactsFor } from '../../services/matchedWorkspaceFacts';
import { factSection } from '../../services/departmentBrief';
import type { ProviderProfileRef } from '../../navigation/providerProfileUrl';

export function WorkspaceDepartmentFacts({
  record,
  section,
  identity,
}: {
  record: ProviderProfileRef;
  section: string;
  identity?: RegistryIdentity;
}) {
  const { user } = useAuth();
  const state = record.state;
  const query = useQuery({
    queryKey: ['public-profile-state-workspace', state, user?.id ?? null],
    queryFn: () => fetchAgenciesFromReplit(state),
    enabled: Boolean(user && workspaceId()),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const directory = query.data ?? [];
  const canonical = matchedWorkspaceAgency(record,directory);
  const exact = identity ? reconcileProfileWorkspaceMatch(resolveProfileSourceAccount(identity,directory),canonical) : undefined;
  const linked = identity ? (exact?.status==='linked'?exact.agency:undefined) : canonical;
  const facts = linked ? workspaceFactsFor(record,directory) : [];
  const selected =
    section === 'overview' || section === 'sources'
      ? facts
      : facts.filter(
          (f) => factSection[f.kind] === section || (section === 'grants' && f.kind === 'funding'),
        );
  const agency = user ? linked : undefined;
  const privateKinds = publicProfileSnapshotKinds(section);
  const hasWorkspaceTab = privateKinds.length > 0 || ['people', 'discovery', 'stations'].includes(section);
  const access = useQuery({
    queryKey: ['provider-workspace-access', user?.id],
    queryFn: () => loadAgencyWorkspaceAccess(),
    enabled: Boolean(user && agency && hasWorkspaceTab),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const canReadWorkspace = access.data === 'viewer' || access.data === 'editor';
  const denialMetric = section === 'claims' && agency && canReadWorkspace ? getAgencyMedicareDenialMetricForDisplay(agency) : null;
  return <>
    {selected.length > 0 && <section className="pr-panel">
      <h2 className="pr-icon-heading">
        <ClipboardList size={20} />
        Linked department records
      </h2>
      <dl className="pr-metrics">
        {selected.map((f, i) => (
          <div key={f.label + i}>
            <dt>{f.label}</dt>
            <dd>{f.value}</dd>
            {f.note && <p>{f.note}</p>}
            <small>{f.source}</small>
          </div>
        ))}
      </dl>
    </section>}
    {user && agency && hasWorkspaceTab && canReadWorkspace && <div className="space-y-3" key={user.id + ':' + agency.id}>
      {/* The exact identity profile owns its snapshots; keep canonical-only fallback read-only. */}
      {!identity && privateKinds.map(kind=><ProviderSourceWorkspace key={kind} agencyId={agency.id} kind={kind} expectedRegistryKey={registryIdentityKey(agency.registryIdentity)} readOnly />)}
      {denialMetric && <section className="pr-panel">
        <h2>Documented Medicare denial rate</h2>
        <strong>{denialMetric.ratePct}%</strong>
        <ProviderDenialDetails metric={denialMetric} inline />
      </section>}
      {(section === 'people' || section === 'discovery') && <AgencyAuthorityEvidence agency={agency} autoLoad readOnly />}
      {(section === 'equipment' || section === 'stations') && <StationEquipmentSummary agency={agency} directory={directory} />}
      {section === 'equipment' && <ReviewedLifecycleTimeline agency={agency} directory={directory} />}
    </div>}
  </>;
}
