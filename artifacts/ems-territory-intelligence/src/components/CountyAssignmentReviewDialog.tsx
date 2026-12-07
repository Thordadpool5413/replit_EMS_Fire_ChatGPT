import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import type { Agency } from '../types';
import type { CountyAssignmentReviewRecord } from '../utils/countyEquipmentRecords';

type CountyOption = { countyFips: string; countyName: string; stateCode: string };
type StateOption = { code: string; state: string };

interface CountyAssignmentReviewDialogProps {
  open: boolean;
  onClose: () => void;
  records: CountyAssignmentReviewRecord[];
  counties: CountyOption[];
  states: StateOption[];
  initialState?: string;
  onConfirm: (record: CountyAssignmentReviewRecord, county: CountyOption) => Promise<void>;
}

const safeSourceUrl = (value?: string) => {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
};

function sourceLocationFields(fields: Record<string, unknown>) {
  return ['address', 'city', 'county', 'countyName', 'countyFips', 'postalCode', 'stateCode']
    .flatMap((key) => {
      const value = fields[key];
      return typeof value === 'string' && value.trim() ? [`${key}: ${value.trim()}`] : [];
    });
}

function LocationEvidence({ agency }: { agency: Agency }) {
  const locationLinks = (agency.geographicLinks ?? []).filter((link) =>
    link.relationship === 'located-at' || link.relationship === 'headquartered-in',
  );
  const associations = agency.sourceRecordAssociations ?? [];
  const facts = (agency.sourceFacts ?? []).filter((fact) =>
    fact.geographicLevel === 'county'
    || fact.geographicRelationship === 'located-at'
    || fact.geographicRelationship === 'headquartered-in',
  );
  const registry = agency.registryIdentity;
  const hasEvidence = locationLinks.length > 0 || associations.length > 0 || facts.length > 0 || Boolean(registry);

  return (
    <details className="mt-2 rounded-md border border-border bg-muted/30 p-2 text-xs">
      <summary className="min-h-9 cursor-pointer font-semibold">
        Location and linked source evidence · {locationLinks.length + associations.length + facts.length + (registry ? 1 : 0)}
      </summary>
      {!hasEvidence ? (
        <p className="mt-2 text-muted-foreground">No location-specific source citation is attached to this agency record.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {registry && (
            <li className="break-words">
              <strong>{registry.sourceName}</strong> · {registry.identifier}
              {registry.address && <span> · {registry.address}</span>}
              {(registry.countyName || registry.countyFips) && (
                <span> · Source county: {[registry.countyName, registry.countyFips].filter(Boolean).join(' · ')}</span>
              )}
              {registry.sourceDate && <span> · Source date: {registry.sourceDate}</span>}
              {safeSourceUrl(registry.sourceUrl) && <> · <a className="underline" href={safeSourceUrl(registry.sourceUrl)} target="_blank" rel="noreferrer">Open registry record</a></>}
            </li>
          )}
          {locationLinks.map((link, index) => (
            <li key={`location-link-${index}`} className="break-words">
              <strong>{link.relationship.replaceAll('-', ' ')}</strong> · {link.label}
              {link.sourceGeographyId && <span> · Source geography ID: {link.sourceGeographyId}</span>}
              {link.sourceName && <span> · {link.sourceName}</span>}
              <span> · Basis: {link.matchBasis.replaceAll('-', ' ')}</span>
              {link.geographyVintage && <span> · Vintage: {link.geographyVintage}</span>}
              {link.reportingPeriod && <span> · Period: {link.reportingPeriod}</span>}
              {safeSourceUrl(link.sourceUrl) && <> · <a className="underline" href={safeSourceUrl(link.sourceUrl)} target="_blank" rel="noreferrer">Open source</a></>}
            </li>
          ))}
          {associations.map((association) => (
            <li key={association.id} className="break-words">
              <strong>{association.sourceName}</strong> · Linked agency record {association.sourceRecordId}
              <span> · Decision: {association.decision}; match basis: {association.matchBasis}</span>
              {sourceLocationFields(association.sourceFields).length > 0 && (
                <span> · {sourceLocationFields(association.sourceFields).join(' · ')}</span>
              )}
              {association.sourceDate && <span> · Source date: {association.sourceDate}</span>}
              {safeSourceUrl(association.sourceUrl) && <> · <a className="underline" href={safeSourceUrl(association.sourceUrl)} target="_blank" rel="noreferrer">Open source</a></>}
            </li>
          ))}
          {facts.map((fact) => (
            <li key={fact.id} className="break-words">
              <strong>{fact.sourceName}</strong> · {fact.value}
              <span> · Record {fact.sourceRecordId} · Geography: {fact.geographicLevel} {fact.geographicId}</span>
              {fact.reportingPeriod && <span> · Period: {fact.reportingPeriod}</span>}
              {safeSourceUrl(fact.sourceUrl) && <> · <a className="underline" href={safeSourceUrl(fact.sourceUrl)} target="_blank" rel="noreferrer">Open source</a></>}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

function AgencyLocationEvidence({ agency }: { agency: Agency }) {
  const countyParts = [
    agency.county || 'County not recorded',
    agency.countyFips ? `FIPS ${String(agency.countyFips).padStart(5, '0')}` : '',
  ].filter(Boolean);
  const sourceCountyParts = [agency.sourceCountyName, agency.sourceCountyFips].filter(Boolean);
  const serviceAreas = (agency.geographicLinks ?? []).filter((link) => link.relationship === 'serves');
  const serviceAreaIds = agency.serviceAreaGeographyIds ?? [];

  return (
    <div className="rounded-lg border border-border p-3">
      <p className="font-semibold">{agency.name || 'Agency name not stated'}</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Recorded location: {[agency.address, agency.city, agency.stateCode, agency.zipCode].filter(Boolean).join(', ') || 'Address not recorded'}
      </p>
      <p className="text-sm text-muted-foreground">Recorded county: {countyParts.join(' · ')}</p>
      {sourceCountyParts.length > 0 && (
        <p className="text-sm text-muted-foreground">Original source county: {sourceCountyParts.join(' · ')}</p>
      )}
      {Number.isFinite(agency.latitude) && Number.isFinite(agency.longitude)
        && (agency.latitude !== 0 || agency.longitude !== 0) && (
          <p className="text-xs text-muted-foreground">Recorded coordinates: {agency.latitude}, {agency.longitude}</p>
        )}
      <LocationEvidence agency={agency} />
      {(serviceAreas.length > 0 || serviceAreaIds.length > 0) && (
        <div className="mt-2 rounded-md border border-dashed border-border p-2 text-xs">
          <p className="font-semibold">Service-area geography · context only, not used for county assignment</p>
          <ul className="mt-1 space-y-1">
            {serviceAreas.map((link, index) => (
              <li key={`service-area-${index}`} className="break-words">
                {link.label}{link.sourceName ? ` · ${link.sourceName}` : ''}
                {link.sourceGeographyId ? ` · ID ${link.sourceGeographyId}` : ''}
                {link.reportingPeriod ? ` · ${link.reportingPeriod}` : ''}
                {safeSourceUrl(link.sourceUrl) && <> · <a className="underline" href={safeSourceUrl(link.sourceUrl)} target="_blank" rel="noreferrer">Open source</a></>}
              </li>
            ))}
            {serviceAreaIds.filter((id) => !serviceAreas.some((link) => link.sourceGeographyId === id)).map((id) => (
              <li key={`service-area-id-${id}`}>{id} · no attached source</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function CountyAssignmentReviewDialog({
  open,
  onClose,
  records,
  counties,
  states,
  initialState = '',
  onConfirm,
}: CountyAssignmentReviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [stateFilter, setStateFilter] = useState(initialState);
  const [search, setSearch] = useState('');
  const [selectedCounty, setSelectedCounty] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const stateNames = useMemo(() => new Map(states.map((state) => [state.code, state.state])), [states]);
  const availableStates = useMemo(() => [...new Set(records.map((record) => record.stateCode))]
    .sort((a, b) => (stateNames.get(a) ?? a).localeCompare(stateNames.get(b) ?? b)), [records, stateNames]);
  const filteredRecords = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return records.filter((record) => {
      if (stateFilter && record.stateCode !== stateFilter) return false;
      if (!query) return true;
      return record.agencyName.toLocaleLowerCase().includes(query)
        || record.agencies.some((agency) =>
          [agency.city, agency.address, agency.county, agency.sourceCountyName, agency.fdid, agency.npiNumber]
            .some((value) => value?.toLocaleLowerCase().includes(query)),
        );
    });
  }, [records, search, stateFilter]);
  const pageSize = 20;
  const pageCount = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const pageRecords = filteredRecords.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [search, stateFilter]);
  useEffect(() => {
    if (open) setStateFilter(initialState);
  }, [initialState, open]);
  useEffect(() => {
    setPage((current) => Math.min(current, pageCount));
  }, [pageCount]);

  const confirmAssignment = async (record: CountyAssignmentReviewRecord) => {
    const countyFips = selectedCounty[record.agencyId];
    const county = counties.find((item) => item.countyFips === countyFips && item.stateCode === record.stateCode);
    if (!county) {
      setError('Select a county in the agency’s recorded state before confirming.');
      return;
    }
    const agency = record.agencies.find((item) => item.id === record.agencyId) ?? record.agencies[0];
    if (!agency) {
      setError('The agency record is unavailable. Refresh and try again.');
      return;
    }
    setBusyId(record.agencyId);
    setError('');
    setNotice('');
    try {
      await onConfirm(record, county);
      setNotice(`${record.agencyName} is now assigned to ${county.countyName}.`);
      setSelectedCounty((current) => {
        const next = { ...current };
        delete next[record.agencyId];
        return next;
      });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'The county assignment could not be saved.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="county-assignment-review-title"
      onClose={onClose}
      className="w-[min(900px,96vw)] max-h-[90dvh] overflow-y-auto rounded-xl border border-border bg-background p-4 text-foreground shadow-2xl sm:p-6"
      style={{ color: 'var(--pi-text-primary, #14283f)', background: 'var(--pi-surface, #fff)' }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <MapPin aria-hidden="true" size={15} /> County assignment review
          </p>
          <h2 id="county-assignment-review-title" className="mt-1 text-xl font-bold">Review unresolved agency locations</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Choose one primary county only when the agency’s recorded physical location or a source supports it. Do not use service-area references alone; leave the assignment unresolved when evidence is insufficient.
          </p>
        </div>
        <button autoFocus type="button" className="workspace-button min-h-11" onClick={onClose}>Close</button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(220px,0.7fr)]">
        <label className="text-sm font-medium">
          Search agency or recorded location
          <span className="mt-1 flex min-h-11 items-center gap-2 rounded-md border border-border px-3">
            <Search aria-hidden="true" size={16} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="min-w-0 flex-1 bg-transparent outline-none"
              placeholder="Name, city, address, or identifier"
            />
          </span>
        </label>
        <label className="text-sm font-medium">
          Filter by state
          <select className="mt-1 block min-h-11 w-full rounded-md border border-border bg-background px-3" value={stateFilter} onChange={(event) => setStateFilter(event.target.value)}>
            <option value="">All states · {records.length} records</option>
            {availableStates.map((code) => (
              <option key={code} value={code}>{stateNames.get(code) ?? code} · {code}</option>
            ))}
          </select>
        </label>
      </div>

      {(error || notice) && <p className={`mt-3 text-sm ${error ? 'text-red-700 dark:text-red-300' : 'text-green-800 dark:text-green-300'}`} role={error ? 'alert' : 'status'}>{error || notice}</p>}
      <p className="mt-3 text-sm text-muted-foreground" role="status">
        {filteredRecords.length} unresolved {filteredRecords.length === 1 ? 'agency' : 'agencies'} · {records.filter((record) => record.issue === 'conflicting-county').length} conflicting assignments in the full list
      </p>

      {pageRecords.length > 0 ? (
        <ul className="mt-3 space-y-3">
          {pageRecords.map((record) => {
            const stateCounties = counties.filter((county) => county.stateCode === record.stateCode)
              .sort((a, b) => a.countyName.localeCompare(b.countyName));
            const isBusy = busyId === record.agencyId;
            return (
              <li key={record.agencyId} className="rounded-xl border border-border p-3 sm:p-4" data-testid={`county-assignment-review-${record.agencyId}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold">{record.agencyName}</h3>
                    <p className={`mt-1 text-xs font-semibold ${record.issue === 'conflicting-county' ? 'text-amber-800 dark:text-amber-300' : 'text-muted-foreground'}`}>
                      {record.issue === 'conflicting-county' ? 'Conflicting county evidence' : 'No county could be assigned from the recorded location'}
                      {' · '}{stateNames.get(record.stateCode) ?? record.stateCode}
                    </p>
                  </div>
                  {record.candidateCounties.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      Recorded county candidates: {record.candidateCounties.map((candidate) => `${candidate.countyName} (${candidate.countyFips})`).join(' · ')}
                    </p>
                  )}
                </div>

                <div className="mt-3 space-y-2">
                  {record.agencies.map((agency, index) => (
                    <AgencyLocationEvidence key={`${agency.id}:${index}`} agency={agency} />
                  ))}
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                  <label className="text-sm font-medium">
                    Primary county for aggregation
                    <select
                      className="mt-1 block min-h-11 w-full rounded-md border border-border bg-background px-3"
                      value={selectedCounty[record.agencyId] ?? ''}
                      onChange={(event) => setSelectedCounty((current) => ({ ...current, [record.agencyId]: event.target.value }))}
                      disabled={!stateCounties.length || isBusy}
                    >
                      <option value="">Select a county in {record.stateCode}</option>
                      {stateCounties.map((county) => (
                        <option key={county.countyFips} value={county.countyFips}>{county.countyName} · {county.countyFips}</option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="workspace-button min-h-11"
                    onClick={() => void confirmAssignment(record)}
                    disabled={!selectedCounty[record.agencyId] || isBusy || !stateCounties.length}
                  >
                    {isBusy ? 'Saving…' : 'Confirm primary county'}
                  </button>
                </div>
                {!stateCounties.length && <p className="mt-2 text-sm text-red-700">No county reference list is available for this state; assignment is unavailable.</p>}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-5 rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          {records.length ? 'No unresolved agencies match these filters.' : 'No unresolved county assignments are available in the current agency records.'}
        </p>
      )}

      {filteredRecords.length > pageSize && (
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3">
          <button type="button" className="workspace-button min-h-11" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
          <span className="text-sm text-muted-foreground">Page {page} of {pageCount}</span>
          <button type="button" className="workspace-button min-h-11" disabled={page >= pageCount} onClick={() => setPage((current) => current + 1)}>Next</button>
        </div>
      )}
    </dialog>
  );
}
