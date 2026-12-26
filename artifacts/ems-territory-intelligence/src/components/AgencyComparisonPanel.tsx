import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowUpRight, Building2, ClipboardList, MapPin, Shield, X } from 'lucide-react';
import type { Agency, AgencyFactEvidenceKey, AgencySourceFact, PredictiveWeights } from '../types';
import { getPulseIqFormula, getPulseIqWeightDetails } from '../utils/pulseIqScoring';
import { PulseIqEstimateLabel } from './PulseIqEstimateLabel';
import { DataLabel, inferDataLabelKind } from './DataLabel';
import { providerDisplayZip } from '../services/providerLocation';

type AgencyComparisonPanelProps = {
  agencies: Agency[];
  weights?: PredictiveWeights | null;
  onClose: () => void;
  onRemoveAgency: (agencyId: string) => void;
  onOpenProfile: (agency: Agency) => void;
};

type ComparisonRow = {
  label: string;
  key: string;
  unit?: string;
  isEstimate?: boolean;
  showEvidence?: boolean;
  getValue: (agency: Agency) => unknown;
};

type ComparisonSection = {
  title: string;
  caption: string;
  icon: typeof Building2;
  rows: ComparisonRow[];
};

type ComparisonFilter = 'all' | 'shared' | 'different';
type ComparisonSort = 'selection' | 'pulseIqDesc' | 'pulseIqAsc';

export function sortAgenciesByPulseIq(agencies: Agency[], sort: ComparisonSort): Agency[] {
  if (sort === 'selection') return [...agencies];

  const direction = sort === 'pulseIqDesc' ? -1 : 1;
  return agencies
    .map((agency, index) => ({ agency, index, score: agency.zollOpportunity?.pulseIqScore }))
    .sort((a, b) => {
      const aHasScore = typeof a.score === 'number' && Number.isFinite(a.score);
      const bHasScore = typeof b.score === 'number' && Number.isFinite(b.score);
      if (aHasScore !== bHasScore) return aHasScore ? -1 : 1;
      if (aHasScore && bHasScore && a.score !== b.score) return (a.score - b.score) * direction;
      return a.index - b.index;
    })
    .map(({ agency }) => agency);
}

const sections: ComparisonSection[] = [
  {
    title: 'PulseIQ prioritization',
    caption: 'Modeled estimate calculated from operational factors',
    icon: Shield,
    rows: [
      {
        label: 'PulseIQ estimate',
        key: 'pulseIqEstimate',
        unit: '/ 100',
        isEstimate: true,
        showEvidence: false,
        getValue: (agency) => agency.zollOpportunity?.pulseIqScore,
      },
    ],
  },
  {
    title: 'Identity & location',
    caption: 'Agency record and jurisdiction',
    icon: Building2,
    rows: [
      { label: 'Agency type', key: 'departmentRegistry', getValue: (a) => a.agencyType },
      { label: 'Jurisdiction level', key: 'departmentRegistry', getValue: (a) => a.jurisdictionLevel },
      { label: 'FDID', key: 'departmentRegistry', getValue: (a) => a.fdid },
      { label: 'NPI', key: 'departmentRegistry', getValue: (a) => a.npiNumber },
      {
        label: 'Agency leadership',
        key: 'agencyLeadership',
        getValue: (a) => a.keyContacts?.map((contact) => `${contact.name} — ${contact.title || contact.role}`).filter(Boolean).join('; '),
      },
      { label: 'Address', key: 'providerAddress', getValue: (a) => a.address },
      { label: 'City', key: 'providerAddress', getValue: (a) => a.city },
      { label: 'County', key: 'serviceArea', getValue: (a) => a.county },
      { label: 'State', key: 'providerAddress', getValue: (a) => a.state },
      { label: 'ZIP code', key: 'providerAddress', getValue: providerDisplayZip },
      { label: 'Population served', key: 'serviceArea', unit: 'people', getValue: (a) => a.populationServed },
      { label: 'Response area', key: 'serviceArea', unit: 'sq mi', getValue: (a) => a.responseAreaSqMiles },
    ],
  },
  {
    title: 'Staffing & capacity',
    caption: 'Stations and frontline resources in the current record',
    icon: Shield,
    rows: [
      { label: 'EMS staff', key: 'frontlineApparatusStations', unit: 'staff', getValue: (a) => a.totalEMSStaff },
      { label: 'Stations', key: 'stationCount', unit: 'stations', getValue: (a) => a.stationsCount },
      { label: 'Ambulances', key: 'frontlineApparatusStations', unit: 'units', getValue: (a) => a.totalAmbulances },
      { label: 'Fire engines', key: 'apparatusBreakdown', unit: 'units', getValue: (a) => a.totalFireEngines },
      { label: 'Frontline rescue units', key: 'frontlineRescueUnits', unit: 'units', getValue: (a) => a.frontlineRescueUnitCount },
      { label: 'Response units', key: 'frontlineRescueUnits', unit: 'units', getValue: (a) => a.responseUnitCount },
    ],
  },
  {
    title: 'Emergency volume',
    caption: 'Annual volume fields in the current record',
    icon: ClipboardList,
    rows: [
      { label: 'Annual call volume', key: 'annualEmergencyVolume', unit: 'calls / year', getValue: (a) => a.annualCallVolume },
      { label: 'Annual 911 transports', key: 'annualEmergencyVolume', unit: 'transports / year', getValue: (a) => a.annual911Transports },
      { label: 'Annual cardiac arrest calls', key: 'clinicalOutcomes', unit: 'calls / year', getValue: (a) => a.annualCardiacArrestCalls },
    ],
  },
  {
    title: 'Clinical outcomes',
    caption: 'Values shown as recorded; no benchmark or interpretation applied',
    icon: Shield,
    rows: [
      { label: 'Bystander CPR rate', key: 'clinicalOutcomes', unit: '%', getValue: (a) => a.bystanderCPRRate },
      { label: 'Utstein survival rate', key: 'clinicalOutcomes', unit: '%', getValue: (a) => a.utsteinSurvivalRate },
      { label: 'CARES good neurological survival', key: 'clinicalOutcomes', unit: '%', getValue: (a) => a.qualityMetrics?.caresGoodNeurologicalSurvivalPct },
      { label: 'NEMSQA STEMI 12-lead acquisition', key: 'clinicalOutcomes', unit: '%', getValue: (a) => a.qualityMetrics?.nemsqaStemi12LeadAcquisitionPct },
      { label: 'NEMSQA chest compression fraction', key: 'clinicalOutcomes', unit: '%', getValue: (a) => a.qualityMetrics?.nemsqaChestCompressionFractionPct },
      { label: 'NEMSQA ETCO₂ ventilation compliance', key: 'clinicalOutcomes', unit: '%', getValue: (a) => a.qualityMetrics?.nemsqaEtco2VentilationCompliancePct },
      { label: 'AHA Mission: Lifeline tier', key: 'clinicalOutcomes', getValue: (a) => a.qualityMetrics?.ahaMissionLifelineTier },
    ],
  },
  {
    title: 'Installed equipment & systems',
    caption: 'Fleet and system fields in the current record',
    icon: ClipboardList,
    rows: [
      { label: 'Defibrillator brand / model', key: 'defibrillatorBiomedicalFleet', getValue: (a) => a.installedFleet?.defibBrand },
      { label: 'Defibrillator units', key: 'defibrillatorBiomedicalFleet', unit: 'units', getValue: (a) => a.installedFleet?.defibUnitsCount },
      { label: 'Defibrillator fleet age', key: 'defibrillatorBiomedicalFleet', unit: 'years', getValue: (a) => a.installedFleet?.defibAgeYears },
      { label: 'Warranty status', key: 'maintenanceContracts', getValue: (a) => a.installedFleet?.defibWarrantyStatus },
      { label: 'Mechanical CPR device', key: 'equipmentSuppliers', getValue: (a) => a.installedFleet?.mechanicalCPR },
      { label: 'Mechanical CPR units', key: 'equipmentSuppliers', unit: 'units', getValue: (a) => a.installedFleet?.cprUnitsCount },
      { label: 'Transport ventilator', key: 'equipmentSuppliers', getValue: (a) => a.installedFleet?.transportVentilator },
      { label: 'Ventilator units', key: 'equipmentSuppliers', unit: 'units', getValue: (a) => a.installedFleet?.ventUnitsCount },
      { label: 'ePCR / CAD software', key: 'communicationsSystems', getValue: (a) => a.installedFleet?.epcrCadSoftware },
      { label: 'Dispatch CAD vendor', key: 'communicationsSystems', getValue: (a) => a.installedFleet?.dispatchCadVendor },
      { label: 'Billing software', key: 'billingSoftware', getValue: (a) => a.installedFleet?.billingSoftware },
      { label: 'ALS monitors', key: 'defibrillatorBiomedicalFleet', unit: 'units', getValue: (a) => a.installedFleet?.alsMonitorsCount },
      { label: 'BLS defibrillators', key: 'defibrillatorBiomedicalFleet', unit: 'units', getValue: (a) => a.installedFleet?.blsDefibsCount },
    ],
  },
  {
    title: 'Contracts',
    caption: 'Contract fields in the current record',
    icon: ClipboardList,
    rows: [
      { label: 'Contract vendor', key: 'maintenanceContracts', getValue: (a) => a.competitorContract?.vendor },
      { label: 'Contract end date', key: 'operationalVolumeContracts', getValue: (a) => a.competitorContract?.contractEndDate },
      { label: 'Renewal window', key: 'maintenanceContracts', unit: 'days', getValue: (a) => a.competitorContract?.renewalWindowDays },
      { label: 'Annual service cost per unit', key: 'maintenanceContracts', unit: 'USD / unit / year', getValue: (a) => a.competitorContract?.annualServiceCostPerUnit },
      { label: 'Contract status', key: 'maintenanceContracts', getValue: (a) => a.competitorContract?.status },
      { label: 'Contract number', key: 'operationalVolumeContracts', getValue: (a) => a.competitorContract?.contractNumber },
    ],
  },
];

const displayValue = (value: unknown): string => {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) {
    return 'Not reported';
  }
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
};

const displayRowValue = (row: ComparisonRow, agency: Agency): string => {
  const value = row.getValue(agency);
  if (row.isEstimate && (typeof value !== 'number' || !Number.isFinite(value))) return 'Not reported';
  return displayValue(value);
};

function comparisonRankClasses(index: number) {
  if (index === 0) return 'bg-[#E1ECEC] text-[#176568] dark:bg-[#163638] dark:text-teal-200';
  if (index === 1) return 'bg-[#F7F0E9] text-[#8B4E22] dark:bg-[#30271F] dark:text-orange-100';
  return 'bg-[#E8EDF3] text-[#52677B] dark:bg-[#1D2A3A] dark:text-slate-200';
}

const normalizedValue = (value: unknown) => {
  const formatted = displayValue(value);
  return formatted === 'Not reported' ? null : formatted.trim().toLocaleLowerCase();
};

function rowMatchesFilter(row: ComparisonRow, agencies: Agency[], filter: ComparisonFilter) {
  if (filter === 'all') return true;
  const values = agencies.map((agency) => normalizedValue(displayRowValue(row, agency)));
  const reportedValues = values.filter((value): value is string => value !== null);
  if (filter === 'shared') {
    return agencies.length > 1 && reportedValues.length === agencies.length && new Set(reportedValues).size === 1;
  }
  return reportedValues.length > 0 && (reportedValues.length !== agencies.length || new Set(reportedValues).size > 1);
}

function csvCell(value: unknown) {
  const raw = String(value ?? '');
  const text = /^[\s]*[=+\-@]|^[\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${text.replaceAll('"', '""')}"`;
}

function getSourceDetails(agency: Agency, factKey: string) {
  const evidence = agency.factEvidence?.[factKey as AgencyFactEvidenceKey];
  const sourceFacts = (agency.sourceFacts ?? []).filter((fact) => fact.fieldKey === factKey);
  return [
    ...(evidence ? [{
      type: 'attached reference',
      fieldKey: factKey,
      source: evidence.sourceName,
      recordId: evidence.sourceRecordId,
      url: evidence.sourceUrl,
      reportingPeriod: evidence.reportingPeriod,
      geography: [evidence.geographicLevel, evidence.geographicId, evidence.geographicRelationship, evidence.geographicMatchBasis].filter(Boolean).join(' · '),
      basis: undefined,
      note: evidence.note,
    }] : []),
    ...sourceFacts.map((fact) => ({
      type: 'source fact',
      fieldKey: fact.fieldKey,
      source: fact.sourceName,
      recordId: fact.sourceRecordId,
      url: fact.sourceUrl,
      reportingPeriod: fact.reportingPeriod,
      effectivePeriod: fact.effectivePeriod,
      geography: [fact.geographicLevel, fact.geographicId, fact.geographicRelationship].filter(Boolean).join(' · '),
      basis: fact.basis,
      note: fact.note,
    })),
  ];
}

export function buildAgencyComparisonCsv(
  agencies: Agency[],
  filter: ComparisonFilter,
  weights?: PredictiveWeights | null,
): string {
  const selectedSections = sections
    .map((section) => ({
      ...section,
      rows: section.rows.filter((row) => rowMatchesFilter(row, agencies, filter)),
    }))
    .filter((section) => section.rows.length > 0);
  const columns = [
    'Agency',
    'Agency ID',
    'Agency type',
    'Section',
    'Field',
    'Value',
    'Unit',
    'Field source and reporting-period details (JSON)',
  ];
  const rows = selectedSections.flatMap((section) => section.rows.flatMap((row) => agencies.map((agency) => [
    agency.name,
    agency.id,
    agency.agencyType,
    section.title,
    row.label,
    displayRowValue(row, agency),
    row.unit ?? '',
    JSON.stringify(row.showEvidence === false ? [] : getSourceDetails(agency, row.key)),
  ])));
  const hasCalibration = weights !== null
    && weights !== undefined
    && [weights.fleetAgeWeight, weights.cardiacVolumeWeight, weights.grantAwardWeight, weights.softwareWhitespaceWeight]
      .every((weight) => typeof weight === 'number' && Number.isFinite(weight))
    && weights.fleetAgeWeight + weights.cardiacVolumeWeight + weights.grantAwardWeight + weights.softwareWhitespaceWeight !== 0;
  const calibrationRows: unknown[][] = hasCalibration
    ? (() => {
      const { factors } = getPulseIqWeightDetails(weights);
      return [
        ['', '', '', 'PulseIQ calibration', 'Calibration status', 'Active weights supplied by the app', '', ''],
        ['', '', '', 'PulseIQ calibration', 'Active factor weights', JSON.stringify(factors.map(({ key, label, weight, weightPct }) => ({
          key,
          factor: label,
          weight,
          normalizedWeightPct: weightPct,
        }))), '', ''],
        ['', '', '', 'PulseIQ calibration', 'Score formula', getPulseIqFormula(weights), '', ''],
      ];
    })()
    : [
      ['', '', '', 'PulseIQ calibration', 'Calibration status', 'Not available; active calibration was not supplied', '', ''],
      ['', '', '', 'PulseIQ calibration', 'Active factor weights', 'Not available', '', ''],
      ['', '', '', 'PulseIQ calibration', 'Score formula', 'Not available', '', ''],
    ];

  const provenanceRows = agencies.map(agency => [agency.name, agency.id, agency.agencyType, 'Record origin', 'Validation status', agency.verificationSource?.includes('Geographic prospect generator') ? 'Generated prospect; user validation required' : 'Imported record; user validation required', '', '']);
  return [columns, ...calibrationRows, ...provenanceRows, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

function downloadComparisonCsv(agencies: Agency[], filter: ComparisonFilter, weights?: PredictiveWeights | null) {
  const csv = buildAgencyComparisonCsv(agencies, filter, weights);
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const date = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `agency-comparison-${filter}-${date}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const safeExternalUrl = (url?: string) => {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
  } catch {
    return null;
  }
};

function EvidenceDetails({ agency, factKey }: { agency: Agency; factKey: AgencyFactEvidenceKey }) {
  const evidence = agency.factEvidence?.[factKey];
  const sourceFacts = (agency.sourceFacts ?? []).filter((fact) => fact.fieldKey === factKey);

  if (!evidence && sourceFacts.length === 0) return null;

  return (
    <div className="mt-2 space-y-2 border-t border-dashed border-[#D9E2EC] pt-2 dark:border-[#2B3F5C]">
      {evidence && (
        <div className="rounded-md bg-[#F1F5F8] px-2.5 py-2 text-[11px] leading-4 text-[#586B80] dark:bg-[#16243A] dark:text-slate-300" data-testid={`evidence-${agency.id}-${factKey}`}>
          <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#3C526B] dark:text-slate-200">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0E7778]" aria-hidden="true" />
            Attached source reference
          </div>
          <p className="break-words"><span className="font-medium">Source:</span> {displayValue(evidence.sourceName)}</p>
          <p className="break-words"><span className="font-medium">Record ID:</span> {displayValue(evidence.sourceRecordId)}</p>
          {safeExternalUrl(evidence.sourceUrl) ? (
            <a className="mt-0.5 inline-flex items-center gap-1 text-[#2458A6] underline underline-offset-2 hover:text-[#173E78] dark:text-sky-300 dark:hover:text-sky-200" href={safeExternalUrl(evidence.sourceUrl) ?? undefined} target="_blank" rel="noreferrer" data-testid={`evidence-link-${agency.id}-${factKey}`}>
              Open source <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </a>
          ) : null}
          <p className="break-words"><span className="font-medium">Period:</span> {evidence.reportingPeriod?.trim() || 'Period not stated'}</p>
          <p className="break-words"><span className="font-medium">Geography:</span> {[evidence.geographicLevel, evidence.geographicId, evidence.geographicRelationship, evidence.geographicMatchBasis].filter(Boolean).join(' · ') || 'Not reported'}</p>
          {evidence.note?.trim() && <p className="mt-1 break-words">{evidence.note}</p>}
        </div>
      )}
      {sourceFacts.map((fact) => (
        <SourceFactDetails key={fact.id} fact={fact} agencyId={agency.id} />
      ))}
    </div>
  );
}

function SourceFactDetails({ fact, agencyId }: { fact: AgencySourceFact; agencyId: string }) {
  const href = safeExternalUrl(fact.sourceUrl);
  return (
    <div className="rounded-md border border-[#D4E3E4] bg-[#F1F8F7] px-2.5 py-2 text-[11px] leading-4 text-[#486567] dark:border-[#285153] dark:bg-[#102B30] dark:text-teal-100" data-testid={`source-fact-${agencyId}-${fact.id}`}>
      <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#176568] dark:text-teal-200">
        <span className="h-1.5 w-1.5 rounded-full bg-[#16888A]" aria-hidden="true" />
        Separate source fact
      </div>
      <p className="break-words"><span className="font-medium">Source value:</span> {displayValue(fact.value)}{fact.unit ? ` ${fact.unit}` : ''}</p>
      <p className="break-words"><span className="font-medium">Source:</span> {displayValue(fact.sourceName)}</p>
      <p className="break-words"><span className="font-medium">Record ID:</span> {displayValue(fact.sourceRecordId)}</p>
      {href && <a className="mt-0.5 inline-flex items-center gap-1 text-[#176568] underline underline-offset-2 dark:text-teal-200" href={href} target="_blank" rel="noreferrer" data-testid={`source-fact-link-${agencyId}-${fact.id}`}>Open source <ArrowUpRight className="h-3 w-3" aria-hidden="true" /></a>}
      <p className="break-words"><span className="font-medium">Period:</span> {fact.reportingPeriod?.trim() || fact.effectivePeriod?.trim() || 'Period not stated'}{fact.reportingPeriod && fact.effectivePeriod ? ` · Effective: ${fact.effectivePeriod}` : ''}</p>
      <p className="break-words"><span className="font-medium">Geography:</span> {[fact.geographicLevel, fact.geographicId, fact.geographicRelationship].filter(Boolean).join(' · ') || 'Not reported'}</p>
      <p className="break-words"><span className="font-medium">Basis:</span> {displayValue(fact.basis)}</p>
      {fact.note?.trim() && <p className="mt-1 break-words">{fact.note}</p>}
    </div>
  );
}

function ValueCell({ agency, row, compact = false }: { agency: Agency; row: ComparisonRow; compact?: boolean }) {
  const formattedValue = displayRowValue(row, agency);
  const isNotReported = formattedValue === 'Not reported';
  return (
    <div className={`min-w-0 ${compact ? 'px-3 py-2' : 'px-3 py-3 sm:px-4'}`} data-testid={`comparison-value-${agency.id}-${row.key}-${row.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
      {compact && <p className="mb-1 truncate text-[10px] font-bold text-[#667B8F] dark:text-slate-400" title={agency.name}>{agency.name}</p>}
        <div
          className={`break-words text-[13px] font-semibold leading-5 ${isNotReported ? 'text-[#5F7185] dark:text-slate-300' : 'text-[#1B3047] dark:text-slate-100'}`}
          data-value-status={isNotReported ? 'unavailable' : 'reported'}
        >
        {row.isEstimate && <PulseIqEstimateLabel className="mb-1 block text-[10px] font-medium text-[#617488] dark:text-slate-400" />}
          {formattedValue}{row.unit && !isNotReported ? <span className="ml-1 font-normal text-[#5F7185] dark:text-slate-300">{row.unit}</span> : null}
      </div>
      {row.showEvidence !== false && <EvidenceDetails agency={agency} factKey={row.key as AgencyFactEvidenceKey} />}
    </div>
  );
}

export function AgencyComparisonPanel({ agencies, weights, onClose, onRemoveAgency, onOpenProfile }: AgencyComparisonPanelProps) {
  const agencyCount = agencies.length;
  const [comparisonFilter, setComparisonFilter] = useState<ComparisonFilter>('all');
  const [comparisonSort, setComparisonSort] = useState<ComparisonSort>('selection');
  const dialogRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const orderedAgencies = useMemo(() => sortAgenciesByPulseIq(agencies, comparisonSort), [agencies, comparisonSort]);
  const columnStyle = useMemo(() => ({ gridTemplateColumns: `minmax(132px, 0.84fr) repeat(${Math.max(agencyCount, 1)}, minmax(210px, 1fr))` }), [agencyCount]);
  const visibleSections = useMemo(
    () => sections.map((section) => ({ ...section, rows: section.rows.filter((row) => rowMatchesFilter(row, agencies, comparisonFilter)) })).filter((section) => section.rows.length > 0),
    [agencies, comparisonFilter],
  );
  const visibleFieldCount = visibleSections.reduce((total, section) => total + section.rows.length, 0);

  useEffect(() => {
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'Tab') {
        const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusable?.length) {
          event.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <section ref={dialogRef} className="fixed inset-0 z-[70] flex min-h-[100dvh] flex-col bg-[#EDF2F5] text-[#172D43] dark:bg-[#0B1320] dark:text-slate-100" role="dialog" aria-modal="true" aria-labelledby="agency-comparison-title" data-testid="agency-comparison-panel">
      <header className="shrink-0 border-b border-[#D5DFE8] bg-[#F8FAFB] dark:border-[#263951] dark:bg-[#111C2D]">
        <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E1ECEC] text-[#176568] dark:bg-[#163638] dark:text-teal-200">
              <MapPin className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#667B8F] dark:text-slate-400">Territory intelligence / field comparison</p>
              <h1 id="agency-comparison-title" className="mt-0.5 truncate font-display text-xl font-bold tracking-tight sm:text-2xl">Agency comparison</h1>
              <p className="mt-1 text-xs text-[#617488] dark:text-slate-400">Current agency records only · {agencyCount} {agencyCount === 1 ? 'agency' : 'agencies'} selected</p>
            </div>
          </div>
          <button ref={closeButtonRef} type="button" onClick={onClose} aria-label="Close agency comparison" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D2DDE6] bg-[#F8FAFB] text-[#52677B] transition-colors hover:border-[#AEBECA] hover:bg-white hover:text-[#1A3048] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16888A] dark:border-[#2B3F5C] dark:bg-[#16243A] dark:text-slate-300 dark:hover:bg-[#1B2C44]" data-testid="button-close-comparison">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="mx-auto max-w-[1600px] px-4 pb-3 sm:px-6 lg:px-8">
          <p className="rounded-md border-l-[3px] border-[#B66A35] bg-[#F7F0E9] px-3 py-2 text-[11px] leading-4 text-[#6D523D] dark:border-[#D68B54] dark:bg-[#30271F] dark:text-orange-100">
            Profile values and attached source facts are shown separately. “Not reported” means the supplied record has no displayable value.
          </p>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-auto">
        {agencies.length === 0 ? (
          <div className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center px-6 text-center" data-testid="comparison-empty-state">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E1ECEC] text-[#176568] dark:bg-[#163638] dark:text-teal-200"><Building2 className="h-5 w-5" aria-hidden="true" /></div>
            <h2 className="mt-4 font-display text-lg font-bold">No agencies selected</h2>
            <p className="mt-1 text-sm text-[#65798D] dark:text-slate-400">Close this workspace and select current agency records to compare.</p>
            <button type="button" onClick={onClose} className="mt-5 rounded-md bg-[#176568] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#105255] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16888A]" data-testid="button-close-empty-comparison">Return to territory</button>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-[1600px] px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-[#30465C] dark:text-slate-200">Show fields</p>
                <p className="mt-0.5 text-[11px] text-[#718398] dark:text-slate-400">
                  {comparisonFilter === 'shared' ? 'Same reported value for every selected agency' : comparisonFilter === 'different' ? 'Values differ, or are reported for only some agencies' : 'All available comparison fields'}
                  {' · '}{visibleFieldCount} {visibleFieldCount === 1 ? 'field' : 'fields'}
                </p>
              </div>
              <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:flex-row sm:items-center">
                <div className="grid w-full grid-cols-3 rounded-lg border border-[#D5DFE8] bg-[#F8FAFB] p-1 dark:border-[#2B3F5C] dark:bg-[#111C2D] sm:inline-flex sm:w-auto" role="group" aria-label="Filter comparison fields" data-testid="comparison-filter-controls">
                  {([
                    ['all', 'All fields'],
                    ['shared', 'Shared values'],
                    ['different', 'Different values'],
                  ] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setComparisonFilter(value)}
                      aria-pressed={comparisonFilter === value}
                      disabled={value !== 'all' && agencyCount < 2}
                      className={`min-w-0 rounded-md px-1.5 py-2 text-[10px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16888A] disabled:cursor-not-allowed disabled:opacity-45 sm:px-3 sm:text-xs ${comparisonFilter === value ? 'bg-[#176568] text-white shadow-sm' : 'text-[#586D82] hover:bg-white dark:text-slate-300 dark:hover:bg-[#1B2C44]'}`}
                      data-testid={`comparison-filter-${value}`}
                    >
                      <span className="sm:hidden">{value === 'all' ? 'All' : value === 'shared' ? 'Shared' : 'Different'}</span>
                      <span className="hidden sm:inline">{label}</span>
                    </button>
                  ))}
                </div>
                <label className="flex min-h-10 items-center gap-2 rounded-lg border border-[#D5DFE8] bg-[#F8FAFB] px-3 text-xs font-semibold text-[#586D82] dark:border-[#2B3F5C] dark:bg-[#111C2D] dark:text-slate-300">
                  <span className="shrink-0">Sort agencies</span>
                  <select
                    value={comparisonSort}
                    onChange={(event) => setComparisonSort(event.target.value as ComparisonSort)}
                    aria-label="Sort selected agencies"
                    className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-[#20354B] outline-none focus-visible:ring-2 focus-visible:ring-[#16888A] dark:text-slate-100 sm:w-[175px]"
                    data-testid="comparison-sort"
                  >
                    <option value="selection">Selection order</option>
                    <option value="pulseIqDesc">PulseIQ highest first</option>
                    <option value="pulseIqAsc">PulseIQ lowest first</option>
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => downloadComparisonCsv(orderedAgencies, comparisonFilter, weights)}
                  disabled={visibleFieldCount === 0}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#B9CCCF] bg-[#F1F8F7] px-3 py-2 text-xs font-bold text-[#176568] transition-colors hover:bg-[#E2F0EE] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16888A] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#285153] dark:bg-[#102B30] dark:text-teal-200 dark:hover:bg-[#153A3D] sm:w-auto"
                  data-testid="button-export-comparison"
                >
                  <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
                  Export CSV
                </button>
              </div>
            </div>
            {visibleFieldCount === 0 ? (
              <div className="rounded-xl border border-dashed border-[#C8D4DF] bg-[#F8FAFB] px-5 py-12 text-center dark:border-[#2B3F5C] dark:bg-[#111C2D]" data-testid="comparison-no-matching-fields">
                <h2 className="text-sm font-bold text-[#30465C] dark:text-slate-100">No fields match this view</h2>
                <p className="mt-1 text-xs text-[#718398] dark:text-slate-400">Choose “All fields” or select more agencies to compare.</p>
              </div>
            ) : <>
            <div className="hidden overflow-x-auto rounded-xl border border-[#D5DFE8] bg-[#F9FBFC] shadow-[0_8px_24px_-20px_rgba(22,45,66,0.45)] dark:border-[#263951] dark:bg-[#111C2D] md:block">
              <div className="sticky top-0 z-20 grid border-b border-[#D5DFE8] bg-[#F5F8FA] dark:border-[#263951] dark:bg-[#142238]" style={columnStyle}>
                <div className="flex items-end px-4 py-4 text-[10px] font-bold uppercase tracking-[0.13em] text-[#728398] dark:text-slate-400">Comparable field</div>
                {orderedAgencies.map((agency, index) => (
                  <div key={agency.id} className={`min-w-0 border-l border-[#D5DFE8] px-4 py-3 dark:border-[#263951] ${index === 0 ? 'border-t-[3px] border-t-[#176568]' : index === 1 ? 'border-t-[3px] border-t-[#B66A35]' : 'border-t-[3px] border-t-[#647891]'}`} data-testid={`comparison-agency-header-${agency.id}`}>
                    <div className="flex items-start justify-between gap-2">
                      <button type="button" onClick={() => onOpenProfile(agency)} className="min-w-0 text-left group" data-testid={`button-open-profile-${agency.id}`}>
                        <span className="block truncate font-display text-[15px] font-bold leading-5 text-[#20354B] group-hover:text-[#176568] group-focus-visible:text-[#176568] dark:text-slate-100 dark:group-hover:text-teal-200">{agency.name}</span>
                        <span className="mt-1 block truncate text-[11px] text-[#6B7F92] dark:text-slate-400">{[agency.city, agency.stateCode].filter(Boolean).join(', ') || 'Location not reported'}</span>
                      </button>
                      <button type="button" onClick={() => onRemoveAgency(agency.id)} aria-label={`Remove ${agency.name} from comparison`} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#8291A1] transition-colors hover:bg-[#F0E8E2] hover:text-[#9B4E2E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#16888A] dark:hover:bg-[#3A2A24] dark:hover:text-orange-200" data-testid={`button-remove-agency-${agency.id}`}>
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${comparisonRankClasses(index)}`} data-testid={`comparison-agency-rank-${agency.id}`}>Agency {index + 1}</span>
                      <span className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-[#566B80] dark:text-slate-300"><span className="h-1.5 w-1.5 rounded-full bg-[#16888A]" />{agency.agencyType}</span>
                    </div>
                  </div>
                ))}
              </div>
              {visibleSections.map((section) => {
                const SectionIcon = section.icon;
                return (
                  <section key={section.title} aria-label={section.title}>
                    <div className="flex items-center gap-2 border-b border-[#DCE4EA] bg-[#EDF2F5] px-4 py-2.5 dark:border-[#263951] dark:bg-[#16243A]">
                      <SectionIcon className="h-3.5 w-3.5 text-[#176568] dark:text-teal-300" aria-hidden="true" />
                      <h2 className="text-xs font-bold text-[#30465C] dark:text-slate-100">{section.title}</h2>
                      <span className="ml-1 text-[10px] text-[#74869A] dark:text-slate-400">{section.caption}</span>
                    </div>
                    {section.rows.map((row) => (
                      <div key={`${section.title}-${row.label}`} className="grid border-b border-[#E0E7EC] last:border-b-0 dark:border-[#263951]" style={columnStyle}>
                        <div className="flex items-start px-4 py-3 text-[11px] font-semibold leading-5 text-[#61758A] dark:text-slate-300"><DataLabel kind={inferDataLabelKind(row.label)}>{row.label}</DataLabel>{row.unit && <span className="ml-1 font-normal text-[#8492A1]">({row.unit})</span>}</div>
                         {orderedAgencies.map((agency) => <div key={agency.id} className="border-l border-[#E0E7EC] dark:border-[#263951]"><ValueCell agency={agency} row={row} /></div>)}
                      </div>
                    ))}
                  </section>
                );
              })}
            </div>

            <div className="space-y-4 md:hidden" data-testid="comparison-mobile-layout">
              <div className="space-y-2" aria-label="Compared agencies">
              {orderedAgencies.map((agency, index) => (
                <div key={agency.id} className={`flex min-w-0 items-center justify-between gap-3 rounded-lg border border-[#D5DFE8] border-l-[3px] ${index === 0 ? 'border-l-[#176568]' : index === 1 ? 'border-l-[#B66A35]' : 'border-l-[#647891]'} bg-[#F5F8FA] px-3 py-2.5 dark:border-[#263951] dark:bg-[#142238]`} data-testid={`comparison-agency-card-${agency.id}`}>
                    <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                      <button type="button" onClick={() => onOpenProfile(agency)} className="min-w-0 text-left" data-testid={`button-open-profile-mobile-${agency.id}`}>
                        <span className="flex min-w-0 items-center gap-2">
                          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${comparisonRankClasses(index)}`} data-testid={`comparison-agency-rank-${agency.id}`}>Agency {index + 1}</span>
                          <span className="block truncate font-display text-base font-bold text-[#20354B] dark:text-slate-100">{agency.name}</span>
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-[#6B7F92] dark:text-slate-400">{[agency.city, agency.stateCode].filter(Boolean).join(', ') || 'Location not reported'}</span>
                      </button>
                    </div>
                    <button type="button" onClick={() => onRemoveAgency(agency.id)} aria-label={`Remove ${agency.name} from comparison`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[#8291A1] hover:bg-[#F0E8E2] hover:text-[#9B4E2E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#16888A] dark:hover:bg-[#3A2A24]" data-testid={`button-remove-agency-mobile-${agency.id}`}><X className="h-4 w-4" aria-hidden="true" /></button>
                </div>
              ))}
              </div>
              {visibleSections.map((section) => (
                <section key={section.title} aria-label={section.title}>
                  <h2 className="border-b border-[#DCE4EA] bg-[#EDF2F5] px-4 py-2 text-xs font-bold text-[#30465C] dark:border-[#263951] dark:bg-[#16243A] dark:text-slate-100">{section.title}</h2>
                  <div className="space-y-2 pt-2">
                      {section.rows.map((row) => (
                        <article key={`${section.title}-${row.label}`} className="overflow-hidden rounded-lg border border-[#D5DFE8] bg-[#F9FBFC] dark:border-[#263951] dark:bg-[#111C2D]" data-testid={`comparison-mobile-row-${row.key}-${row.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
                          <h3 className="break-words px-3 pt-2.5 text-[11px] font-bold text-[#455B71] dark:text-slate-200"><DataLabel kind={inferDataLabelKind(row.label)}>{row.label}</DataLabel>{row.unit && <span className="ml-1 font-normal text-[#8492A1]">({row.unit})</span>}</h3>
                          <div className="divide-y divide-[#E0E7EC] dark:divide-[#263951]">
                             {orderedAgencies.map((agency) => <ValueCell key={agency.id} agency={agency} row={row} compact />)}
                          </div>
                        </article>
                      ))}
                  </div>
                </section>
              ))}
            </div>
            </>}
          </div>
        )}
      </div>
    </section>
  );
}

export default AgencyComparisonPanel;
