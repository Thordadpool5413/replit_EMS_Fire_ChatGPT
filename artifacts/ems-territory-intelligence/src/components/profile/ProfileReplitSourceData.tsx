import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@workspace/replit-auth-web';
import { ArrowUpRight, Database } from 'lucide-react';
import { fetchPublicAgenciesFromReplit } from '../../utils/replitAgencyApi';
import type { RegistryIdentity } from '../../services/registryAccountLink';
import { resolveProfileSourceAccount } from '../../services/profileSourceAccount';
import { ProviderSourceWorkspace } from './ProviderSourceWorkspace';

const sourceKindsBySection = {
  equipment: ['inventory', 'purchases'],
  grants: ['funding'],
  quality: ['clinical'],
  operations: ['operations'],
  claims: ['billing'],
  sources: ['inventory', 'purchases', 'clinical', 'operations', 'funding', 'billing'],
} as const;

type Section = keyof typeof sourceKindsBySection | 'overview';
type WorkspaceRole = 'viewer' | 'editor' | 'denied';

async function loadWorkspaceRole(): Promise<WorkspaceRole> {
  const response = await fetch('/api/agencies/access', { credentials: 'include', cache: 'no-store' });
  if (response.status === 403 || response.status === 401) return 'denied';
  if (!response.ok) throw new Error('Saved workspace access is unavailable.');
  const body = await response.json() as { role?: string };
  if (body.role !== 'viewer' && body.role !== 'editor') throw new Error('Saved workspace access is unavailable.');
  return body.role;
}

export function ProfileReplitSourceData({ identity, section }: { identity?: RegistryIdentity; section: string }) {
  const { user, login } = useAuth();
  const agencies = useQuery({
    queryKey: ['public-profile-native-workspace', identity?.stateCode],
    queryFn: () => fetchPublicAgenciesFromReplit(identity!.stateCode),
    enabled: Boolean(identity),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
    retry: false,
  });
  const access = useQuery({
    queryKey: ['agency-workspace-access', user?.id],
    queryFn: loadWorkspaceRole,
    enabled: Boolean(user),
    staleTime: 30_000,
    retry: false,
  });
  if (!identity || (section !== 'overview' && section !== 'sources' && !(section in sourceKindsBySection))) return null;
  if (agencies.isPending) {
    return section === 'overview' || section === 'sources'
      ? <section className="pr-panel" aria-label="Replit provider data"><p role="status">Checking linked Replit provider records…</p></section>
      : null;
  }
  if (agencies.isError) {
    return section === 'overview' || section === 'sources'
      ? <section className="pr-panel" aria-label="Replit provider data">
          <h2 className="pr-icon-heading"><Database size={19} aria-hidden="true" /> Replit provider data</h2>
          <p>Saved provider records could not be checked. Registry information remains available above.</p>
          <button className="pr-source-link" type="button" onClick={() => void agencies.refetch()}>Retry</button>
        </section>
      : null;
  }
  const match = resolveProfileSourceAccount(identity, agencies.data ?? []);
  if (match.status !== 'linked') {
    if (section !== 'overview' && section !== 'sources') return null;
    const directoryUrl = new URL(window.location.href);
    directoryUrl.searchParams.delete('profile');
    directoryUrl.searchParams.set('state', identity.stateCode);
    directoryUrl.hash = 'territory-public-source-directory';
    const review = match.status === 'ambiguous' || match.status === 'review';
    return <section className="pr-panel" aria-label="Replit provider data">
      <h2 className="pr-icon-heading"><Database size={19} aria-hidden="true" /> Replit provider data</h2>
      {review ? <>
        <p>This registry identity has possible saved-account matches. No private records are attached until the identity is reviewed and uniquely linked.</p>
        <ul>{match.agencies.slice(0, 5).map(agency => <li key={agency.id}>{agency.name} · {agency.stateCode}</li>)}</ul>
      </> : <p>No saved Replit account is linked to this exact registry identity yet. Public registry details and linked public evidence remain shown in this profile.</p>}
      <a className="pr-source-link" href={directoryUrl.toString()}>
        Review the registry listing in the provider directory <ArrowUpRight size={14} aria-hidden="true" />
      </a>
    </section>;
  }

  if (section === 'overview') {
    return <section className="pr-panel" aria-label="Replit provider data">
      <h2 className="pr-icon-heading"><Database size={19} aria-hidden="true" /> Replit provider data</h2>
      <p>Linked by the exact registry identity to <strong>{match.agency.name}</strong>. Private source reports keep their own source, date and reporting scope.</p>
      <a className="pr-source-link" href="#sources">Open saved source records <ArrowUpRight size={14} aria-hidden="true" /></a>
    </section>;
  }

  const kinds = sourceKindsBySection[section as keyof typeof sourceKindsBySection];
  return <section className="pr-panel pr-workspace-sources" aria-label="Private Replit source records">
    <h2 className="pr-icon-heading"><Database size={19} aria-hidden="true" /> Replit source records</h2>
    {!user ? <>
      <p>These records are private to authorized Replit workspace members.</p>
      <button type="button" className="pr-source-link" onClick={login}>Sign in with Replit to view</button>
    </> : access.isPending ? <p role="status">Checking saved-record access…</p> :
      access.data === 'denied' ? <p>Private source records are available only to authorized workspace members.</p> :
      access.isError ? <p>Workspace access could not be checked. Retry after signing in again.</p> :
      kinds.map(kind => <ProviderSourceWorkspace key={kind} agencyId={match.agency.id} kind={kind} />)}
  </section>;
}
