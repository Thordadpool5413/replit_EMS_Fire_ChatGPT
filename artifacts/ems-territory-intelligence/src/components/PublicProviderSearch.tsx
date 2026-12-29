import {DirectoryEvidenceFilter} from './DirectoryEvidenceFilter';
import type { Agency, AgencySourceRecordAssociation } from '../types';
import type { PublicDirectoryProvider } from '../services/publicFieldwork';
import { useNationalSourceDirectory } from '../hooks/useNationalSourceDirectory';
import type { PublicSearchScope } from '../services/publicProviderSearch';
import { DepartmentResults } from './DepartmentDirectory';
import {useState} from 'react';
import type {EvidenceCategory} from '../services/departmentCoverage';
import {DirectoryServiceFilters} from './DirectoryServiceFilters';
import {activeDirectoryServiceFilter,DEFAULT_DIRECTORY_SERVICE_FILTER} from '../services/providerCatalog';
export function PublicProviderSearch({
  scope,
  countyUnresolved = false,
  agencies,
  onState,
  onOpen,
  onCreate,
  onDecide,
  onAddToDevice,
  deviceProviderIds,
  catalogStatus = 'ready',
  onRetryCatalog,
}: {
  scope: PublicSearchScope;
  countyUnresolved?: boolean;
  agencies: Agency[];
  onState: (state: string) => void;
  onOpen: (a: Agency) => void;
  onCreate?: (a: Agency) => void | Promise<void>;
  onDecide?: (id: string, a: AgencySourceRecordAssociation) => void;
  onAddToDevice?: (provider: PublicDirectoryProvider) => void;
  deviceProviderIds?: ReadonlySet<string>;
  catalogStatus?: 'loading' | 'ready' | 'error';
  onRetryCatalog?: () => void;
}) {
  const { manifest, error: manifestError, retry: retryManifest } = useNationalSourceDirectory();
  const [serviceFilter,setServiceFilter]=useState(DEFAULT_DIRECTORY_SERVICE_FILTER);
  const [evidenceCategory,setEvidenceCategory]=useState<EvidenceCategory|''>('');
  const ready = Boolean(evidenceCategory) || scope.state !== 'all' || scope.query.trim().length >= 2 || scope.zip.trim().length >= 3 || activeDirectoryServiceFilter(serviceFilter);
  const blocked = countyUnresolved;

  return (
    <section
      className="department-directory"
      data-testid="public-provider-search"
      aria-label="Public provider results"
    >
      <header className="dd-head">
        <h2>EMS &amp; fire directory</h2>
        <label className="dd-state">
          Browse state
          <select
            aria-label="Public provider state"
            value={scope.state}
            onChange={(e) => onState(e.target.value)}
          >
            <option value="all">All states</option>
            {Object.entries(manifest?.stateNames ?? {})
              .filter(([code]) => Object.hasOwn(manifest?.byState ?? {}, code))
              .map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
          </select>
        </label>
      </header>
      {!blocked&&<><DirectoryEvidenceFilter value={evidenceCategory} onChange={setEvidenceCategory}/><DirectoryServiceFilters value={serviceFilter} onChange={setServiceFilter}/></>}
      {manifestError && (
        <p role="alert">
          {manifestError} <button onClick={retryManifest}>Retry</button>
        </p>
      )}
      {!manifest && !manifestError && <p role="status">Loading directory…</p>}
      {catalogStatus === 'loading' && <p role="status" data-testid="status-public-catalog-preparing">Preparing the national provider catalog. Your search will stay here while it loads.</p>}
      {catalogStatus === 'error' && <p role="alert" data-testid="status-public-catalog-error">The national provider catalog is not ready. Your search is preserved. <button type="button" onClick={onRetryCatalog}>Retry catalog</button></p>}
      {blocked && <p role="alert">Select the county again to load its departments.</p>}
      {!ready && !blocked && (
        <p>Choose a state, select a retained evidence category or service classification, or search nationwide by department name, city, ZIP or identifier.</p>
      )}
      {catalogStatus === 'ready' && ready && !blocked && manifest && (
        <DepartmentResults
          scope={{...scope,serviceFilter}}
          evidenceCategory={evidenceCategory}
          states={scope.state === 'all' ? Object.keys(manifest.byState) : [scope.state]}
          agencies={agencies}
          onOpen={onOpen}
          onCreate={onCreate}
          onDecide={onDecide}
          onAddToDevice={onAddToDevice}
          deviceProviderIds={deviceProviderIds}
        />
      )}
    </section>
  );
}
