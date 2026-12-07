import type { ProviderEvidence } from '../data/providerProfileEvidence';

export function publicProviderEvidenceCoverage(evidence?: ProviderEvidence) {
  const equipment = evidence?.equipment ?? [];
  return {
    owned: equipment.filter(row => ['In service reported', 'Service agreement'].includes(row.status) &&
      row.owner && row.quantity !== undefined),
    acquisitions: [...new Set(equipment.flatMap(row => [
      row.lastPurchasedOn ? 'Purchase dated ' + row.lastPurchasedOn : '',
      row.paidOn ? 'Paid ' + row.paidOn : '',
      row.acquiredOn ? 'Acquired ' + row.acquiredOn : '',
    ].filter(Boolean)))],
    datedApprovals: [...new Set(equipment.flatMap(row => row.approvedOn ? [row.approvedOn] : []))],
    payerMix: Boolean(evidence?.payerMix?.length),
    denials: Boolean(evidence?.billingDenials?.length),
    namedPayers: [...new Set(evidence?.billingDenials?.flatMap(row => row.denialPayer ? [row.denialPayer] : []) ?? [])],
  };
}

export type EvidenceCoverageCounts = {
  listings: number;
  owned: number;
  acquisitions: number;
  payerMix: number;
  namedDenials: number;
  withEquipment: number;
  withFunding: number;
  withOperations: number;
  withQuality: number;
  withBilling: number;
  withContacts: number;
  withStations: number;
  withServiceAreas: number;
  withProcurement: number;
};

export type ProviderEvidenceFeed = {
  name: string;
  status: string;
  observedDate: string;
  connection: string;
  attribution: string;
};

export type EvidenceCoverageSnapshot = {
  schemaVersion: 2;
  source: 'Bundled source audit';
  snapshotDate: string;
  coverageScope: string;
  geography: {
    statesAndDistricts: number;
    countyEquivalents: number;
    countyEquivalentsWithListings: number;
    listingRowsWithCountyAssignment: number;
    listingRowsWithoutCountyAssignment: number;
  };
  directory: {
    listingRows: number;
    distinctNativeRecordIds: number;
    listingsBySource: Record<string, number>;
    evidenceMatchStatusCounts: Record<string, number>;
    listingsBySourceByState: Record<string, Record<string, number>>;
    listingsBySourceByCounty: Record<string, Record<string, number>>;
    evidenceMatchStatusByState: Record<string, Record<string, number>>;
    evidenceMatchStatusByCounty: Record<string, Record<string, number>>;
    operatingOrganizationDenominator: null;
    operatingOrganizationLimit: string;
  };
  stations: {
    departmentIdentities: number;
    stationIdentities: number;
    sourceCoordinates: number;
    independentlyVerifiedOperatingStations: number;
    verificationNote: string;
  };
  serviceAreas: {
    documentedRelationships: number;
    completeUniverseMeasured: false;
    note: string;
  };
  sourceInventory: {
    researchDate: string;
    entries: number;
    profileEvidenceIdentityKeys: number;
    attachedFactObservations: number;
    separationNote: string;
  };
  feeds: ProviderEvidenceFeed[];
  national: EvidenceCoverageCounts;
  byState: Record<string, EvidenceCoverageCounts>;
  byCounty: Record<string, EvidenceCoverageCounts>;
};
