import {FederalGrantArchiveFields} from '../RetainedFederalGrantArchive';
import {FederalGrantDetailFields} from '../RetainedFederalGrantDetail';
import {RetainedFederalAwardFields} from '../RetainedFederalAwardDetail';
import {FederalAwardEvidenceLookup} from '../FederalAwardEvidence';
import {ProviderCapitalPlanning} from './ProviderCapitalPlanning';
import {ProviderAssetLifecycle} from './ProviderAssetLifecycle';
import {equipmentQuantityLabel,assetScopeLabels,equipmentAssetScope} from '../../services/equipmentAssetLifecycle';
import {RecoveredEquipmentReferences} from '../RecoveredEquipmentReferences';
import {providerEquipmentTextReferences} from '../../services/equipmentSourceRecovery';
import {ProviderTransactionRelationships} from './ProviderTransactionRelationships';
import React, { useRef, type ReactNode } from 'react';
import { Activity, ArrowDown, ArrowUpRight, BadgeCheck, BriefcaseMedical, CalendarClock, CircleDollarSign, ClipboardList, Clock3, HeartPulse, Monitor, Package, Receipt, ShieldCheck, Wind } from 'lucide-react';
import type { EquipmentCategory, EquipmentStatus, ProviderEquipmentEvidence, ProviderEvidence, ProviderEvidenceSource, ProviderFundingEvidence } from '../../data/providerProfileEvidence';
import { providerCurrency } from '../../services/providerCardIntelligence';
import { procurementMetadata } from '../../services/procurementDisplay';
import { fundingEvidenceMetadata } from '../../services/fundingEvidenceDisplay';
import './ProviderRecord.css';
import { ProviderSourceLink } from './ProviderSourceLink';
export { ProviderSourceLink } from './ProviderSourceLink';

const equipmentCategories = [
  { key: 'aed', label: 'AEDs', icon: HeartPulse },
  { key: 'monitor', label: 'Monitors & defibrillators', icon: Monitor },
  { key: 'cpr', label: 'Mechanical CPR', icon: Activity },
  { key: 'ventilator', label: 'Transport ventilators', icon: Wind },
  { key: 'supplies', label: 'Accessories & supplies', icon: Package },
] satisfies { key: EquipmentCategory; label: string; icon: typeof HeartPulse }[];

const statusStyle = {
  'In service reported': { tone: 'service', icon: BadgeCheck },
  'Documented historically': { tone: 'muted', icon: Clock3 },
  'Purchase documented': { tone: 'service', icon: Receipt },
  'Purchase approved': { tone: 'planned', icon: ClipboardList },
  'Proposed purchase': { tone: 'planned', icon: ClipboardList },
  'Service agreement': { tone: 'contract', icon: ShieldCheck },
  Requested: { tone: 'planned', icon: CalendarClock },
  Approved: { tone: 'service', icon: BadgeCheck },
  Awarded: { tone: 'service', icon: CircleDollarSign },
  'De-obligation': { tone: 'muted', icon: ArrowDown },
  'Reported expenditure': { tone: 'contract', icon: Receipt },
} satisfies Record<EquipmentStatus | ProviderFundingEvidence['status'], { tone: string; icon: typeof HeartPulse }>;

function EvidenceStatus({ status }: { status: keyof typeof statusStyle }) {
  const { tone, icon: Icon } = statusStyle[status];
  return <span className="pr-evidence-status" data-tone={tone}><Icon size={14} aria-hidden="true" />{status}</span>;
}

function EquipmentEvidence({ entry }: { entry: ProviderEquipmentEvidence }) {
  const device = [entry.manufacturer ?? entry.brand, entry.model].filter(Boolean).join(' ');
  return <article className="pr-equipment-evidence" data-tone={statusStyle[entry.status].tone}>
    <EvidenceStatus status={entry.status} />
    {device && <p className="pr-record-value">{device}</p>}
    {entry.quantity !== undefined && <p className="pr-equipment-count">{equipmentQuantityLabel(entry)}</p>}
    {entry.assetContext&&<p className="pr-muted">{assetScopeLabels[equipmentAssetScope(entry)]}</p>}
    {entry.deployment && <p className="pr-equipment-deployment">{entry.deployment}</p>}
    {entry.assetContext?.capitalProject?.intendedApparatus&&<p className="pr-muted">Intended apparatus: {entry.assetContext.capitalProject.intendedApparatus} (not confirmed allocation or installation).</p>}
    <p>{entry.details}</p>
    <EvidenceFields values={[
      ['Brand', entry.brand], ['Manufacturer', entry.manufacturer ?? (entry.category === 'aed' ? 'Not published' : undefined)],
      ['Supplier', entry.supplier], ['Approval date', entry.approvedOn], ['Documented purchase date', entry.lastPurchasedOn ?? 'Not published'],
      ['Paid on', entry.paidOn], ['Owner', entry.owner], ['Maintained by', entry.maintainedBy], ['Acquired', entry.acquiredOn],
      ['Warranty ends', entry.warrantyEnds], ['Service ends', entry.serviceEnds],
      ['Pads expire', entry.padsExpireOn], ['Batteries expire', entry.batteriesExpireOn],
    ]} />
    <ProviderSourceLink source={entry.source} />
  </article>;
}

export function ProviderFundingEntry({ entry, showFederalLookup=true }: { entry: ProviderFundingEvidence; showFederalLookup?:boolean }) {
  const currency = entry.evidenceId
    ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 })
    : providerCurrency;
  const sourceAwardFields = fundingEvidenceMetadata(entry, currency);
  return <li className="pr-timeline-event" data-tone={statusStyle[entry.status].tone}>
    <span className="pr-timeline-marker" aria-hidden="true" />
    <div className="pr-timeline-date">{entry.source.date}</div>
    <EvidenceStatus status={entry.status} />
    <h3>{entry.title}</h3>
    {entry.amount !== undefined && <p className="pr-funding-amount">{currency.format(entry.amount)}</p>}
    {entry.evidenceId && <p className="pr-muted">
      {entry.status === 'De-obligation'
        ? 'Reported federal-share de-obligation · not expenditure'
        : entry.status==='Requested'?'Reported request · not approved funding or expenditure':entry.status==='Approved'?'Reported approved funding · not proof of payment':entry.status==='Reported expenditure'?'Reported expenditure · not an additional award or remaining balance':'Reported award · not expenditure'}
    </p>}
    <p>{entry.basis}</p>
    <EvidenceFields values={[
      ['Fiscal year', entry.fiscalYear], ['Local match', entry.evidenceId || entry.localMatch === undefined ? undefined : currency.format(entry.localMatch)],
      ...(entry.evidenceId ? sourceAwardFields : []),
      ['Spend by', entry.spendBy], ['Transaction reference', entry.transactionId], ['Purchasing vehicle', entry.purchasingVehicle],
    ]} />
    {entry.previousReports?.map((report, index) => <div key={index}>
      <p>{report.note}</p>
      <EvidenceFields values={[['Earlier reported amount',currency.format(report.amount)],['Earlier reported local match',report.localMatch===undefined?undefined:currency.format(report.localMatch)],['Earlier reported project total',report.projectTotal===undefined?undefined:currency.format(report.projectTotal)]]}/>
      <ProviderSourceLink source={report.source} />
    </div>)}
    {entry.identityReview && <details>
      <summary>Recipient identity review · {entry.identityReview.reviewedOn}</summary>
      <p>{entry.identityReview.method}</p>
      <p>Document identity: {entry.documentId}</p>
      <ul>{entry.identityReview.evidenceUrls.map(url => <li key={url}><a className="pr-source-link" href={url} target="_blank" rel="noreferrer">Identity review source</a></li>)}</ul>
    </details>}
    <ProviderSourceLink source={entry.source} />
    {entry.federalAwardDetail&&<RetainedFederalAwardFields record={entry.federalAwardDetail}/>} {entry.federalGrantDetail&&<FederalGrantDetailFields record={entry.federalGrantDetail}/>} {entry.federalGrantArchive&&<FederalGrantArchiveFields record={entry.federalGrantArchive}/>} 
    {showFederalLookup&&entry.evidenceType==='fema-afg'&&entry.awardCode&&<FederalAwardEvidenceLookup awardNumber={entry.awardCode} sourceRecipient={entry.recipient}/>}
  </li>;
}

export function ProviderEquipmentFunding({ evidence, children, equipmentContext, showProfileSources = true }: { evidence?: ProviderEvidence; children?: ReactNode; equipmentContext?: ReactNode; showProfileSources?: boolean }) {
  const funding = useRef<HTMLElement>(null);
  const fundedRecords = [...(evidence?.funding ?? [])].sort((a, b) =>
    b.source.date.replace(/^FY/, '').localeCompare(a.source.date.replace(/^FY/, '')));
  const categories = equipmentCategories.map(category => ({
    ...category, records: evidence?.equipment?.filter(entry => entry.category === category.key) ?? [],
  }));
  const textReferences=providerEquipmentTextReferences(evidence);
  const populated = categories.filter(category => category.records.length);
  const missing = categories.filter(category => !category.records.length);
  return <div className="pr-equipment">
    <section className="pr-equipment-column" aria-label="Equipment">
      <div className="pr-equipment-heading">
        <h2>Equipment</h2>
        {fundedRecords.length > 0 && <button type="button" className="pr-source-link" onClick={() => {
          funding.current?.scrollIntoView({ block: 'start' });
          funding.current?.focus({ preventScroll: true });
        }}>Jump to funding <ArrowDown size={14} aria-hidden="true" /></button>}
      </div>
      {populated.length > 0 && <div className="pr-device-list">
        {populated.map(({ key, label, icon: Icon, records }) => <section key={key} className="pr-device-card pr-panel">
          <h3><span className="pr-category-icon"><Icon size={27} aria-hidden="true" /></span>{label}</h3>
          <div className="pr-equipment-records">
            {records.map(entry => <EquipmentEvidence key={[entry.status, entry.source.url, entry.details].join(':')} entry={entry} />)}
          </div>
        </section>)}
      </div>}
      {missing.length > 0 && <section className="pr-panel pr-missing-equipment">
        <h3><BriefcaseMedical size={16} aria-hidden="true" /> Equipment categories without a published record</h3>
        <ul>{missing.map(({ key, label, icon: Icon }) => <li key={key}><Icon size={16} aria-hidden="true" />{label}</li>)}</ul>
      </section>}
      {textReferences.length>0&&<details className="pr-panel" data-testid="provider-equipment-text-references"><summary><strong>Equipment references in funding and procurement ({textReferences.length})</strong></summary>
        <p className="pr-muted">Dated provider-linked document text. Multiple fields, awards and revisions may describe the same equipment. Do not add counts or infer ownership, delivery or installed stock.</p>
        {textReferences.map(entry=><article key={entry.key} className="pr-panel"><strong>{entry.title}</strong><p>{entry.status} · {entry.role} · {entry.source.date}</p>{entry.recordId&&<p className="pr-muted">Source record: {entry.recordId}</p>}{(entry.contractStartsOn||entry.contractEndsOn)&&<p>Reported contract period: {entry.contractStartsOn??'Start unreported'} to {entry.contractEndsOn??'End unreported'} (not device warranty)</p>}<p className="pr-muted">Original field: {entry.originalText}</p><RecoveredEquipmentReferences reference={entry.reference}/><ProviderSourceLink source={entry.source}/></article>)}
      </details>}
      <ProviderCapitalPlanning evidence={evidence}/>
      <ProviderAssetLifecycle evidence={evidence}/>
      <ProviderProcurementEvidence evidence={evidence} />
      <ProviderTransactionRelationships evidence={evidence}/>
      {equipmentContext}
    </section>
    <div className="pr-equipment-rail">
      <section className="pr-panel pr-funding" ref={funding} tabIndex={-1}>
        <h2><CircleDollarSign size={21} aria-hidden="true" /> Funding &amp; purchasing</h2>
        {fundedRecords.length > 0 ? <ol className="pr-timeline">
          {fundedRecords.map(entry => <ProviderFundingEntry key={entry.evidenceId ?? entry.title + entry.source.url + entry.source.label} entry={entry} />)}
        </ol> : <p className="pr-muted">No published funding record linked to this department</p>}
        {showProfileSources && fundedRecords.length > 0 && <a className="pr-source-link pr-funding-sources" href="#sources">View profile sources <ArrowUpRight size={14} aria-hidden="true" /></a>}
      </section>
      {children}
    </div>
  </div>;
}

export function ProviderProcurementEvidence({ evidence, records=evidence?.procurement??[] }: { evidence?: ProviderEvidence; records?: NonNullable<ProviderEvidence['procurement']> }) {
  if (!records.length) return null;
  return <section className="pr-panel" aria-label="Documented procurement">
    <h2><Receipt size={20} aria-hidden="true" /> Documented procurement</h2>
    <p className="pr-muted">Approval, award, payment, order and delivery are separate events. Linked payments appear in Funding &amp; purchasing and are not added to an authorization or contract ceiling. No delivery is implied.</p>
    <ol className="pr-timeline">{records.map(entry => <li className="pr-timeline-event" key={entry.evidenceId}>
      <div className="pr-timeline-date">{entry.eventDate} · {entry.status}</div>
      <h3>{entry.title}</h3>
      <p className="pr-funding-amount">{providerCurrency.format(entry.amount)}</p>
      <EvidenceFields values={procurementMetadata(entry)} />
      <p>{entry.details}</p>
      <ProviderSourceLink source={entry.source} />
    </li>)}</ol>
  </section>;
}

function EvidenceFields({ values }: { values: [string, string | number | undefined][] }) {
  const shown = values.filter(([, value]) => value !== undefined);
  return shown.length > 0 && (
    <dl className="pr-evidence-fields">
      {shown.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
  );
}
