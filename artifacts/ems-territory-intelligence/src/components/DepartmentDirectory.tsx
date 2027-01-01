import {useServiceNavigation} from './ServiceNavigation';
import {DirectoryEvidenceFilter} from './DirectoryEvidenceFilter';
import { geographyReviewForArea } from '../services/reviewedProviderGeography';
import { loadCountyPracticeLocations } from '../services/countyPracticeLocations';
import { providerProfileHref } from '../navigation/providerProfileUrl';
import {coverageLabels,loadDepartmentCoverage,loadDepartmentEvidenceIndexes,incompleteEvidenceStates,evidenceCategorySections,type Coverage,type EvidenceCategory} from '../services/departmentCoverage';
import { matchedWorkspaceAgency, workspaceFactsFor } from '../services/matchedWorkspaceFacts';
import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Ambulance,
  Building2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Layers3,
  Search,
  Warehouse,
} from 'lucide-react';
import { useNationalSourceDirectory } from '../hooks/useNationalSourceDirectory';
import { activeDirectoryServiceFilter, directoryMatch, filterProviders, loadClassifiedProviderCatalog, loadProviderCatalog, type DirectoryProvider,type DirectoryServiceFilter } from '../services/providerCatalog';
import {DirectoryServiceFilters} from './DirectoryServiceFilters';
import { loadPublicProviderProfile } from '../services/publicProviderProfile';
import { withholdReviewedRegistryCounty } from '../services/registryAccountLink';
import type { PublicSearchScope } from '../services/publicProviderSearch';
import type { Agency, AgencySourceRecordAssociation } from '../types';
import type { PublicDirectoryProvider } from '../services/publicFieldwork';
import {DirectoryDesignation} from './ProviderServiceGeography';
import { ServiceBrief } from './profile/ServiceBrief';
import { RegistryAccountReview } from './RegistryAccountReview';
import { CountyNerisStationDirectory } from './CountyNerisStationDirectory';

type Actions = {
  agencies: Agency[];
  onOpen?: (a: Agency) => void;
  onCreate?: (a: Agency) => void | Promise<void>;
  onDecide?: (id: string, association: AgencySourceRecordAssociation) => void;
  onAddToDevice?: (provider: PublicDirectoryProvider) => void;
  deviceProviderIds?: ReadonlySet<string>;
};

function RecordDetails({ row, ...actions }: { row: DirectoryProvider } & Actions) {
  const source = useQuery({
    queryKey: ['directory-source-details', row.ref],
    queryFn: () => loadPublicProviderProfile(row.ref).then((p) => p ?? null),
  });
  const profile = source.data;
  const id =
    profile?.identity && withholdReviewedRegistryCounty(profile.identity, !!profile.withholdGeography);
  return (
    <div className="dd-source" data-testid={profile ? 'public-provider-profile' : undefined}>
      {source.isPending && <p role="status">Loading source record…</p>}
      {source.isError && <button onClick={() => void source.refetch()}>Retry source record</button>}
      {profile && (
        <>
          <strong>{profile.source.name}</strong>
          <p>
            {profile.identifier} · {profile.source.date}
          </p>
          <p>{profile.address}</p>
          {row.countyReviewNote && <p>{row.countyReviewNote}</p>}
          {row.countyMatchAddress && <p>U.S. Census street-address match: {row.countyMatchAddress}</p>}
          {id && <RegistryAccountReview showPublicProfile={false} identity={id} {...actions} />}
        </>
      )}
    </div>
  );
}

export function DepartmentResults({
  scope,
  states,
  evidenceCategory='',
  compact=false,
  ...actions
}: { scope: PublicSearchScope & { unassignedOnly?: boolean;serviceFilter?:DirectoryServiceFilter }; states: string[]; evidenceCategory?: EvidenceCategory|''; compact?:boolean } & Actions) {
  const stateKey = states.join(',');
  const query = useQuery({
    queryKey: ['department-results', stateKey],
    queryFn: async () => {
      const records: DirectoryProvider[] = [],
        failed: string[] = [];
      let next = 0;
      async function work() {
        while (next < states.length) {
          const code = states[next++];
          try {
            records.push(...(await loadClassifiedProviderCatalog(code)));
          } catch {
            failed.push(code);
          }
        }
      }
      await Promise.all(Array.from({ length: Math.min(states.length, 4) }, work));
      return { records, failed };
    },
    staleTime: 300000,
  });
  const evidenceIndex=useQuery({
    queryKey:['department-evidence-index',stateKey],
    enabled:Boolean(evidenceCategory),
    staleTime:300000,
    queryFn:()=>loadDepartmentEvidenceIndexes(states),
  });
  const unavailableEvidence=useMemo(()=>evidenceCategory&&evidenceIndex.data
    ? [...new Set([...evidenceIndex.data.failed,...incompleteEvidenceStates(query.data?.records??[],evidenceIndex.data.byState)])].sort()
    : [],[evidenceCategory,evidenceIndex.data,query.data]);
  const [visitFilter, setVisitFilter] = useState('');
  const planner = useQuery({
    queryKey: ['provider-visit-tasks'],
    enabled: !!visitFilter,
    staleTime: Infinity,
    queryFn: () => import('../services/weeklyVisits').then(({tasksFor,actionHref})=>({tasksFor,actionHref})),
  });
  const candidates = useMemo(
    () =>
      filterProviders(query.data?.records ?? [], {...scope,documentedCountyOnly:Boolean(evidenceCategory||scope.serviceFilter?.review||visitFilter)})
        .filter(row=>!visitFilter||planner.data?.tasksFor([row.ref.state,row.ref.source,row.ref.id].join('/'),row.name)
          .some(t=>visitFilter==='all'||t.topic===visitFilter))
        .filter(row=>!evidenceCategory||(!unavailableEvidence.includes(row.ref.state)&&Boolean(evidenceIndex.data?.byState[row.ref.state]?.[row.ref.source+'/'+row.ref.id]?.includes(evidenceCategory)))).sort(
        (a, b) =>
          directoryMatch(a,scope.query).rank-directoryMatch(b,scope.query).rank ||
          a.name.localeCompare(b.name) ||
          a.ref.state.localeCompare(b.ref.state) ||
          a.ref.id.localeCompare(b.ref.id),
      ),
    [query.data, scope,evidenceCategory,evidenceIndex.data,unavailableEvidence,visitFilter,planner.data],
  );
  const disputed = scope.countyFips ? candidates.filter(row =>
    row.county !== scope.countyFips && !row.otherPlaces?.some(p => p.county === scope.countyFips)) : [];
  const matches = disputed.length ? candidates.filter(row => !disputed.includes(row)) : candidates;
  const [cursor, setCursor] = useState({ scope: '', page: 0 });
  const signature = [stateKey, visitFilter, scope.category, scope.city, scope.countyFips, scope.query, scope.zip, scope.unassignedOnly,evidenceCategory,scope.serviceFilter?.clinical,scope.serviceFilter?.transport,scope.serviceFilter?.context,scope.serviceFilter?.review].join(
    '|',
  );
  const pages = Math.ceil(matches.length / 8),
    page = cursor.scope === signature ? Math.min(cursor.page, Math.max(0, pages - 1)) : 0;
  const [detail, setDetail] = useState('');
  if (query.isPending) return <p role="status">Loading department profiles…</p>;
  if(evidenceCategory&&evidenceIndex.isPending)return <p role="status">Loading exact provider evidence matches…</p>;
  if(evidenceCategory&&evidenceIndex.isError)return <p role="alert">Provider evidence filter unavailable. <button type="button" onClick={()=>void evidenceIndex.refetch()}>Retry</button></p>;
  const visitSelect=<label className="block text-sm">Visit research
    <select className="block max-w-full border rounded p-2" value={visitFilter}
      onChange={event=>setVisitFilter(event.target.value)} data-testid="visit-research-filter">
      <option value="">All matching providers</option>
      <option value="all">Has a research question</option>
      {['Medical leadership','Clinical performance','Installed equipment','Purchasing history','Service identity'].map(t=>
        <option key={t}>{t}</option>)}
    </select>
  </label>;
  if(visitFilter&&planner.isPending)return <>{visitSelect}<p role="status">Loading research questions…</p></>;
  if(visitFilter&&planner.isError)return <>{visitSelect}<p role="alert">Questions unavailable. <button type="button" onClick={()=>void planner.refetch()}>Retry</button></p></>;
  return (
    <>
      {visitSelect}
      {visitFilter&&<p className="pr-muted">Research questions for this area need verification. Shared reports appear in the weekly planner.</p>}
      {(query.isError || !!query.data?.failed.length) && (
        <p role="alert">
          Department records unavailable for {query.data?.failed.join(', ') || stateKey}.{' '}
          <button className="workspace-button" onClick={() => void query.refetch()}>
            Retry
          </button>
        </p>
      )}
      {unavailableEvidence.length>0&&<p role="alert">Provider evidence unavailable or incomplete for {unavailableEvidence.join(', ')}. Results from other loaded states remain available. <button type="button" onClick={()=>void evidenceIndex.refetch()}>Retry evidence</button></p>}
      {(scope.category==='ems'||activeDirectoryServiceFilter(scope.serviceFilter))&&query.data?.records.some(row=>!row.serviceClassification||(scope.serviceFilter?.review&&!row.serviceTrace))&&<p role="status">Some loaded directory records lack a classification payload. They are not counted as source-reported unknown service levels. Reload the latest directory edition.</p>}
      {activeDirectoryServiceFilter(scope.serviceFilter)&&<p className="pr-muted">Review filters use historical records. Verify the current operator and service level before planning. Combined clinical/transport matches require the same source designation.</p>}
      {scope.category==='ems'&&<p className="pr-muted">EMS includes EMS organizations, combined departments and Fire departments with reported medical capabilities. Choose EMS organization only to narrow the list.</p>}
      {disputed.length>0&&<details className="p-2" data-testid="disputed-county-matches">
        <summary>Review {disputed.length} disputed county matches outside the count</summary>
        <ul>{disputed.map(row=><li key={providerProfileHref(row.ref)}>
          <a className="pr-source-link" href={providerProfileHref(row.ref)}>{row.name}</a> · County association disputed
        </li>)}</ul>
      </details>}
      <div className="dd-count" role="status" data-testid="public-provider-count">
        <Building2 size={16} />
        Public registry · <strong>{matches.length.toLocaleString()}</strong>{' '}
        {matches.length === 1 ? 'department' : 'departments'}
        {query.data?.failed.length||unavailableEvidence.length ? ' in loaded states with available matching evidence' : ''}
      </div>
      {evidenceCategory&&<p className="pr-muted">Showing profiles with retained evidence: {coverageLabels[evidenceCategory]}. Documentary references may describe awards, procurement, accessories or service rather than installed assets. Lifecycle observations may be historical or proposed. Missing source evidence is not zero activity. {scope.countyFips&&"County evidence matches use the existing documented county associations; disputed candidates are listed separately when the evidence filter is cleared."}</p>}
      {matches.length === 0 && !query.data?.failed.length && unavailableEvidence.length===0 && <p>No departments match this search.</p>}
      <ul className={compact?'space-y-2':('dd-cards' + (scope.countyFips ? ' county-provider-cards' : ''))}>
        {matches.slice(page * 8, page * 8 + 8).map((row) => {
          const key = [row.ref.state, row.ref.source, row.ref.id].join('/');
          const deviceProvider: PublicDirectoryProvider = {
            id: key,
            name: row.name,
            stateCode: row.ref.state,
            city: row.city ?? '',
            county: row.county ?? '',
            kind: row.kind,
          };
          const onDevice = actions.deviceProviderIds?.has(key) ?? false;
          const reason=directoryMatch(row,scope.query).label;
          const matchLabel=<>
            {reason&&<p className="text-xs font-medium break-words">{reason}</p>}
            {visitFilter&&planner.data?.tasksFor(key,row.name).filter(t=>visitFilter==='all'||t.topic===visitFilter)
              .map(t=><p key={t.task} className="text-sm break-words">
                <a className="pr-source-link" href={planner.data?.actionHref(t)}>Verify · {t.label}</a> · {t.question}
              </p>)}
          </>;
          if(compact)return <li key={key} className="pr-source-tile" data-testid="public-provider-result">
            <a href={providerProfileHref(row.ref)+(evidenceCategory?'#'+evidenceCategorySections[evidenceCategory]:'')}>{row.name}</a>
            <p>{scope.countyFips?row.ref.state+' · County association '+scope.countyFips:[row.city,row.ref.state].filter(Boolean).join(', ')} · {row.kind}</p>
            {matchLabel}<DirectoryDesignation row={row}/>
          </li>;
          const local =
            scope.countyFips &&
            row.otherPlaces?.find(
              (p) =>
                p.county === scope.countyFips &&
                (!scope.city || p.city.toLowerCase() === scope.city.toLowerCase()),
            );
          const where =
            local &&
            (row.county !== scope.countyFips ||
              (!!scope.city && row.city.toLowerCase() !== scope.city.toLowerCase()))
              ? local.basis + ' · ' + [local.city, row.ref.state].filter(Boolean).join(', ')
              : [row.city, row.ref.state].filter(Boolean).join(', ');
          const saved = matchedWorkspaceAgency(row.ref, actions.agencies);
          const sourceControl = (
            <><button className="dd-source-toggle" type="button" aria-expanded={detail === key}
              onClick={() => setDetail(detail === key ? '' : key)}>
              Registry details
            </button>{saved && actions.onOpen && <button className="dd-source-toggle" type="button"
              onClick={() => actions.onOpen?.(saved)}>Open saved profile</button>}</>
          );
          return (
            <li key={key} data-testid="public-provider-result">
              {matchLabel}
              <ServiceBrief
                workspaceFacts={workspaceFactsFor(row.ref, actions.agencies)}
                record={row.ref}
                name={row.name}
                category={row.kind}
                location={row.countyConflict
                  ? where + ' · County records disagree'
                  : row.countyBasis && !local ? where + ' · ' + row.countyBasis : where}
                directoryRow={row}
                sourceControl={scope.countyFips ? sourceControl : undefined}
              />
              {actions.onAddToDevice && <div className="mt-2 flex flex-wrap items-center gap-2">
                <a className="pr-source-link" href={providerProfileHref(row.ref)}>Open public provider profile</a>
                <button
                  type="button"
                  className="workspace-button"
                  disabled={onDevice}
                  onClick={() => actions.onAddToDevice?.(deviceProvider)}
                  aria-label={onDevice ? 'Provider is already on this device' : 'Add provider to this device worklist'}
                  data-testid="button-add-directory-provider-to-device"
                >
                  {onDevice ? 'On this device' : 'Add to device worklist'}
                </button>
              </div>}
              {evidenceCategory&&<a className="pr-source-link" href={providerProfileHref(row.ref)+'#'+evidenceCategorySections[evidenceCategory]}>Open matched evidence</a>}
              {!scope.countyFips && sourceControl}
              {detail === key && <RecordDetails row={row} {...actions} />}
            </li>
          );
        })}
      </ul>
      {pages > 1 && (
        <nav className="dd-pages" aria-label="Department directory pages">
          <button disabled={!page} onClick={() => setCursor({ scope: signature, page: page - 1 })}>
            <ChevronLeft size={16} />
            Previous
          </button>
          <span>
            {page + 1} of {pages.toLocaleString()}
          </span>
          <button
            disabled={page + 1 >= pages}
            onClick={() => setCursor({ scope: signature, page: page + 1 })}
          >
            Next
            <ChevronRight size={16} />
          </button>
        </nav>
      )}
    </>
  );
}


function CoverageDetails({state,county}:{state:string;county:string}){
  const [open,setOpen]=useState(false);
  const edition=useQuery({queryKey:['department-coverage',state],enabled:open,staleTime:Infinity,queryFn:()=>loadDepartmentCoverage(state)});
  const counts=edition.data?.[county||state];
  return <details className="dd-archive" onToggle={e=>setOpen(e.currentTarget.open)}><summary>Department evidence coverage</summary>
    {open && (edition.isPending?<p>Loading coverage…</p>:edition.isError?<button onClick={()=>void edition.refetch()}>Retry coverage</button>:
    counts ? <>
      <p>{county
        ? 'Counts cover profiles with a documented county association, such as a registry address, station or service area. Profiles with only disputed county candidates remain in the directory for review.'
        : 'Counts cover profiles in the state directory, including profiles awaiting a county association.'}</p>
      <dl className="pr-metrics">{Object.entries(coverageLabels).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{counts[key as keyof Coverage]?.toLocaleString() ?? 'Not loaded'}</dd></div>)}</dl>
    </> : <p>Coverage for this area is unavailable.</p>)}</details>;
}

function CountyPracticeAddresses({ state, county, city, search }: { state: string; county: string; city: string; search: string }) {
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: ['county-nppes-practice', state],
    queryFn: () => loadCountyPracticeLocations(state),
    staleTime: Infinity,
    retry: false,
  });
  const rows = query.data?.[county] ?? [];
  if (query.isSuccess && !rows.length) return null;
  const terms = search.trim().toLowerCase().split(/\s+/);
  const matches = rows.filter((row) => {
    const text = [row.name, row.npi, row.address].join(' ').toLowerCase();
    return (!city || row.city.toLowerCase() === city.toLowerCase()) && terms.every((term) => text.includes(term));
  });
  return (
    <details className="dd-archive" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Additional NPPES practice addresses{rows.length ? ' (' + rows.length + ')' : ''}</summary>
      {open && <>
        <p>CMS-reported addresses with a source-labeled Census or USGS locality match. ZIP and locality matches are approximate county associations, not verified physical stations or service territories. A practice address can belong to an organization based in another state.</p>
        {query.isPending && <p role="status">Loading practice addresses…</p>}
        {query.isError && <button type="button" onClick={() => void query.refetch()}>Retry practice addresses</button>}
        {query.isSuccess && !matches.length && <p>No practice addresses match the search.</p>}
        <ul>
          {matches.map((row) => <li key={row.key} className="pr-source-tile">
            <a className="pr-source-link" href={providerProfileHref(row.record) + '#stations'}>{row.name}</a>
            <p>{row.address}</p>
            {row.relationship==='billing-identity'&&<p>Linked billing organization address, not a verified agency station or service territory.</p>}
            <small>CMS NPPES · NPI {row.npi} · {row.reportingPeriod}{row.countyBasis ? ' · ' + row.countyBasis : ''}{row.record.state !== state ? ' · Parent profile in ' + row.record.state : ''}</small>
            {row.countyEvidence&&<p className="text-xs"><a className="pr-source-link" href={row.countyEvidence.url} target="_blank" rel="noreferrer">{row.countyEvidence.label}</a> · {row.countyEvidence.limitation}</p>}
          </li>)}
        </ul>
      </>}
    </details>
  );
}

function AreaGeographyReview({state,county}:{state:string;county:string}){
 const query=useQuery({queryKey:['geography-review-directory',state],queryFn:()=>loadProviderCatalog(state),staleTime:Infinity});
 const rows=geographyReviewForArea(query.data??[],state,county);
 if(query.isPending)return null;
 if(query.isError)return <p role="status">Geography review context unavailable. <button type="button" onClick={()=>void query.refetch()}>Retry</button></p>;
 if(!rows.length)return null;
 return <details className="dd-archive" data-testid="area-geography-review"><summary>Provider geography research awaiting verification ({rows.length})</summary>
 <p>Separate review context, not confirmed county membership, station locations, service coverage or additional department counts. County selection shows only explicitly researched candidate FIPS codes.</p>
 <ul>{rows.map(({row,evidence:e})=><li key={e.sourceId} className="pr-source-tile">
 <a className="pr-source-link" href={providerProfileHref(row.ref)+'#sources'}>{row.name}</a>
 <p>{e.scope.replace(/_/g,' ')} · {e.candidateCountyFips.length?e.candidateCountyFips.join(', '):'County unresolved'}</p>
 {e.corroboratedAddress&&<p>{e.corroboratedAddress}</p>}
 {e.researchName&&<p>Retained candidate name: {e.researchName}</p>}
 {e.researchAddress&&<p>Candidate address, not verified placement: {e.researchAddress}</p>}
 <p>{e.limitations}</p><a href={e.source.url} target="_blank" rel="noreferrer">Research source</a>
 {!!e.researchSources?.length&&<ul>{e.researchSources.map((s,i)=><li key={i}><a href={s.url} target="_blank" rel="noreferrer">{s.scope}</a>{s.address&&<p>Reported candidate address: {s.address}</p>}{s.npi&&<p>Candidate NPI: {s.npi} (no identity merge)</p>}</li>)}</ul>}
 </li>)}</ul></details>;
}

export function AreaDepartmentDirectory({
  state,
  county,
  city = '',
  category,
  ...actions
}: { state: string; county: string; city?: string; category: PublicSearchScope['category'] } & Actions) {
  const { manifest } = useNationalSourceDirectory();
  const [query, setQuery] = useState('');
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [evidenceCategory,setEvidenceCategory]=useState<EvidenceCategory|''>('');
  const navigation=useServiceNavigation(category);
  const {filter:serviceFilter,setFilter:setServiceFilter}=navigation;
  const [stationsOpen,openStations]=useState(false);
  const selected=stationsOpen?'stations':navigation.category;
  React.useEffect(()=>{
    if (!navigation.revision) return;
    openStations(false);
    setQuery('');
    setUnassignedOnly(false);
    setEvidenceCategory('');
  },[navigation.revision]);
  const tabs = [
    { id: 'all', label: 'All departments', Icon: Layers3 },
    { id: 'ems', label: 'EMS', Icon: Ambulance },
    { id: 'fire', label: 'Fire', Icon: Flame },
    { id: 'stations', label: 'Stations', Icon: Warehouse },
  ] as const;
  const national = !state && !county;
  const area = national ? 'United States' : manifest?.countyNames[county] || manifest?.stateNames[state] || state;
  const ready = !national || unassignedOnly || query.trim().length >= 2 || Boolean(evidenceCategory) || activeDirectoryServiceFilter(serviceFilter);
  return (
    <section
      className="department-directory"
      id="territory-public-source-directory"
      aria-label="Department directory"
    >
      <header className="dd-head">
        <div>
          <p>
            {area}{!national && ' · ' + state}
          </p>
          <h2>Department directory</h2>
        </div>
        <label className="dd-search">
          <Search size={17} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={national ? 'Name, city, ZIP or identifier' : 'Search name, city or ID'}
            aria-label={national ? 'Search national registry' : 'Search departments'}
          />
        </label>
      </header>
      {!national&&<CoverageDetails state={state} county={county}/>}
      {!national&&!city&&<AreaGeographyReview state={state} county={county}/>}
      {selected!=='stations'&&<DirectoryEvidenceFilter value={evidenceCategory} onChange={setEvidenceCategory}/>}
      <DirectoryServiceFilters value={serviceFilter} onChange={setServiceFilter}/>
      {!county && <label className="dd-unassigned">
        <input type="checkbox" checked={unassignedOnly} onChange={(e) => setUnassignedOnly(e.target.checked)} />
        Show only departments awaiting a county
      </label>}
      <div className="dd-tabs" role="group" aria-label="Directory views">
        {tabs
          .filter(t => t.id !== 'stations' || !!county)
          .map(({ id, label, Icon }) => (
            <button key={id} type="button" aria-pressed={selected === id} onClick={() => { openStations(id==='stations'); if(id!=='stations') navigation.setCategory(id); }}>
              <Icon size={16} />
              {label}
            </button>
          ))}
      </div>
      {county && !activeDirectoryServiceFilter(serviceFilter) && (selected === 'all' || selected === 'ems') &&
        <CountyPracticeAddresses state={state} county={county} city={city} search={query} />}
      {selected === 'stations' ? (
        <CountyNerisStationDirectory
          stateCode={state}
          countyFips={county}
          countyName={area}
          city={city}
          externalQuery={query}
          scope={navigation.category}
          serviceFilter={serviceFilter}
          agencies={actions.agencies}
          onOpenSavedAgency={actions.onOpen}
          onDecideSourceRecord={actions.onDecide}
        />
      ) : !ready ? (
        <p>Enter at least two characters, choose a filter or select a state to browse providers.</p>
      ) : national && !manifest ? null : (
        <DepartmentResults
          states={national ? Object.keys(manifest?.byState ?? {}).sort() : [state]}
          evidenceCategory={evidenceCategory}
          scope={{ state:state||'all', countyFips: county, city, zip: '', category: selected, query, unassignedOnly,serviceFilter }}
          {...actions}
        />
      )}
    </section>
  );
}
