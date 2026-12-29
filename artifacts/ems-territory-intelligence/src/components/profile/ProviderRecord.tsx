import { RetainedProfile } from '../RetainedWorkspace';
import {FloridaRelatedRecords} from './FloridaRelatedRecords';
import { ProviderPerformance, PediatricEvidence, PayerSnapshot } from './ProviderPerformance';
import {UsfaOperationsEvidence} from './UsfaOperationsEvidence';
import {FunctionalFieldEvidence,ProviderFieldLineage} from './ProviderFieldLineage';
import { NationalReconciliationPanel } from '../NationalReconciliationPanel';
import {ProviderRetainedOrganizationBilling} from '../RetainedOrganizationBilling';
import { TexasLinkedLocations } from './TexasHistoricalLocationEvidence';
import { loadDepartmentBrief } from '../../services/departmentBrief';
import { ProviderCapabilities } from './ProviderCapabilities';
import { ProviderServiceClassificationView } from './ProviderServiceClassificationView';
import { classifyProviderServices } from '../../services/providerServiceClassification';
import { DepartmentAwardLedger } from './DepartmentAwardLedger';
import { StationContactHistory } from './StationContactHistory';
import {loadSourceDirectoryManifest} from '../../services/nationalSourceDirectory';
import { DepartmentContacts } from './DepartmentContacts';
import { WorkspaceDepartmentFacts } from './WorkspaceDepartmentFacts';
import { loadProviderCatalog, exactDirectoryProvider } from '../../services/providerCatalog';
import { directoryMembership, directoryKind } from '../../services/directoryOrganization';
import { departmentKey, profileSourceKey, isNppesIdentityCandidate } from '../../services/departmentIdentity';
import { ServiceBrief, DepartmentSourceFields } from './ServiceBrief';
import { departmentAliases, isCombinedDepartment } from '../../services/departmentIdentity';
import { ProviderChanges } from './ProviderChanges';
import { DiscoveryCoach } from './DiscoveryCoach';
import { ProviderStory } from './ProviderStory';
import { InlineAgencyRecords } from './InlineAgencyRecords';
import { KingCountyOutcome } from '../PublicProviderEvidenceCoverage';
import { ProviderEvidenceStatus } from '../PublicProviderEvidenceCoverage';
import { RegionalAedSources } from '../RegionalAedSources';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, ArrowLeft, ArrowUpRight, Building2, CalendarDays, ClipboardList, FileText, HeartPulse, MapPin, Shield, Truck, Landmark, Users, Receipt } from 'lucide-react';
import { findProviderEvidenceByConfirmedKeys, findProviderEvidence, providerEvidenceFloridaLicense, providerEvidenceNerisId, type ProviderEvidence, type ProviderEvidenceSource } from '../../data/providerProfileEvidence';
import { parseProviderProfileRef } from '../../navigation/providerProfileUrl';
import type {ProviderProfileRef} from '../../navigation/providerProfileUrl';
import { LISTING_LOCATION_LABELS, type OfficialAddressEvidence } from '../../services/nationalLocationSnapshot';
import { addressText } from '../../services/providerLocationContract';
import { loadPublicProviderProfile, type PublicProviderProfile } from '../../services/publicProviderProfile';
import { loadUsfaProfileOperations } from '../../services/usfaProfileOperations';
import { safeSourceUrl } from '../../services/factReviewStore';
import { workspaceRole } from '../../services/privateSession';
import { usePublicFieldwork } from '../../hooks/usePublicFieldwork';
import { providerContactCorroboration } from '../../services/professionalContacts';
import brandLogo from '../../assets/images/nicks_ems_logo_1792367124466.jpg';
import combinedArt from '../../assets/provider-station-art.webp';
import fireArt from '../../assets/provider-fire-art.webp';
import emsArt from '../../assets/provider-ems-art.webp';
import { CmsAmbulanceEvidencePanel } from './CmsAmbulanceEvidencePanel';
import { NppesPracticeLocationsPanel } from './NppesPracticeLocationsPanel';
import {ProviderCapitalPlanning} from './ProviderCapitalPlanning';
import {equipmentQuantityLabel} from '../../services/equipmentAssetLifecycle';
import { ProviderEquipmentFunding, ProviderSourceLink } from './ProviderEquipmentFunding';
import { ProviderFootprint } from './ProviderFootprint';
import { PublicRetainedProviderFactsPanel } from '../PublicRetainedProviderFactsPanel';
import { ProviderCallBrief } from './ProviderCallBrief';
import { ProviderOverviewPreparation } from './ProviderOverviewPreparation';
import { ProviderPurchasing } from './ProviderPurchasing';
import { ProviderPublishedBilling } from './ProviderPublishedBilling';
import { ProviderOfficialEligibility } from './ProviderOfficialEligibility';
import { ProviderClinicalRelationship } from './ProviderClinicalRelationship';
import {PhysicianProviderNetwork} from '../ClinicalEvidenceDirectory';
import { ProviderMetrics } from './ProviderMetrics';
import { ProfileReplitSourceData } from './ProfileReplitSourceData';
import { ProviderGrants, ProviderPeople, ProviderStations, FloridaProviderContacts } from './ProviderPublicSources';
import { formatProviderMetric, providerCurrency } from '../../services/providerCardIntelligence';

const sections = [
  { id: 'overview', label: 'Overview', icon: Building2 },
  { id: 'discovery', label: 'Discovery', icon: Users },
  { id: 'equipment', label: 'Equipment & funding', icon: ClipboardList },
  { id: 'grants', label: 'Grants', icon: Landmark },
  { id: 'people', label: 'People', icon: Users },
  { id: 'stations', label: 'Stations', icon: Truck },
  { id: 'quality', label: 'Quality & outcomes', icon: HeartPulse },
  { id: 'operations', label: 'Operations', icon: Activity },
  { id: 'claims', label: 'Claims', icon: Receipt },
  { id: 'sources', label: 'Sources', icon: FileText },
] as const;

function selectedSection() {
  return sections.find(({ id }) => '#' + id === window.location.hash)?.id ?? 'overview';
}

function directoryHref(profile?: PublicProviderProfile, county?: string) {
  if (!profile) return import.meta.env.BASE_URL;
  const params = new URLSearchParams({ state: profile.stateCode, provider: profile.kind === 'Fire department' ? 'fire' : 'ems' });
  if (county) params.set('county', county);
  return '?' + params + '#territory-public-source-directory';
}

function SourceSummary({ profile }: { profile: PublicProviderProfile }) {
  const sourceUrl = safeSourceUrl(profile.source.url);
  return <aside className="pr-panel pr-source-summary" aria-label="Registry and dates">
    <div>
      <h2><FileText size={19} aria-hidden="true" />Registry</h2>
      <p>{profile.source.name}</p>
      <p className="pr-muted">{profile.identifier}</p>
      {sourceUrl && <a className="pr-source-link" href={sourceUrl} target="_blank" rel="noreferrer">Open registry record <ArrowUpRight size={14} aria-hidden="true" /></a>}
    </div>
    <div>
      <h2><CalendarDays size={19} aria-hidden="true" />Reporting dates</h2>
      <p>{profile.source.date || 'Registry date not reported'}</p>
      <p className="pr-muted">Department records carry their own dates and reporting periods.</p>
    </div>
  </aside>;
}

function Operations({ profile, evidence, records, record }: { profile: PublicProviderProfile; evidence?: ProviderEvidence; records?: readonly PublicProviderProfile[]; record?: ProviderProfileRef|null }) {
  const metrics = evidence?.operations ?? [];
  const identity = profile.identity;
  const usfaKey = departmentKey(profile.stateCode, profile.registryKey) ?? (identity?.sourceName === 'USFA NFDR' ? profile.registryKey : undefined);
  const usfa = useQuery({
    queryKey: ['usfa-profile-operations', profile.stateCode, usfaKey],
    queryFn: () => usfaKey ? loadUsfaProfileOperations(profile.stateCode, usfaKey) : null,
    enabled: Boolean(usfaKey),
    retry: false,
  });
  return <section className="pr-panel pr-operations">
    <h2 className="pr-icon-heading"><Activity size={21} aria-hidden="true" /> Operations</h2>
    <ProviderServiceClassificationView record={record} service={classifyProviderServices(records??[profile],evidence)} />
    <ProviderCapabilities evidence={evidence} />
    {metrics.length ? (
      <ProviderMetrics metrics={metrics} />
    ) : <p className="pr-muted">No local department report on file.</p>}
    {usfaKey && usfa.isPending && <p className="pr-muted" role="status">Loading registry staffing and station figures…</p>}
    {usfaKey && usfa.isError && <p className="pr-muted" role="status">Registry staffing and station figures are unavailable. <button type="button" className="pr-source-link" onClick={() => void usfa.refetch()}>Retry</button></p>}
    <UsfaOperationsEvidence data={usfa.data}/>
    {profile.reportedStationCount != null && <p>{profile.reportedStationCount.toLocaleString('en-US')} stations reported by {profile.stationCountSource}.</p>}

  </section>;
}

declare const __ATLAS_RETAINED_STREETS__: readonly OfficialAddressEvidence[];

// This destination is a reviewed street only. Never infer coordinates or use a raw registry address.
function reviewedStreetDestination(profile: PublicProviderProfile) {
  if (profile.withholdGeography || profile.coordinates || profile.mappedAddress || profile.directionsUrl ||
      profile.locationLabel !== LISTING_LOCATION_LABELS.pending || !profile.registryKey?.startsWith('FDID:') ||
      typeof __ATLAS_RETAINED_STREETS__ === 'undefined') return;
  const matches = __ATLAS_RETAINED_STREETS__.filter(row => row.key === profile.registryKey);
  if (matches.length !== 1) return;
  const row = matches[0];
  const street = addressText(row.address);
  if (row.name !== profile.name || row.state !== profile.stateCode || row.address.state !== profile.stateCode ||
      !row.countyFips || row.countyFips !== profile.countyFips || row.address.zip !== profile.zip?.slice(0, 5) ||
      row.address.city.toLowerCase() !== profile.city?.toLowerCase() || street !== profile.address ||
      !row.sourceUrl || row.sourceUrl !== profile.addressSource?.url || row.authority !== profile.addressSource?.label) return;
  return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(street);
}

function Overview({ profile }: { profile: PublicProviderProfile }) {
  const reviewedStreet = reviewedStreetDestination(profile);
  const directionsUrl = profile.directionsUrl ?? reviewedStreet;
  return <section className="pr-panel pr-overview">
    <h2>Department overview</h2>
    <div className="pr-overview-grid">
      <div>
        <h3><MapPin size={18} aria-hidden="true" />Recorded location</h3>
        <p className="pr-record-value">{profile.address || 'Street address not reported'}</p>
        <p>{[profile.city, profile.state].filter(Boolean).join(', ')}</p>
        {profile.locationLabel && <p className="pr-muted">{profile.locationLabel}</p>}
        {profile.locationNote && <p>{profile.locationNote}</p>}
        {profile.recordedAddress && <p className="pr-muted">Original registry address · {profile.recordedAddress}</p>}
        {profile.addressSource && <a className="pr-source-link" href={profile.addressSource.url} target="_blank" rel="noreferrer">{profile.addressSource.label}</a>}
        {reviewedStreet && <p className="pr-muted">Street address only. Confirm the entrance before travel.</p>}
        {directionsUrl && <a className="pr-source-link pr-directions" href={directionsUrl} target="_blank" rel="noreferrer">Directions <ArrowUpRight size={14} aria-hidden="true" /></a>}
      </div>
      <div>
        <h3><Shield size={18} aria-hidden="true" />Agency record</h3>
        <p className="pr-record-value">{profile.kind}</p>
        <p>{profile.identifier}</p>
        {profile.countyFips && <p className="pr-muted">County FIPS {profile.countyFips}</p>}
        {profile.identity?.serviceLevel && <p>Reported service level · {profile.identity.serviceLevel}</p>}
        {profile.identity?.licenseIssuedAt && <p>Reported license issued · {profile.identity.licenseIssuedAt}</p>}
        {profile.identity?.licenseExpiresAt && <p>Reported license expiration · {profile.identity.licenseExpiresAt}</p>}
      </div>
    </div>
  </section>;
}

function Quality({ evidence, loading, failed }: { evidence?: ProviderEvidence; loading: boolean; failed: boolean }) {
  const metrics = evidence?.quality ?? [];
  return <section className="pr-panel pr-operations">
    <h2 className="pr-icon-heading"><HeartPulse size={21} aria-hidden="true" /> Quality &amp; outcomes</h2>
    <p className="pr-muted">Department-level figures with the original reporting dates. When the report includes a measure definition, it appears next to the value.</p>
    {metrics.length > 0
      ? <ProviderMetrics metrics={metrics} />
      : <p role="status">{failed ? 'Could not load the department report.' : loading ? 'Checking department reports…' : 'No public department outcome or performance measures in the linked reports.'}</p>}
    <div className="pr-quality-followup">
      <h3>Measures to confirm with the department</h3>
      <p className="pr-muted">Cardiac arrest survival to discharge, bystander CPR or AED use, CPR fraction and compression quality, first-shock timing, and case-review workflow.</p>
    </div>
  </section>;
}

function Sources({ profile, evidence }: { profile: PublicProviderProfile; evidence?: ProviderEvidence }) {
  const rows: { source: ProviderEvidenceSource }[] = [...(evidence?.equipment ?? []), ...(evidence?.funding ?? []), ...(evidence?.operations ?? []), ...(evidence?.quality ?? []), ...(evidence?.billing ?? []), ...(evidence?.payerMix ?? []), ...(evidence?.billingDenials ?? []), ...(evidence?.accountContext ?? []), ...(evidence?.contacts ?? []), ...(evidence?.serviceCapabilities ?? [])];
  rows.push(...(evidence?.identitySources ?? []).map(source => ({ source })), ...(evidence?.procurement ?? []));
  rows.push(...(evidence?.serviceAreas ?? []), ...(evidence?.offices ?? []));
  rows.push(...(evidence?.stationDirectories ?? (evidence?.stationDirectory ? [evidence.stationDirectory] : [])));
  for (const contact of evidence?.contacts ?? []) {
    const source=providerContactCorroboration(contact);
    if(source) rows.push({source});
  }
  for (const oversight of evidence?.medicalOversight ?? []) {
    rows.push({ source: oversight.source }, ...oversight.corroboration.map(source => ({ source })));
  }
  const sources = [...new Map(rows.map(({ source }) => [source.url, source])).values()];
  return <section className="pr-panel pr-sources">
    <h2>Sources</h2>
    <ProviderCapabilities evidence={evidence} />
    <ul>
      {safeSourceUrl(profile.source.url) && <li><ProviderSourceLink source={{ label: profile.source.name, url: profile.source.url, date: profile.source.date || 'date not reported' }} /></li>}
      {sources.map((source) => <li key={source.url}><ProviderSourceLink source={source} /></li>)}
    </ul>
    <p className="pr-muted">Review the original record before relying on locations, equipment, funding or clinical data.</p>
  </section>;
}

function ProfileGlance({ evidence }: { evidence?: ProviderEvidence }) {
  const equipment = evidence?.equipment?.slice().sort((a, b) => {
    const date = (item: typeof a) => item.lastPurchasedOn ?? item.acquiredOn ?? item.paidOn ?? item.approvedOn ?? item.source.date.match(/\d{4}(?:-\d{2}){0,2}/)?.[0] ?? '';
    return date(b).localeCompare(date(a));
  })[0];
  const fundingDate = (item: NonNullable<ProviderEvidence['funding']>[number]) =>
    item.source.date.match(/\d{4}(?:-\d{2}){0,2}/)?.[0] ?? String(item.fiscalYear ?? '');
  const funding = evidence?.funding?.slice().sort((a, b) => fundingDate(b).localeCompare(fundingDate(a)))[0];
  const person = evidence?.contacts?.find(row => row.name);
  const metric = evidence?.quality?.find(row => /ROSC/i.test(row.label)) ?? evidence?.operations?.[0] ?? evidence?.quality?.[0];
  const glance = [
    equipment && { anchor: 'equipment', label: 'Equipment', value: equipment.model ?? equipment.deployment ?? equipment.category,
      note: [equipment.manufacturer, equipment.supplier, equipmentQuantityLabel(equipment), equipment.deployment, equipment.status, equipment.lastPurchasedOn ?? equipment.acquiredOn ?? equipment.paidOn ?? equipment.approvedOn ?? equipment.source.date].filter(Boolean).join(' · '), icon: ClipboardList },
    funding && { anchor: 'equipment', label: 'Funding & purchasing', value: funding.amount === undefined ? funding.title : providerCurrency.format(funding.amount),
      note: [funding.title, funding.status, funding.source.date, funding.spendBy && 'Spend by ' + funding.spendBy].filter(Boolean).join(' · '), icon: Landmark },
    person && { anchor: 'people', label: person.role, value: person.name, note: [person.phone ?? person.email, person.source.date].filter(Boolean).join(' · '), icon: Users },
    metric && { anchor: evidence?.quality?.includes(metric) ? 'quality' : 'operations', label: metric.label,
      value: formatProviderMetric(metric), note: metric.reportingPeriod ?? metric.source.date, icon: Activity },
  ];
  if (!glance.some(Boolean)) return null;
  return <section className="pr-glance" aria-label="Profile at a glance">
    {glance.map(item => item && <a className="pr-panel" key={item.label} href={'#' + item.anchor}>
      <span className="pr-icon-heading"><item.icon size={17} aria-hidden="true" />{item.label}</span>
      <strong>{item.value}</strong><small className="pr-muted">{item.note}</small>
    </a>)}
  </section>;
}

function Claims({ brief, evidence, loading, unavailable }: {
  brief?: Awaited<ReturnType<typeof loadDepartmentBrief>>;
  evidence?: ProviderEvidence;
  loading: boolean;
  unavailable: boolean;
}) {
  const billingNpis = brief?.payments.map(({ npi }) => npi) ?? [];
  return <section className="pr-panel">
    <h2 className="pr-icon-heading"><Receipt size={22} aria-hidden="true" /> Claims &amp; reimbursement</h2>
    <PayerSnapshot brief={brief} failed={unavailable} loading={loading}/>
    <p className="pr-muted">Charges, allowed amounts and payments describe different amounts. Published service rows alone cannot establish a denial rate. Check the payer, period and adjudicated claims in the source.</p>
    <ProviderPublishedBilling evidence={evidence} />
    {billingNpis.map(npi => <CmsAmbulanceEvidencePanel key={npi} sourceNpi={npi} autoLoad
      matchSourceUrl={brief?.billingLink?.npi === npi ? brief.billingLink.corroborationUrl : undefined}
      matchBasis={brief?.billingLink?.npi === npi ? brief.billingLink.matchBasis : undefined} />)}
    {loading && <p role="status">Checking billing identifiers…</p>}
    {unavailable && <p role="status">Some billing identifiers could not be checked.</p>}
    {!loading && !unavailable && !billingNpis.length &&
      <p className="pr-muted">No organization NPI linked for Medicare service and payment records.</p>}
  </section>;
}

export default function ProviderRecord({ reference, isGuest }: { reference: string; isGuest?: boolean }) {
  const ref = parseProviderProfileRef(reference);
  const [section, setSection] = useState(selectedSection);
  const guest = isGuest ?? !workspaceRole();
  const deviceFieldwork = usePublicFieldwork(guest);
  useEffect(() => {
    const change = () => {
      setSection(selectedSection());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  const query = useQuery({
    queryKey: ['public-provider-profile', reference],
    queryFn: () => ref ? loadPublicProviderProfile(ref).then(profile => profile ?? null) : null,
    retry: false,
  });
  const catalog = useQuery({queryKey:['profile-directory-state',ref?.state],enabled:!!ref,queryFn:()=>loadProviderCatalog(ref!.state),staleTime:Infinity});
  const row = exactDirectoryProvider(catalog.data,ref ?? undefined);
  const geography=useQuery({queryKey:['department-county-labels'],queryFn:loadSourceDirectoryManifest,enabled:!!row?.countyConflict || !!row?.otherPlaces?.length || (!!row?.county && !query.data?.county),staleTime:Infinity});
  const profile=useMemo(()=>{
    const p=query.data;
    if(!p || !row || p.withholdGeography) return p;
    return {...p,countyFips:p.countyFips || row.county || undefined,county:p.county || geography.data?.countyNames[row.county],
      ...(row.countyReviewNote ? {locationNote: [p.locationNote, row.countyReviewNote].filter(Boolean).join(' ')} : {}),
      // A directory headquarters point is separate from the street-only destination.
      ...(!p.coordinates && row.point && !reviewedStreetDestination(p) ? {coordinates:{latitude:row.point[0],longitude:row.point[1]},locationLabel:row.pointBasis,mappedAddress:row.pointAddress} : {})};
  },[query.data,row,geography.data]);
  const brief=useQuery({queryKey:['department-brief',ref?.state,ref?.source,ref?.id],enabled:!!ref,queryFn:()=>loadDepartmentBrief(ref!),staleTime:15*60000});
  const timelineEvidence=brief.data?.evidence;
  const directEvidence = profile ? (findProviderEvidence(profile.registryKey, profile.name) ?? (ref && findProviderEvidenceByConfirmedKeys([profileSourceKey(ref)]))) : undefined;
  // The assembled brief already resolves the authoritative canonical route and its aliases.
  // Combining an alias-keyed fallback with a differently keyed canonical record discards both.
  const evidence = timelineEvidence ?? directEvidence;
  const floridaLicenses = new Set<string>();
  if (profile?.stateCode === 'FL') {
    if (profile.identity?.sourceName === 'State EMS') floridaLicenses.add(profile.identity.identifier);
    const reviewed = providerEvidenceFloridaLicense(evidence);
    if (reviewed) floridaLicenses.add(reviewed);
    for (const key of departmentAliases('FL', profile.registryKey)) {
      if (key.startsWith('STATE-EMS:FL:license:')) floridaLicenses.add(key.slice('STATE-EMS:FL:license:'.length));
    }
  }

  const stationId = profile?.identity?.sourceName === 'NERIS' ? profile.identity.identifier : providerEvidenceNerisId(evidence) ?? departmentAliases(profile?.stateCode ?? '', profile?.registryKey).find(k=>k.startsWith('NERIS:'))?.slice(6);
  const membership = ref && directoryMembership(ref.state, profileSourceKey(ref));
  const artKind = row?.kind ?? (membership && directoryKind(membership)) ??
    (evidence?.combinedServices || isCombinedDepartment(profile?.registryKey) ? 'combined'
      : profile?.kind === 'Fire department' ? 'fire' : 'ems');
  const combined = artKind === 'combined';
  const art = { combined: combinedArt, fire: fireArt, ems: emsArt }[artKind];
  const identityCandidate = ref ? isNppesIdentityCandidate(ref) : false;
  const agencyLabel = identityCandidate ? 'NPPES organization listing'
    : combined ? 'Fire & EMS department' : membership === 'fireWithEmsEvidence' ? 'Fire · EMS reported'
    : artKind === 'fire' ? 'Fire department' : profile?.kind;
  const deviceProviderId = ref ? [ref.state, ref.source, ref.id].join('/') : '';
  const addProfileToDeviceWorklist = useCallback(() => {
    if (!guest || !profile || !ref) return;
    if (!deviceFieldwork.providerIds.has(deviceProviderId)) {
      deviceFieldwork.addProvider({
        id: deviceProviderId,
        name: profile.name,
        stateCode: profile.stateCode || ref.state,
        city: profile.city || '',
        county: profile.county || '',
        kind: artKind,
      });
    }
    const dashboard = new URL(import.meta.env.BASE_URL, window.location.origin);
    dashboard.searchParams.set('tab', 'tm_dashboard');
    window.location.assign(dashboard.toString());
  }, [artKind, deviceFieldwork.addProvider, deviceFieldwork.providerIds, deviceProviderId, guest, profile, ref]);
  const addDirectoryRecordToDeviceWorklist = useCallback(() => {
    if (!guest || !row || !ref) return;
    if (!deviceFieldwork.providerIds.has(deviceProviderId)) {
      deviceFieldwork.addProvider({
        id: deviceProviderId,
        name: row.name,
        stateCode: ref.state,
        city: row.city || '',
        county: row.county || '',
        kind: row.kind,
      });
    }
    const dashboard = new URL(import.meta.env.BASE_URL, window.location.origin);
    dashboard.searchParams.set('tab', 'tm_dashboard');
    window.location.assign(dashboard.toString());
  }, [deviceFieldwork.addProvider, deviceFieldwork.providerIds, deviceProviderId, guest, ref, row]);

  useEffect(() => {
    if (profile && ref) {
      const url = new URL(window.location.href);
      const target = [ref.state, ref.source, ref.id].join('/');
      if (url.searchParams.get('profile') !== target) {
        url.searchParams.set('profile', target);
        window.history.replaceState(window.history.state, '', url);
      }
    }
    if (profile) document.title = profile.name + ' | Nick’s EMS & Fire Territory Intelligence';
  }, [profile]);

  return <div className="provider-record" data-agency={artKind}>
    <header className="pr-masthead">
      <div className="pr-brand"><img src={brandLogo} alt="" width={48} height={48} /><div><strong>Nick’s EMS &amp; Fire</strong><span>Territory Intelligence</span></div></div>
      <a href={directoryHref(profile ?? undefined, profile?.county)}><ArrowLeft size={17} aria-hidden="true" /> Provider directory</a>
    </header>
    {profile ? <main className="pr-shell">
      <div className="pr-hero">
        <div className="pr-identity">
          <nav className="pr-breadcrumb" aria-label="Provider location">
            <MapPin size={17} aria-hidden="true" />
            <a href={directoryHref(profile)}>{profile.state}</a>
            {profile.county && <><span aria-hidden="true">/</span><a href={directoryHref(profile, profile.county)}>{profile.county}</a>{row?.countyBasis && <small>{row.countyBasis}</small>}</>}
          </nav>
          <h1>{profile.name}</h1>
          <p className="pr-profile-label">{agencyLabel} <span aria-hidden="true">·</span> {profile.identifier}</p>
          {guest && <div className="mt-3 flex flex-wrap items-center gap-3" data-testid="public-profile-device-worklist">
            <button
              type="button"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              onClick={addProfileToDeviceWorklist}
              data-testid="button-add-profile-to-device-worklist"
            >
              <ClipboardList size={16} aria-hidden="true" />
              {deviceFieldwork.providerIds.has(deviceProviderId) ? 'Open my fieldwork' : 'Add to device worklist'}
            </button>
            <span className="text-xs text-slate-600">Saved only on this device.</span>
            {deviceFieldwork.error && <span className="text-xs text-amber-800" role="status">{deviceFieldwork.error}</span>}
          </div>}
        </div>
        <figure className="pr-art">
          <img src={art} alt="" width={760} height={440} />
          <figcaption>Illustrative {artKind === 'combined' ? 'fire & EMS' : artKind === 'fire' ? 'fire department' : 'EMS'} artwork</figcaption>
        </figure>
      </div>
      <nav className="pr-tabs" aria-label="Profile sections">
        {sections.map(({ id, label, icon: Icon }) => <a key={id} href={'#' + id} aria-current={section === id ? 'page' : undefined}>
          <Icon size={17} aria-hidden="true" />{label}
        </a>)}
      </nav>
      <div className="pr-mobile-tabs">
        <label htmlFor="provider-section">Profile section</label>
        <select id="provider-section" value={section} onChange={event => { window.location.hash = event.target.value; }}>
          {sections.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      {section === 'overview' && ref && <PublicRetainedProviderFactsPanel ref={ref} />}
      {ref && <RetainedProfile record={ref} />}
      {section === 'overview' && profile.registryKey && <FloridaRelatedRecords state={profile.stateCode} keys={[profile.registryKey]} />}
      {section === 'overview' && row?.countyConflict && <section className="pr-panel" aria-label="County records disagree">
        <h2>County records disagree</h2>
        <p>USFA registry county · {geography.data?.countyNames[row.countyConflict.registry] ?? row.countyConflict.registry}</p>
        <p>Census street-address match · {geography.data?.countyNames[row.countyConflict.streetMatch] ?? row.countyConflict.streetMatch}</p>
        <p>This profile appears in both county directories while the headquarters county is unresolved.</p>
      </section>}
      {section === 'overview' && ref && <ProviderPerformance evidence={evidence} brief={brief.data} loading={brief.isPending} failed={brief.isError}/>}
      {section === 'overview' && ref && <ServiceBrief record={ref} name={profile.name} location={profile.address ?? profile.city} category={row?.kind} serviceLevel={profile.identity?.serviceLevel} reportedStations={profile.reportedStationCount} reportDate={profile.source.date} overview/>}
      {section === 'overview' && <ProviderChanges evidence={timelineEvidence ?? evidence}/>}
      <ProfileReplitSourceData identity={profile?.identity} section={section} record={ref??undefined} />
      {section === 'equipment' ? <div className="pr-detail-wrap">
        <ProviderEquipmentFunding evidence={evidence} equipmentContext={<>
          <ProviderStory evidence={evidence} topic="Equipment" />
          <ProviderPurchasing registryKey={evidence?.registryKey ?? profile.registryKey} />
          {ref && <WorkspaceDepartmentFacts record={ref} section={section} identity={profile.identity} />}
        </>}>
          {ref && <DepartmentAwardLedger record={ref} />}
          <RegionalAedSources state={profile.stateCode} county={profile.countyFips} nerisId={stationId} profile />
        </ProviderEquipmentFunding>
        {ref&&<FunctionalFieldEvidence key={reference+':equipment'} record={ref} mode="public" section="equipment"/>}
      </div> : <div className="pr-layout">
        <div className="pr-detail">
          {section === 'discovery' && <><ProfileGlance evidence={evidence}/><DiscoveryCoach providerRef={ref ?? undefined} identity={profile.identity} evidence={evidence} key={reference} agency={profile.name} /></>}
          {section === 'overview' && <><ProviderCapitalPlanning evidence={evidence}/>{ref?<ProviderOverviewPreparation record={ref}/>:evidence?.equipment?.length || evidence?.funding?.length ? <ProviderCallBrief evidence={evidence} /> : null}<Overview profile={profile} />
            {evidence?.offices?.map(office => <section className="pr-panel" key={office.address}>
              <h2 className="pr-icon-heading"><MapPin size={20} aria-hidden="true" /> {office.name}</h2>
              <p>{office.address}</p>
              <ProviderSourceLink source={office.source} />
            </section>)}
            {evidence?.serviceAreas?.map((area) => <section className="pr-panel" key={area.countyFips + area.city}>
              <h2 className="pr-icon-heading"><MapPin size={20} aria-hidden="true" /> Documented service area</h2>
              <p>{[area.city, geography.data?.countyNames[area.countyFips] ?? 'County FIPS ' + area.countyFips].join(' · ')}</p>
              <ProviderSourceLink source={area.source} />
            </section>)}</>}
          {ref && (section==='grants' || section==='sources') && <DepartmentAwardLedger record={ref} coverage={section==='sources'}/>}
          {section === 'grants' && <><ProviderStory evidence={evidence} topic="Funding" /><ProviderGrants state={profile.stateCode} name={evidence?.registryName ?? profile.name} evidence={evidence} /></>}
          {section === 'people' && <>{ref && <DepartmentContacts record={ref}/>}<ProviderPeople evidence={evidence} />{[...floridaLicenses].map(license=><FloridaProviderContacts key={license} license={license} />)}{ref && <StationContactHistory record={ref}/>}</>}
          {section === 'stations' && <><ProviderStations profile={profile} evidence={evidence} />{ref && <StationContactHistory record={ref}/>}
            {ref?.state === 'TX' && <TexasLinkedLocations parentKeys={
              [profileSourceKey(ref), ...departmentAliases(ref.state, profileSourceKey(ref))].filter((key) => key.startsWith('TX-DSHS:license:'))
            } />}
            {brief.data?.payments.map(({ npi }) => <NppesPracticeLocationsPanel key={npi} sourceNpi={npi} state={profile.stateCode} />)}</>}
          {section === 'claims' && <><Claims brief={brief.data} evidence={evidence} loading={brief.isPending}
            unavailable={brief.isError || Boolean(brief.data?.unavailable.includes('NPPES identity links'))} />{ref&&<ProviderRetainedOrganizationBilling key={reference} record={ref}/>}<ProviderClinicalRelationship evidence={evidence} loading={brief.isPending}/><PhysicianProviderNetwork evidence={evidence} record={ref}/><ProviderOfficialEligibility record={ref} kind="enrollment"/></>}
          {section === 'quality' && <><PediatricEvidence evidence={evidence} loading={brief.isPending} failed={brief.isError}/><Quality evidence={evidence} loading={brief.isPending} failed={brief.isError}/><ProviderClinicalRelationship evidence={evidence} loading={brief.isPending}/><PhysicianProviderNetwork evidence={evidence} record={ref}/>{profile.countyFips === '53033' && <KingCountyOutcome />}</>}
          {section === 'operations' && <Operations profile={profile} evidence={evidence} records={brief.data?.records} record={ref} />}
          {section === 'sources' && <>{ref && <><DepartmentSourceFields record={ref}/><NationalReconciliationPanel record={ref}/><ProviderFieldLineage record={ref}/></>}<ProviderOfficialEligibility record={ref} kind="credential"/><Sources profile={profile} evidence={evidence}/><InlineAgencyRecords state={profile.stateCode} registryKey={profile.registryKey} evidence={evidence}/><ProviderEvidenceStatus evidence={evidence}/></>}
          {ref && <WorkspaceDepartmentFacts record={ref} section={section} identity={profile.identity} />}
          {ref&&<FunctionalFieldEvidence key={reference+':'+section} record={ref} mode="public" section={section}/>}
        </div>
        <div className="pr-section-rail">
          {section !== 'sources' && <ProviderFootprint key={reference} profile={profile} linkedNerisId={stationId} />}
          {section === 'overview' && ref && <DepartmentContacts record={ref} summary/>}
          <SourceSummary profile={profile} />
        </div>
      </div>}
    </main> : ref && row ? <main className="pr-shell" aria-label="Partial provider intelligence">
      <header className="pr-panel">
        <h1>{row.name}</h1>
        <p>Canonical directory record · {ref.state} · {ref.id}</p>
        {guest && <div className="mt-3 flex flex-wrap items-center gap-3" data-testid="public-profile-device-worklist">
          <button
            type="button"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            onClick={addDirectoryRecordToDeviceWorklist}
            data-testid="button-add-profile-to-device-worklist"
          >
            <ClipboardList size={16} aria-hidden="true" />
            {deviceFieldwork.providerIds.has(deviceProviderId) ? 'Open my fieldwork' : 'Add to device worklist'}
          </button>
          <span className="text-xs text-slate-600">Saved only on this device.</span>
          {deviceFieldwork.error && <span className="text-xs text-amber-800" role="status">{deviceFieldwork.error}</span>}
        </div>}
        <p role="status">{query.isPending?'Loading the full registry record.':'The full registry record is unavailable.'} Independently available evidence remains accessible. No missing geographic or identity information is inferred.</p>
        {query.isError && <button type="button" onClick={()=>void query.refetch()}>Retry registry record</button>}
      </header>
      {section === 'overview' && <PublicRetainedProviderFactsPanel ref={ref} />}
      <RetainedProfile record={ref} />
      {section === 'overview' && <ProviderPerformance evidence={timelineEvidence} brief={brief.data} loading={brief.isPending} failed={brief.isError}/>}
      {section === 'quality' && <>
        <PediatricEvidence evidence={timelineEvidence} loading={brief.isPending} failed={brief.isError}/>
        <Quality evidence={timelineEvidence} loading={brief.isPending} failed={brief.isError}/>
      </>}
      {section === 'claims' && <>
        <Claims brief={brief.data} evidence={timelineEvidence} loading={brief.isPending}
          unavailable={brief.isError || Boolean(brief.data?.unavailable.includes('NPPES identity links'))}/>
        <ProviderRetainedOrganizationBilling key={reference} record={ref}/>
      </>}
      <ServiceBrief record={ref} name={row.name} category={row.kind} overview/>
      <ProviderOverviewPreparation record={ref}/>
      <label>Available intelligence section <select value={section} onChange={event=>{window.location.hash=event.target.value;}}>{sections.map(({id,label})=><option key={id} value={id}>{label}</option>)}</select></label>
      <FunctionalFieldEvidence key={reference+':partial:'+section} record={ref} mode="public" section={section}/>
      <DepartmentContacts record={ref}/>
      <DepartmentAwardLedger record={ref}/>
      <ProviderOfficialEligibility record={ref} kind="enrollment"/>
      <ProviderOfficialEligibility record={ref} kind="credential"/>
      <ProviderClinicalRelationship evidence={timelineEvidence} loading={brief.isPending}/><PhysicianProviderNetwork evidence={timelineEvidence} record={ref}/>
      <StationContactHistory record={ref}/>
      <NationalReconciliationPanel record={ref}/>
      <ProviderFieldLineage record={ref}/>
    </main> : <main className="pr-empty pr-panel">
      {ref && <RetainedProfile record={ref} />}
      <h1>Provider profile</h1>
      {query.isPending
        ? <p role="status">Loading provider record…</p>
        : query.isError
          ? <><p role="alert">The provider directory could not be loaded.</p><button type="button" onClick={() => void query.refetch()}>Retry</button></>
          : <p>No provider record matches this link.</p>}
      <a className="pr-source-link" href={directoryHref()}>Browse the provider directory</a>
    </main>}
  </div>;
}
