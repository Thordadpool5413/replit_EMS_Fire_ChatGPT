import minnesotaGrants from '../data/minnesotaAmbulanceGrants.json';
import { minnesotaGrantSource } from '../data/interstateProviderEvidence';
import { MedicaidAmbulanceTotals } from './MedicaidAmbulanceTotals';
import { ClinicalGeographyCoverage } from './ClinicalGeographyCoverage';
import { clinicalCoverageFlags } from '../services/physicianCmsEvidence';
import React, { useEffect, useState } from 'react';
import { FileSearch, HeartPulse, PackageCheck, Receipt } from 'lucide-react';
import { EMS_JURISDICTION_SOURCE_COVERAGE } from '../data/stateEmsSourceCoverage';
import type { ProviderEvidence } from '../data/providerProfileEvidence';
import { publicProviderEvidenceCoverage, type EvidenceCoverageCounts, type EvidenceCoverageSnapshot } from '../services/publicProviderEvidenceCoverage';

const coveragePath = (import.meta.env?.BASE_URL ?? '/') + 'data/public-provider-evidence-coverage.json';
const metrics = [
  ['owned', 'Dated owned inventory count', PackageCheck],
  ['acquisitions', 'Dated purchase, receipt or payment', Receipt],
  ['payerMix', 'Published payer breakdown', FileSearch],
  ['namedDenials', 'Denial figures naming a payer', HeartPulse],
] as const;
const fieldMetrics = [
  ['withEquipment', 'Equipment'],
  ['withFunding', 'Funding'],
  ['withOperations', 'Operations'],
  ['withQuality', 'Quality and outcomes'],
  ['withBilling', 'Billing'],
  ['withContacts', 'Contacts'],
  ['withStations', 'Station directories'],
  ['withServiceAreas', 'Explicit service areas'],
  ['withProcurement', 'Procurement'],
] as const;
const stateOptions = EMS_JURISDICTION_SOURCE_COVERAGE.filter(item => item.level !== 'territory');

async function loadPublicEvidenceCoverage(signal: AbortSignal): Promise<EvidenceCoverageSnapshot> {
  const response = await fetch(coveragePath, { signal });
  if (!response.ok) throw Error('Public evidence coverage unavailable.');
  const snapshot = await response.json();
  if (snapshot?.schemaVersion !== 2 || snapshot.source !== 'Bundled source audit' || !snapshot.national ||
    !snapshot.byState || !snapshot.byCounty || !snapshot.geography || !snapshot.directory || !snapshot.stations ||
    !Array.isArray(snapshot.feeds)) throw Error('Unexpected public evidence coverage format.');
  return snapshot;
}

function EvidenceCounts({ counts, within }: { counts?: EvidenceCoverageCounts; within: string }) {
  if (!counts) return <p role="status">Public evidence coverage is unavailable for this geography.</p>;
  return <>
    <p><strong>{counts.listings.toLocaleString()}</strong> audited provider listings in {within}</p>
    <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
      {metrics.map(([key, label, Icon]) => <div key={key} className="min-w-0">
        <dt><Icon size={16} aria-hidden="true" /> {label}</dt>
        <dd><strong>{counts[key].toLocaleString()}</strong> listings</dd>
      </div>)}
    </dl>
    <details className="text-sm">
      <summary>Evidence categories in matched profiles</summary>
      <dl className="grid grid-cols-2 gap-2 mt-2 sm:grid-cols-3">
        {fieldMetrics.map(([key, label]) => <div key={key}>
          <dt>{label}</dt>
          <dd><strong>{counts[key].toLocaleString()}</strong> matched listings</dd>
        </div>)}
      </dl>
      <p className="text-xs mt-2">These counts mean at least one bundled record is attached to a matching source listing. They do not measure completeness, current status, or the number of real-world operating organizations.</p>
    </details>
  </>;
}

function CoverageScopeDetails({ snapshot, state, county }: { snapshot: EvidenceCoverageSnapshot; state?: string; county?: string }) {
  const scopeLabel = county ? 'selected county area' : state ? 'selected state or district' : 'the United States and D.C.';
  const sourceCounts = county
    ? snapshot.directory.listingsBySourceByCounty[county]
    : state
      ? snapshot.directory.listingsBySourceByState[state]
      : snapshot.directory.listingsBySource;
  const matchCounts = county
    ? snapshot.directory.evidenceMatchStatusByCounty[county]
    : state
      ? snapshot.directory.evidenceMatchStatusByState[state]
      : snapshot.directory.evidenceMatchStatusCounts;
  return <details className="text-sm">
    <summary>How to interpret the nationwide counts and source gaps</summary>
    <div className="space-y-2 mt-2">
      <p>Coverage snapshot dated {snapshot.snapshotDate}. It covers {snapshot.geography.statesAndDistricts} states and D.C., {snapshot.geography.countyEquivalents.toLocaleString()} Census county-equivalents, and {snapshot.geography.countyEquivalentsWithListings.toLocaleString()} county-equivalents with at least one located listing. {snapshot.geography.listingRowsWithCountyAssignment.toLocaleString()} listing rows have a county assignment; {snapshot.geography.listingRowsWithoutCountyAssignment.toLocaleString()} remain outside county counts rather than being guessed into an area.</p>
      <p>Nationwide, {snapshot.directory.listingRows.toLocaleString()} directory rows span {snapshot.directory.distinctNativeRecordIds.toLocaleString()} distinct source-native IDs. These are source listings, not unique organizations. A complete active-operator denominator is not available: {snapshot.directory.operatingOrganizationLimit}</p>
      <p>Evidence matching in {scopeLabel}: {Object.entries(matchCounts ?? {}).map(([status, count]) => `${Number(count).toLocaleString()} ${status}`).join(' · ') || 'No source rows are assigned to this geography'}.</p>
      <p>Source listing rows in {scopeLabel}: {Object.entries(sourceCounts ?? {}).map(([source, count]) => `${Number(count).toLocaleString()} ${source}`).join(' · ') || 'No source rows are assigned to this geography'}.</p>
      <p>NERIS lists {snapshot.stations.departmentIdentities.toLocaleString()} department identities and {snapshot.stations.stationIdentities.toLocaleString()} station identities ({snapshot.stations.sourceCoordinates.toLocaleString()} with source coordinates). No station was independently verified as currently operating. {snapshot.stations.verificationNote}</p>
      <p>{snapshot.serviceAreas.documentedRelationships.toLocaleString()} explicit service-area relationships are recorded in attached profile evidence; this is not a complete service-area census. {snapshot.serviceAreas.note}</p>
      <p>Research inventory: {snapshot.sourceInventory.entries} source references, reviewed {snapshot.sourceInventory.researchDate}; it describes source candidates and limitations, not imported provider facts. The bundled profiles contain {snapshot.sourceInventory.profileEvidenceIdentityKeys.toLocaleString()} evidence identity keys and {snapshot.sourceInventory.attachedFactObservations.toLocaleString()} attached fact observations. {snapshot.sourceInventory.separationNote}</p>
      <p>Feed availability and provider attribution are separate:</p>
      <ul className="list-disc pl-5 space-y-1">
        {snapshot.feeds.map(feed => <li key={feed.name}>
          <strong>{feed.name}</strong> · {feed.status} · {feed.observedDate}. {feed.connection} {feed.attribution}
        </li>)}
      </ul>
      <p>Zero means no qualifying fact was found in the dated bundled evidence for that matched source listing. It does not mean the provider has none. Public sources that are aggregate, restricted, or not provider-attributable remain at their actual scope; authorized agency evidence may be needed for local records.</p>
    </div>
  </details>;
}

export function PublicProviderEvidenceCoverage({ state, county }: { state?: string; county?: string }) {
  const [opened, setOpened] = useState(false);
  const [selectedState, setSelectedState] = useState('');
  const national = !state;
  const [snapshot, setSnapshot] = useState<EvidenceCoverageSnapshot>();
  const [failed, setFailed] = useState(false);
  const requested = national || opened;
  useEffect(() => {
    if (!requested) return;
    const controller = new AbortController();
    loadPublicEvidenceCoverage(controller.signal).then(
      result => { if (!controller.signal.aborted) setSnapshot(result); },
      () => { if (!controller.signal.aborted) setFailed(true); },
    );
    return () => controller.abort();
  }, [requested]);
  const jurisdiction = stateOptions.find(item => item.code === (state ?? selectedState));
  const scopeCounts = county ? snapshot?.byCounty[county] : state ? snapshot?.byState[state] : snapshot?.national;
  const scope = county ? 'this county area' : state ? 'this state' : 'the United States and D.C.';
  const panel = <>
    {requested && <MedicaidAmbulanceTotals area={county || state || selectedState || "US"} />}
    {requested&&<ClinicalGeographyCoverage state={state??(selectedState||'all')} county={county}/>}
    <details className="text-sm"><summary>Historical source listing audit (not current canonical profiles)</summary>
      {!snapshot && !failed ? <p role="status">Loading historical source listing audit…</p> : <EvidenceCounts counts={scopeCounts} within={scope} />}
      {snapshot&&<CoverageScopeDetails snapshot={snapshot} state={state} county={county}/>}
    </details>
    {national && snapshot && <>
      <p className="text-sm">{Object.keys(snapshot.byState).length} states and districts · {Object.keys(snapshot.byCounty).length.toLocaleString()} county areas · snapshot {snapshot.snapshotDate}</p>
      <label className="block text-sm my-2">State or district
        <select className="block border rounded px-2 py-1" value={selectedState} onChange={event => setSelectedState(event.target.value)}>
          <option value="">Select a state or D.C.</option>
          {stateOptions.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
        </select>
      </label>
    </>}
    {county === '53033' && <KingCountyOutcome />}
    {(state || selectedState) === 'MN' && !county && <details><summary>Minnesota ambulance grant awards ({minnesotaGrants.length})</summary>
      <p className="text-sm">FY2026 award and intended use by operating location. The February report recorded $0 spent across these awards. <a className="underline" href={minnesotaGrantSource.url}>State progress report</a></p>
      <ul>{minnesotaGrants.map(grant => <li key={grant.recipient}><strong>{grant.recipient}</strong> · {grant.amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' })} · {grant.purpose}</li>)}</ul>
    </details>}
    {jurisdiction && !county && <p className="text-sm">
      <a className="underline" href={jurisdiction.directoryUrl} target="_blank" rel="noreferrer">{jurisdiction.name} EMS source directory</a>
    </p>}
    {jurisdiction && <p className="text-sm">{jurisdiction.appConnection} {jurisdiction.limitations}</p>}
    {jurisdiction?.supplementalSources?.map(source => <p className="text-sm" key={source.url}>
      <a className="underline" href={source.url} target="_blank" rel="noreferrer">{source.name}</a>
      {" · "}{source.scope} {source.freshness} {source.appConnection} {source.limitations}
    </p>)}
    <p className="text-xs">Counts reflect public evidence bundled in the app. One organization may have multiple registry listings. Missing evidence is not zero activity or proof that a fact does not exist. Private agency records are separate from public-source coverage.</p>
  </>;
  return national ? <section className="workspace-export-panel" aria-labelledby="public-evidence-coverage-title">
    <div className="min-w-0 w-full">
      <h2 id="public-evidence-coverage-title">Nationwide public provider evidence</h2>
      {panel}
    </div>
  </section> : <details className="cv-note" onToggle={event => {
    if (event.target === event.currentTarget && event.currentTarget.open) setOpened(true);
  }}>
    <summary>Public provider evidence coverage</summary>
    {opened && panel}
  </details>;
}

export function ProviderEvidenceStatus({ evidence }: { evidence?: ProviderEvidence }) {
  const { owned, acquisitions, datedApprovals, payerMix, denials, namedPayers } = publicProviderEvidenceCoverage(evidence);
  const clinical=clinicalCoverageFlags(evidence);
  const statuses = [
    owned.length ? 'Dated ownership and quantity documented' : 'No dated owned inventory count in audited sources',
    acquisitions.length ? 'Dated purchase, receipt or payment evidence documented' : datedApprovals.length
      ? 'Dated approval or service authorization on file' : 'No dated purchase, receipt or payment in audited sources',
    payerMix ? 'Published payer breakdown on file' : 'No payer breakdown in audited sources',
    namedPayers.length ? 'Published denial figures name ' + namedPayers.join(', ')
      : denials ? 'Published denial figures without payer detail' : 'No denial data in audited sources',
  ];
  return <section className="pr-panel">
    <h2 className="pr-icon-heading"><FileSearch size={20} aria-hidden="true" /> Public evidence for this provider</h2>
    <ul className="pr-source-grid">
      {metrics.map(([key, label, Icon], index) => <li className="pr-source-tile" key={key}>
        <strong className="pr-icon-heading"><Icon size={16} aria-hidden="true" /> {label}</strong>
        <p>{statuses[index]}</p>
      </li>)}
    </ul>
    <p className="text-sm">Medical direction: {clinical.medicalDirection?(clinical.directorNpi?'Source relationship with resolved physician NPI':'Source relationship; NPI unresolved'):'No matched source relationship'}. {clinical.physicianAnnual?'Physician Medicare evidence on file. ':''}{clinical.physicianQuality?'Physician or group MIPS evidence on file. ':''}{clinical.agencyOutcomes?'Agency clinical outcome evidence on file.':'No structured agency outcome in the retained evidence.'}</p>
    <details className="text-sm mt-3">
      <summary>Other profile evidence categories</summary>
      <ul className="grid grid-cols-1 gap-1 mt-2 sm:grid-cols-2">
        {[
          ['Funding', evidence?.funding?.length],
          ['Operations', evidence?.operations?.length],
          ['Quality and outcomes', evidence?.quality?.length],
          ['Billing', (evidence?.billing?.length ?? 0) + (evidence?.billingDenials?.length ?? 0)],
          ['Contacts', evidence?.contacts?.length],
          ['Station directory', (evidence?.stationDirectory?.stations.length ?? 0) + (evidence?.stationDirectories?.reduce((n, row) => n + row.stations.length, 0) ?? 0)],
          ['Explicit service areas', evidence?.serviceAreas?.length],
          ['Procurement events', evidence?.procurement?.length],
        ].map(([label, count]) => <li key={label as string}>
          <strong>{label}</strong>: {typeof count === 'number' && count > 0 ? `${count} source record${count === 1 ? '' : 's'} attached` : 'No matching record in the audited bundle'}
        </li>)}
      </ul>
    </details>
    <p className="text-xs mt-2">No matching public record does not mean the fact is absent. National clinical feeds may be aggregate or de-identified; complete owned inventories and service areas are not available nationwide. Authorized agency input may be required. Each attached fact keeps its own source and source date; reporting period, units and lifecycle details are shown when the source supports them, and are not inferred when missing.</p>
  </section>;
}

export function KingCountyOutcome() {
  return <section className="pr-panel">
      <h3 className="pr-icon-heading"><HeartPulse size={18} aria-hidden="true" /> King County systemwide cardiac arrest outcomes</h3>
      <p><strong>44% survived to hospital discharge</strong> · 99 of 226 eligible cases in 2024.</p>
      <p className="text-sm">Systemwide Utstein cohort: bystander-witnessed, non-traumatic arrests with an initial shockable rhythm. Across 2020–2024, 473 of 1,028 survived (46%).</p>
      <a className="underline" href="https://cdn.kingcounty.gov/-/media/king-county/depts/dph/documents/health-safety/health-programs-services/emergency-medical-services/reports/2025-annual-report.pdf">King County EMS annual report, page 30</a>
    </section>;
}
