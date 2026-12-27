import { workspaceId } from '../../services/privateSession';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@workspace/replit-auth-web';
import { ArrowUpRight, Database } from 'lucide-react';
import { batchSyncAgenciesToReplit, fetchPublicAgenciesFromReplit, fetchAgenciesFromReplit } from '../../utils/replitAgencyApi';
import { canCreateRegistryAccount, registryIdentityKey, type RegistryIdentity } from '../../services/registryAccountLink';
import { resolveProfileSourceAccount, reconcileProfileWorkspaceMatch } from '../../services/profileSourceAccount';
import { matchedWorkspaceAgency } from '../../services/matchedWorkspaceFacts';
import { publicProfileSnapshotKinds } from '../../services/privateProviderSourceDisplay';
import type {ProviderProfileRef} from '../../navigation/providerProfileUrl';
import { createSourceNativeAgency } from '../../services/sourceNativeAgency';
import { ProviderSourceWorkspace } from './ProviderSourceWorkspace';

type WorkspaceRole = 'viewer' | 'editor' | 'denied';

async function loadWorkspaceRole(): Promise<WorkspaceRole> {
  const response = await fetch('/api/agencies/access', { credentials: 'include', cache: 'no-store' });
  if (response.status === 403 || response.status === 401) return 'denied';
  if (!response.ok) throw new Error('Saved workspace access is unavailable.');
  const body = await response.json() as { role?: string };
  if (body.role !== 'viewer' && body.role !== 'editor') throw new Error('Saved workspace access is unavailable.');
  return body.role;
}

export function ProfileReplitSourceData({ identity, section, record }: { identity?: RegistryIdentity; section: string; record?:ProviderProfileRef }) {
  const { user, login } = useAuth();
  const queryClient = useQueryClient();
  const [createConfirmed, setCreateConfirmed] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createMessage, setCreateMessage] = useState('');
  const agencies = useQuery({
    queryKey: ['public-profile-native-workspace', identity?.stateCode, workspaceId() ?? null],
    queryFn: () => workspaceId() ? fetchAgenciesFromReplit(identity!.stateCode) : fetchPublicAgenciesFromReplit(identity!.stateCode),
    enabled: Boolean(identity),
    staleTime: 30_000,
    gcTime: 0,
    retry: false,
  });
  const access = useQuery({
    queryKey: ['agency-workspace-access', user?.id],
    queryFn: loadWorkspaceRole,
    enabled: Boolean(user),
    staleTime: 30_000,
    retry: false,
  });
  const kinds=publicProfileSnapshotKinds(section);
  if (!identity || (section !== 'overview' && !kinds.length)) return null;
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
  const directory=agencies.data??[];
  const exact=resolveProfileSourceAccount(identity,directory);
  const match=record?reconcileProfileWorkspaceMatch(exact,matchedWorkspaceAgency(record,directory)):exact;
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
      </> : <p>{workspaceId() ? 'No saved account matches this registry entry.' : 'Sign in with workspace access to check for a saved account.'}</p>}
      <div className="mt-2 flex flex-col items-start gap-2">
        {!review && canCreateRegistryAccount(identity) && section === 'overview' && (
          !user ? <button className="pr-source-link" type="button" onClick={login}>Sign in to view saved profiles</button> :
          access.data === 'editor' ? <details className="pr-source-review-create">
            <summary>Create a Replit profile from this source</summary>
            <p>This saves the public registry identity only. It does not add equipment, supplier, grant, clinical or operating metrics; those must come from separate source records.</p>
            <label className="block"><input type="checkbox" checked={createConfirmed} disabled={creating}
              onChange={event => setCreateConfirmed(event.target.checked)} />
              I reviewed this registry entry and want to create its Replit profile.
            </label>
            <button className="workspace-button" type="button" disabled={!createConfirmed || creating} onClick={async () => {
              setCreating(true);
              setCreateMessage('');
              try {
                const account = createSourceNativeAgency(identity, agencies.data ?? []);
                const createdIds = await batchSyncAgenciesToReplit([account], 1);
                if (!createdIds.includes(account.id)) throw new Error('Replit did not confirm a new account. Refresh and review existing matches before retrying.');
                setCreateConfirmed(false);
                await agencies.refetch();
                await queryClient.invalidateQueries({ queryKey: ['public-profile-native-workspace', identity.stateCode] });
              } catch (error) {
                setCreateMessage(error instanceof Error ? error.message : 'The Replit profile could not be saved.');
              } finally {
                setCreating(false);
              }
            }}>{creating ? 'Saving to Replit…' : 'Create source-only profile'}</button>
            {createMessage && <p role="status">{createMessage}</p>}
          </details> : access.data === 'viewer' ? <p>Replit access is read-only for this account.</p> :
            access.isPending ? <p role="status">Checking Replit editing access…</p> :
              access.isError || access.data === 'denied' ? <p>Creating a saved profile requires an authorized Replit editor account.</p> : null
        )}
        <a className="pr-source-link" href={directoryUrl.toString()}>
          Review the registry listing in the provider directory <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </div>
    </section>;
  }

  if (section === 'overview') {
    return <section className="pr-panel" aria-label="Replit provider data">
      <h2 className="pr-icon-heading"><Database size={19} aria-hidden="true" /> Replit provider data</h2>
      <p>Linked by the exact registry identity to <strong>{match.agency.name}</strong>. Private source reports keep their own source, date and reporting scope.</p>
      <a className="pr-source-link" href="#sources">Open saved source records <ArrowUpRight size={14} aria-hidden="true" /></a>
    </section>;
  }

  return <section className="pr-panel pr-workspace-sources" aria-label="Private Replit source records">
    <h2 className="pr-icon-heading"><Database size={19} aria-hidden="true" /> Replit source records</h2>
    {!user ? <>
      <p>These records are private to authorized Replit workspace members.</p>
      <button type="button" className="pr-source-link" onClick={login}>Sign in with Replit to view</button>
    </> : access.isPending ? <p role="status">Checking saved-record access…</p> :
      access.data === 'denied' ? <p>Private source records are available only to authorized workspace members.</p> :
      access.isError ? <p>Workspace access could not be checked. Retry after signing in again.</p> :
      kinds.map(kind => <ProviderSourceWorkspace key={kind} agencyId={match.agency.id} kind={kind} expectedRegistryKey={registryIdentityKey(match.agency.registryIdentity)} readOnly={access.data!=='editor'} />)}
  </section>;
}
