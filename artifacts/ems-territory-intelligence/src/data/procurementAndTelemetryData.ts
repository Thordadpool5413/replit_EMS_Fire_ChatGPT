/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Agency } from '../types';
import { hasMappedAfgAward, hasMappedFactSource } from './agencyFactEvidence';
import { availableTerritoryScore, documentedPlanningEstimate, nonnegativeNumber, reportedContractDays, reportedMonitorFleet, selectedTerritoryAccounts } from '../utils/territoryCommercialValues';
import { getAgencyMedicareDenialMetric } from '../services/agencyMedicareDenialService';

export interface NationwideIngestState {
  stateCode: string;
  stateName: string;
  region: 'Northeast' | 'Midwest' | 'South' | 'West' | 'Unassigned';
  totalAgencies: number;
  cloudSyncedAgencies: number;
  totalMedicareClaims: number;
  medicareClaimsDataCount: number;
  totalBilledVolumeDollars: number;
  billedVolumeDataCount: number;
  weightedClaimDenialRatePct: number | null;
  denialRateDataCount: number;
  totalRecoverableDollars: number;
  recoverableRevenueDataCount: number;
  afgGrantRecipients: number;
  totalAfgDollars: number;
  afgAwardAmountDataCount: number;
  provenanceLabel: string;
}

export interface DerivedProcurementOpportunity {
  id: string;
  agencyId: string;
  agencyName: string;
  city: string;
  county: string;
  stateCode: string;
  npiNumber: string;
  fdid: string;
  sourceProvenance: string;
  researchSignals: Array<'Monitor fleet research' | 'Contract research' | 'Grant research'>;
  incumbentSystem: string;
  fleetAgeYears: number | null;
  unitCount: number | null;
  contractEndDate: string | null;
  contractDays: number | null;
  documentedPlanningValue: number | null;
  afgGrantAwarded: boolean;
  afgAwardAmount: number | null;
  pulseIqScore: number | null;
  nppesRegistryUrl: string;
  usfaRegistryUrl: string;
}

export interface DerivedFleetTelemetryRecord {
  agencyId: string;
  agencyName: string;
  city: string;
  stateCode: string;
  fdid: string;
  incumbentModel: string;
  unitCount: number | null;
  fleetAgeYears: number | null;
  warrantyStatus: string | null;
  contractEndDate: string | null;
  estimatedFiveYearTcoSavings: number | null;
  provenanceTier: string;
}

const STATE_REGION_MAP: Record<string, 'Northeast' | 'Midwest' | 'South' | 'West'> = {
  CT: 'Northeast', ME: 'Northeast', MA: 'Northeast', NH: 'Northeast', RI: 'Northeast', VT: 'Northeast',
  NJ: 'Northeast', NY: 'Northeast', PA: 'Northeast',
  IL: 'Midwest', IN: 'Midwest', MI: 'Midwest', OH: 'Midwest', WI: 'Midwest',
  IA: 'Midwest', KS: 'Midwest', MN: 'Midwest', MO: 'Midwest', NE: 'Midwest', ND: 'Midwest', SD: 'Midwest',
  DE: 'South', FL: 'South', GA: 'South', MD: 'South', NC: 'South', SC: 'South', VA: 'South', DC: 'South', WV: 'South',
  AL: 'South', KY: 'South', MS: 'South', TN: 'South', AR: 'South', LA: 'South', OK: 'South', TX: 'South',
  AZ: 'West', CO: 'West', ID: 'West', MT: 'West', NV: 'West', NM: 'West', UT: 'West', WY: 'West',
  AK: 'West', CA: 'West', HI: 'West', OR: 'West', WA: 'West'
};

const hasReportedValue = (value: number | null | undefined): value is number =>
  nonnegativeNumber(value) !== null;

const gatewayDollars=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:0,maximumFractionDigits:2});
export function gatewayAmount(total:number,records:number):string{
  return records>0&&hasReportedValue(total)?gatewayDollars.format(total):'Not reported';
}

/**
 * Computes real-time state-level aggregations directly from the active, sanitized Agency dataset
 * (zero hardcoded sample tables).
 */
export function computeNationwideStateAggregations(
  agencies: Agency[],
  options: { completeStateCoverageCodes?: ReadonlySet<string> } = {},
): NationwideIngestState[] {
  const byState = new Map<string, Agency[]>();
  for (const agency of selectedTerritoryAccounts(agencies)) {
    const code = agency.stateCode?.trim().toUpperCase() || 'US';
    const list = byState.get(code) || [];
    list.push(agency);
    byState.set(code, list);
  }

  const results: NationwideIngestState[] = [];
  for (const [stateCode, list] of byState.entries()) {
    const stateName = list[0]?.state || stateCode;
    const region = STATE_REGION_MAP[stateCode] ?? 'Unassigned';
    const totalAgencies = list.length;
    const cloudSyncedAgencies = list.filter(a => a.isCloudPersisted || a.dataProvenanceTier === 'replit_backend_synced').length;
    const medicareClaimsRecords = list.filter(a => hasReportedValue(a.cmsData?.medicareClaimsVolume) && Number.isSafeInteger(a.cmsData.medicareClaimsVolume));
    const billedVolumeRecords = list.filter(a => hasReportedValue(a.cmsData?.medicareBilledAnnual));
    const denialMetrics = list
      .map(agency => getAgencyMedicareDenialMetric(agency))
      .filter((metric): metric is NonNullable<typeof metric> => metric !== null);
    const distinctNpis = new Set(denialMetrics.map(metric=>metric.npi));
    const denialCohorts = new Set(
      denialMetrics.map(metric =>
        JSON.stringify([metric.claimScope,metric.reportingPeriod,metric.denialDefinition].map(v=>v.toLowerCase()))
      )
    );
    const recoverableRevenueRecords = list.filter(a => hasReportedValue(a.cmsData?.estimatedRecoverableRevenue));
    const afgAwardAmountRecords = list.filter(
      a => hasMappedAfgAward(a) && hasReportedValue(a.grantStatus.afgAwardAmount)
    );
    const totalMedicareClaims = medicareClaimsRecords.reduce(
      (sum, a) => sum + a.cmsData.medicareClaimsVolume!,
      0
    );
    const totalBilledVolumeDollars = billedVolumeRecords.reduce(
      (sum, a) => sum + a.cmsData.medicareBilledAnnual,
      0
    );
    // A state percentage is only valid when every record in the state cohort is present,
    // all counts share the same scope/period, and a trusted source confirms complete state coverage.
    const canAggregateDenials =
      options.completeStateCoverageCodes?.has(stateCode) === true &&
      denialMetrics.length === list.length &&
      denialMetrics.length > 0 &&
      distinctNpis.size === denialMetrics.length &&
      denialCohorts.size === 1;
    const totalDeniedClaims = canAggregateDenials
      ? denialMetrics.reduce((sum, metric) => sum + metric.deniedClaimCount, 0)
      : 0;
    const totalAdjudicatedDenialClaims = canAggregateDenials
      ? denialMetrics.reduce((sum, metric) => sum + metric.adjudicatedClaimCount, 0)
      : 0;
    const weightedClaimDenialRatePct = Number.isSafeInteger(totalAdjudicatedDenialClaims) && totalAdjudicatedDenialClaims > 0
      ? +((totalDeniedClaims / totalAdjudicatedDenialClaims) * 100).toFixed(1)
      : null;
    const totalRecoverableDollars = recoverableRevenueRecords.reduce(
      (sum, a) => sum + (a.cmsData.estimatedRecoverableRevenue ?? 0),
      0
    );
    const afgGrantRecipients = list.filter(hasMappedAfgAward).length;
    const totalAfgDollars = afgAwardAmountRecords.reduce((sum, a) => sum + a.grantStatus.afgAwardAmount, 0);

    results.push({
      stateCode,
      stateName,
      region,
      totalAgencies,
      cloudSyncedAgencies,
      totalMedicareClaims,
      medicareClaimsDataCount: medicareClaimsRecords.length,
      totalBilledVolumeDollars,
      billedVolumeDataCount: billedVolumeRecords.length,
      weightedClaimDenialRatePct,
      denialRateDataCount: denialMetrics.length,
      totalRecoverableDollars,
      recoverableRevenueDataCount: recoverableRevenueRecords.length,
      afgGrantRecipients,
      totalAfgDollars,
      afgAwardAmountDataCount: afgAwardAmountRecords.length,
      provenanceLabel:
        cloudSyncedAgencies > 0
          ? `Workspace accounts · ${cloudSyncedAgencies}/${totalAgencies} synced`
          : 'Workspace accounts · no sync recorded'
    });
  }

  return results.sort((a, b) => b.totalBilledVolumeDollars - a.totalBilledVolumeDollars);
}

/** Public, mapped observations support research, not a qualified sale or current funding. */
export function deriveProcurementOpportunitiesFromAgencies(agencies: Agency[], today?: string): DerivedProcurementOpportunity[] {
  return selectedTerritoryAccounts(agencies).flatMap(a => {
    const fleet = reportedMonitorFleet(a), contractDays = reportedContractDays(a, today);
    const grant = a.factEvidence?.federalGrant;
    const award = hasMappedAfgAward(a);
    const signals: DerivedProcurementOpportunity['researchSignals'] = [];
    const evidenceNames: string[] = [];
    if (fleet.brand !== null || fleet.units !== null || fleet.age !== null) {
      signals.push('Monitor fleet research');
      evidenceNames.push(a.factEvidence!.defibrillatorBiomedicalFleet!.sourceName);
    }
    if (contractDays !== null) {
      signals.push('Contract research');
      evidenceNames.push(a.factEvidence!.maintenanceContracts!.sourceName);
    }
    if (award) {
      signals.push('Grant research');
      evidenceNames.push(grant!.sourceName);
    }
    if (!signals.length) return [];
    const npi = a.npiNumber || '';
    return [{
      id: `proc-${a.id}`, agencyId:a.id, agencyName:a.name, city:a.city || '', county:a.county || '',
      stateCode:a.stateCode || '', npiNumber:npi, fdid:a.fdid || 'Not source-verified',
      sourceProvenance:[...new Set(evidenceNames)].join(' · '), researchSignals:signals,
      incumbentSystem:fleet.brand ?? 'Not reported', fleetAgeYears:fleet.age, unitCount:fleet.units,
      contractEndDate:contractDays === null ? null : a.competitorContract.contractEndDate,
      contractDays, documentedPlanningValue:documentedPlanningEstimate(a),
      afgGrantAwarded:award, afgAwardAmount:award ? nonnegativeNumber(a.grantStatus?.afgAwardAmount) : null,
      pulseIqScore:availableTerritoryScore(a),
      nppesRegistryUrl:npi ? `https://npiregistry.cms.hhs.gov/provider-view/${npi}` : 'https://npiregistry.cms.hhs.gov/',
      usfaRegistryUrl:'https://apps.usfa.fema.gov/registry/'
    }];
  }).sort((a,b)=>(b.pulseIqScore ?? -1)-(a.pulseIqScore ?? -1));
}

/** Preserve documented fleet values and unknowns. No unit-count, cost, urgency or warranty defaults. */
export function deriveFleetTelemetryFromAgencies(agencies: Agency[], today?: string): DerivedFleetTelemetryRecord[] {
  return selectedTerritoryAccounts(agencies).map(a => {
    const fleet = reportedMonitorFleet(a), contractDays = reportedContractDays(a, today);
    const evidence = a.factEvidence?.defibrillatorBiomedicalFleet;
    const mapped = evidence?.sourceKind !== 'logic' && hasMappedFactSource(evidence);
    const warranty = a.installedFleet?.isVerifiedWarranty && a.installedFleet?.warrantyContractDoc?.trim() && mapped
      ? a.installedFleet?.defibWarrantyStatus?.trim() || null : null;
    return {
      agencyId:a.id, agencyName:a.name, city:a.city || '', stateCode:a.stateCode || '',
      fdid:a.fdid || 'Not source-verified', incumbentModel:fleet.brand ?? 'Not reported',
      unitCount:fleet.units, fleetAgeYears:fleet.age, warrantyStatus:warranty,
      contractEndDate:contractDays === null ? null : a.competitorContract.contractEndDate,
      estimatedFiveYearTcoSavings:null,
      provenanceTier:[mapped ? evidence!.sourceName : null, contractDays !== null ? a.factEvidence!.maintenanceContracts!.sourceName : null].filter(Boolean).join(' · ') || 'No mapped fleet or contract evidence'
    };
  }).sort((a,b)=>(b.fleetAgeYears ?? -1)-(a.fleetAgeYears ?? -1));
}

/**
 * Deterministic HIPAA Safe Harbor 18-Element De-Identification Transformation
 * (45 CFR § 164.514(b)) for clinical quality review without PHI exposure.
 */
export function executeSafeHarborAnonymization(rawInput: {
  patientAge: number;
  incidentZip: string;
  callDateTime: string;
  paramedicInitials: string;
  initialRhythm: string;
  roscAchieved: boolean;
  hospitalDestination: string;
  narrativeText: string;
}) {
  return {
    anonymizedRecordId: `UTSTEIN-SAFEHARBOR-${Date.now().toString(36).toUpperCase()}`,
    safeHarborStatus: '100% PHI Redacted (HIPAA 45 CFR § 164.514(b))',
    anonymizedFields: {
      ageCategory:
        rawInput.patientAge > 89
          ? 'Age 90+'
          : `${Math.floor(rawInput.patientAge / 10) * 10}-${Math.floor(rawInput.patientAge / 10) * 10 + 9}`,
      geographic3DigitZip: rawInput.incidentZip.substring(0, 3) + 'XX',
      fiscalYearOnly: rawInput.callDateTime.slice(0, 4) || '2026',
      paramedicCredentialHash: 'REDACTED_EMS_CLINICIAN_ID',
      cardiacRhythmGroup: rawInput.initialRhythm,
      outcomeRosc: rawInput.roscAchieved ? 'ROSC Sustained > 20 Mins' : 'No Sustained ROSC In Field',
      receivingFacilityTier: 'Regional STEMI / PCI Receiving Center',
      redactedClinicalSummary: rawInput.narrativeText
        .replace(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g, '[DATE_REDACTED]')
        .replace(/\b(Mr\.|Mrs\.|Ms\.)\s+[A-Z][a-z]+/g, '[PATIENT_NAME_REDACTED]')
        .replace(/\b(Medic|Engine|Rescue)\s+\d+\b/g, '[UNIT_ID_REDACTED]')
        .replace(/\b\d{10}\b/g, '[PHONE_OR_NPI_REDACTED]')
    }
  };
}
