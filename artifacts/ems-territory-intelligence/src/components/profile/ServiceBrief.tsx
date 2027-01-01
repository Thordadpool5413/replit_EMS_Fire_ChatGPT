import { formatUsdCents } from '../../services/retainedOrganizationBilling';
import {firstFollowUp,followUpLabels,serviceReview} from '../../services/serviceReviewEvidence';
import { skipToken, useQuery } from '@tanstack/react-query';
import React, { type ReactNode } from 'react';
import {
  Activity,
  Ambulance,
  ArrowRight,
  ArrowUpRight,
  BadgeDollarSign,
  Building2,
  CalendarClock,
  ClipboardList,
  Flame,
  HeartPulse,
  IdCard,
  Landmark,
  MapPin,
  Radio,
  Users,
  Warehouse,
} from 'lucide-react';
import { providerProfileHref, type ProviderProfileRef } from '../../navigation/providerProfileUrl';
import {
  departmentProfile,
  isNppesIdentityCandidate,
  isCombinedDepartment,
  profileSourceKey,
} from '../../services/departmentIdentity';
import {
  type BriefFact,
  type FactKind,
  factSection,
  loadDepartmentBrief,
} from '../../services/departmentBrief';
import { directoryMembership, directoryKind } from '../../services/directoryOrganization';
import type { DirectoryProvider } from '../../services/providerCatalog';
import type { FloridaEmsLicense } from '../../services/floridaEmsRoster';
import { safeSourceUrl } from '../../services/factReviewStore';
import { classifyProviderServices } from '../../services/providerServiceClassification';
import { ProviderServiceClassificationView, PublishedClassification } from './ProviderServiceClassificationView';
import { clinicalCoverageFlags } from '../../services/physicianCmsEvidence';

type Props = {
  workspaceFacts?: BriefFact[];
  record: ProviderProfileRef;
  name: string;
  location?: string;
  license?: FloridaEmsLicense;
  overview?: boolean;
  linkToPublicProfile?: boolean;
  serviceLevel?: string | null;
  reportedStations?: number | null;
  reportDate?: string | null;
  category?: DirectoryProvider['kind'];
  directoryRow?: DirectoryProvider;
  sourceControl?: ReactNode;
};
const symbols = {
  equipment: HeartPulse,
  funding: Landmark,
  quality: HeartPulse,
  operations: Activity,
  stations: Warehouse,
  staff: Users,
  service: Radio,
  people: Users,
  claims: BadgeDollarSign,
  license: CalendarClock,
  identity: IdCard,
  procurement: CalendarClock,
};
const priority: FactKind[] = [
  'equipment',
  'procurement',
  'funding',
  'quality',
  'operations',
  'claims',
  'staff',
  'stations',
  'service',
  'people',
  'license',
  'identity',
];

const topicNames: Record<FactKind, string> = {
  equipment: 'Equipment', procurement: 'Documented procurement', funding: 'Funding & purchasing', quality: 'Clinical outcomes', operations: 'Operations',
  stations: 'Stations', staff: 'Staffing', service: 'Service capabilities', people: 'Contacts',
  claims: 'Billing and claims', license: 'Licensing', identity: 'Registry identifiers',
};

function selectFacts(facts: BriefFact[]) {
  return priority.flatMap((kind) => facts.find((f) => f.kind === kind) ?? []);
}
export function useDepartmentBrief(record?: ProviderProfileRef) {
  const ref = record && departmentProfile(record);
  return useQuery({
    queryKey: ['department-brief', ref?.state, ref?.source, ref?.id],
    queryFn: ref ? () => loadDepartmentBrief(ref) : skipToken,
    staleTime: 15 * 60000,
  });
}

function StaffMix({ data }: { data: Awaited<ReturnType<typeof loadDepartmentBrief>> }) {
  if (!data.staffing.some((row) => row.value > 0)) return null;
  const total = data.staffing.reduce((sum, row) => sum + row.value, 0);
  return (
    <figure className="db-chart">
      <figcaption>
        <Users size={16} />
        Firefighter staffing
      </figcaption>
      <div className="db-staff-bar" aria-hidden="true">
        {data.staffing.map((row) => (
          <i
            key={row.label}
            className={'staff-' + row.label.split(' ')[0].toLowerCase()}
            style={{ flexBasis: (100 * row.value) / total + '%' }}
          />
        ))}
      </div>
      <dl>
        {data.staffing.map((row) => (
          <div key={row.label}>
            <dt>
              <i className={'staff-' + row.label.split(' ')[0].toLowerCase()} />
              {row.label.replace(' firefighters', '')}
            </dt>
            <dd>{row.value.toLocaleString()}</dd>
          </div>
        ))}
      </dl>
      <small>USFA registry · {data.ops?.retrievedAt}</small>
    </figure>
  );
}
function PaymentChart({ npi, years }: { npi: string; years: Record<string, [number, number]> }) {
  const rows = Object.entries(years).sort(([a], [b]) => a.localeCompare(b));
  if (!rows.length) return null;
  const peak = Math.max(1, ...rows.map(([, v]) => v[0]));
  return (
    <figure className="db-chart">
      <figcaption>
        <BadgeDollarSign size={16} />
        Medicaid &amp; CHIP claim lines
      </figcaption>
      <ol className="db-annual">
        {rows.map(([year, [lines, paidCents]]) => (
          <li key={year}>
            <span>{lines.toLocaleString()}</span>
            <div>
              <i style={{ height: (lines / peak) * 100 + '%' }} />
            </div>
            <small>{year}</small>
            <small>{formatUsdCents(paidCents)} paid</small>
          </li>
        ))}
      </ol>
      <small>HHS published ambulance billing · NPI {npi}</small>
    </figure>
  );
}
function FactTile({ fact, href }: { fact: BriefFact; href: string }) {
  const Icon = symbols[fact.kind];
  return (
    <a className="db-fact" href={href}>
      <span>
        <Icon size={15} />
        {fact.label}
      </span>
      <strong>{fact.value}</strong>
      <small>{fact.source}</small>
    </a>
  );
}

export function ServiceBrief({
  record,
  name,
  location,
  category,
  directoryRow,
  sourceControl,
  overview,
  workspaceFacts = [],
  linkToPublicProfile = false,
}: Props) {
  const ref = departmentProfile(record),
    key = profileSourceKey(ref),
    href = providerProfileHref(ref);
  const identityCandidate = isNppesIdentityCandidate(ref);
  const query = useDepartmentBrief(ref),
    data = query.data;
  // A saved account's verified department relationship does not depend on
  // successfully loading every primary registry detail. Keep independent facts
  // and retry status visible even when the public record is unavailable.
  const publicLinkAvailable = Boolean(data?.records.length);
  const membership = directoryMembership(ref.state, key);
  const kind =
    category ?? directoryRow?.kind ?? (membership && directoryKind(membership)) ??
    (isCombinedDepartment(key) || data?.evidence?.combinedServices
      ? 'combined'
      : key.startsWith('FDID:') || key.startsWith('NERIS:')
        ? 'fire'
        : 'ems');
  const Mark = kind === 'ems' ? Ambulance : kind === 'fire' ? Flame : Building2;
  const label = identityCandidate ? 'NPPES organization listing'
    : kind === 'ems' ? 'EMS provider' : kind === 'combined' ? 'Fire & EMS'
    : membership === 'fireWithEmsEvidence' ? 'Fire · EMS reported' : 'Fire department';
  const clinical=clinicalCoverageFlags(data?.evidence);
  const service=directoryRow?.serviceClassification??(data?classifyProviderServices(data.records,data.evidence):undefined);
  const serviceLead=service&&directoryRow?.serviceTrace&&firstFollowUp(serviceReview(service,directoryRow.serviceTrace));
  const facts = selectFacts([...(data?.facts ?? []), ...workspaceFacts]),
    lead = facts[0],
    Lead = lead ? symbols[lead.kind] : ClipboardList;
  const other = facts
    .slice(1)
    .filter((f) => f.kind !== 'identity')
    .slice(0, overview ? 5 : 2);
  const target = (fact: BriefFact) => overview && !linkToPublicProfile
    ? '#' + factSection[fact.kind]
    : linkToPublicProfile && !publicLinkAvailable ? href + '#sources' : href + '#' + factSection[fact.kind];
  const status = query.isPending ? (
    <p role="status" className="db-loading">
      Loading department records…
    </p>
  ) : query.isError || !!data?.unavailable.length ? (
    <p className="db-loading" role="status">
      Some sources are unavailable. <button onClick={() => void query.refetch()}>Retry</button>
    </p>
  ) : null;
  const story = lead && (
    <a className="db-lead" href={target(lead)}>
      <span className="db-lead-glyph">
        <Lead size={overview ? 26 : 21} />
      </span>
      <div>
        <span>{lead.label}</span>
        <strong>{lead.value}</strong>
        {lead.note && <p>{lead.note}</p>}
        <small>{lead.source}</small>
      </div>
      <ArrowUpRight size={16} className="db-signal-arrow" />
    </a>
  );
  return (
    <div className={'department-brief ' + (overview ? 'db-overview' : 'db-card')} data-kind={kind}>
      {overview ? (
        <header className="db-section-head">
          <Activity size={22} />
          <h2>Department at a glance</h2>
        </header>
      ) : (
        <a className="db-identity" href={href} aria-label={'Open provider profile for ' + name}>
          <span className="db-art-band" title={'Illustrative ' + label + ' artwork'}>
            <span className="db-emblem">
              <Mark size={19} aria-hidden="true" />
            </span>
            <span className="db-kind">{label}</span>
          </span>
          <div className="db-nameplate">
            <h3>{name}</h3>
            {location && (
              <small>
                <MapPin size={13} />
                {location}
              </small>
            )}
          </div>
        </a>
      )}
      {status}
      {serviceLead&&<a href={href+'#sources'} className="db-card-sources break-words" data-testid="service-lead-link">
       Verify · {followUpLabels[serviceLead]}
      </a>}
      {directoryRow?.serviceClassification
       ? <PublishedClassification record={directoryRow.ref} service={directoryRow.serviceClassification} compact/>
       : <ProviderServiceClassificationView record={ref} service={service??classifyProviderServices([])} compact/>}
      {data && (clinical.medicalDirection || data.evidence?.quality?.length || data.facts.some(f=>f.kind==='claims') || data.medicare.some(Boolean) || clinical.physicianAnnual || clinical.physicianProcedures) ? (
        <div className="db-card-source-actions" aria-label="Clinical and billing evidence links">
          {!!data.evidence?.quality?.length && <a href={href+'#quality'} className="db-card-sources">
            <HeartPulse size={14} aria-hidden="true"/> {clinical.agencyOutcomes?'Published agency outcomes':clinical.agencyClinicalProcess?'Published care measures':'Published quality measures'}
          </a>}
          {clinical.medicalDirection && <a href={href+'#quality'} className="db-card-sources">
            <HeartPulse size={14} aria-hidden="true"/> {clinical.directorNpi?'Medical director NPI linked':'Medical direction evidence'}
            {clinical.physicianQuality&&' · MIPS'}
          </a>}
          {(data.facts.some(f=>f.kind==='claims') || data.medicare.some(Boolean)) && <a href={href+'#claims'} className="db-card-sources">
            <BadgeDollarSign size={14} aria-hidden="true"/> Agency billing evidence
          </a>}
          {(clinical.physicianAnnual||clinical.physicianProcedures) && <a href={href+'#claims'} className="db-card-sources">
            <BadgeDollarSign size={14} aria-hidden="true"/> Physician Medicare evidence
          </a>}
        </div>
      ) : null}
      {lead && (
        <div className="db-band">
          {story}
          {other.length > 0 && (
            <div className="db-facts">
              {other.map((f) => (
                <FactTile key={f.kind} fact={f} href={target(f)} />
              ))}
            </div>
          )}
        </div>
      )}
      {overview && data && (
        <div className="db-visuals">
          <StaffMix data={data} />
          {data.payments.map((p) => p.years && <PaymentChart key={p.npi} npi={p.npi} years={p.years} />)}
        </div>
      )}
      {!overview && lead && (
        <div className="db-card-source-actions">
        <details className="db-card-sources">
          <summary>Sources &amp; context</summary>
          {[lead, ...other].map((fact) => (
            <div key={fact.kind}>
              <strong>{fact.label}</strong>
              {fact.note && <p>{fact.note}</p>}
              <small>{fact.source}</small>
            </div>
          ))}
        </details>
        {sourceControl}
        </div>
      )}
      {!overview && !lead && sourceControl && <div className="db-card-source-actions">{sourceControl}</div>}
      {overview && (data?.facts.length || workspaceFacts.length) ? (
        <section className="db-topic-panel">
          <h2 className="pr-icon-heading"><ClipboardList size={20} aria-hidden="true" /> Department records by topic</h2>
          <div className="db-topic-grid">
          {priority.map((kind) => {
            const rows = [...(data?.facts ?? []), ...workspaceFacts].filter((f) => f.kind === kind);
            if (!rows.length) return null;
            const Icon = symbols[kind];
            return <article className="db-topic-card" data-topic={kind} key={kind}>
              <h3 className="db-topic-title"><span><Icon size={19} aria-hidden="true" /></span>{topicNames[kind]}</h3>
              <dl>{rows.map((f, i) => <div key={i}>
                <dt>{f.label}</dt><dd><strong>{f.value}</strong>{f.note && <p>{f.note}</p>}<small>{f.source}</small></dd>
              </div>)}</dl>
            </article>;
          })}
          </div>
        </section>
      ) : null}
      {!overview && (
        <a className="db-open" href={href}>
          <span>{directoryRow?.address || 'View department profile'}</span>
          <span className="db-open-icon" aria-label="Open department">
            <ArrowRight size={16} />
          </span>
        </a>
      )}
    </div>
  );
}

export function DepartmentSourceFields({ record }: { record: ProviderProfileRef }) {
  const { data } = useDepartmentBrief(record);
  if (!data?.records.length) return null;
  return (
    <section className="pr-panel db-source-fields">
      <h2 className="pr-icon-heading">
        <IdCard size={20} />
        Registry &amp; license details
      </h2>
      {data.records.map((p) => (
        <article key={p.source.name + p.identifier}>
          <h3>{p.name}</h3>
          <small>
            {p.source.name} · {p.identifier} · {p.source.date}
          </small>
          {safeSourceUrl(p.source.url) && (
            <a className="pr-source-link" href={safeSourceUrl(p.source.url)} target="_blank" rel="noreferrer">
              Open source record
            </a>
          )}
          <dl>
            {[
              ...(p.registryFields ?? []),
              { label: 'Address on record', value: p.address },
              { label: 'Service level', value: p.identity?.serviceLevel },
              { label: 'License issued', value: p.identity?.licenseIssuedAt },
              { label: 'License expires', value: p.identity?.licenseExpiresAt },
            ]
              .filter((f) => f.value)
              .map((f) => (
                <div key={f.label}>
                  <dt>{f.label}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
          </dl>
        </article>
      ))}
    </section>
  );
}
