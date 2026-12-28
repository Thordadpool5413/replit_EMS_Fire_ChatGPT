/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type AgencyType = 
  | 'Career Fire Department'
  | 'Volunteer / Combination Fire'
  | 'Municipal 3rd Service EMS'
  | 'County 3rd Service EMS'
  | 'Public Utility Model EMS'
  | 'Private Ground Ambulance'
  | 'Hospital-Based EMS'
  | string;

export type PriorityTier = 
  | 'Critical Opportunity'
  | 'High Value'
  | 'Mid-Term Pipeline'
  | 'Maintained Account';

export type LeadStage = 
  | 'Target Lead'
  | 'Contacted / Intro'
  | 'Demo Scheduled'
  | 'Clinical Evaluation Trial'
  | 'Executive Presentation'
  | 'RFP / Quoting'
  | 'Contract Won'
  | 'Displaced / Closed';

export type ZollProductLine = 
  | 'X Series Advanced'
  | 'AutoPulse Resuscitation System'
  | 'ZOLL AED 3 & Public Access Defibrillators'
  | 'Z Vent Transport Ventilator'
  | 'ZOLL Respond & CAD'
  | 'ZOLL RescueNet ePCR'
  | 'ZOLL Billing / AR Boost';

export interface KeyContact {
  id: string;
  name: string;
  title: string;
  role: 'Fire Chief' | 'EMS Chief' | 'Medical Director' | 'Logistics / Fleet Captain' | 'City / Purchasing Manager' | 'Executive Director' | 'Operations Director' | string;
  email: string; // Empty string if individual email is not publicly listed
  phone: string;
  officialWebsite?: string;
  headquartersAddress?: string;
  isVerifiedOfficial?: boolean;
  verificationSource?: string;
  notes?: string;
}

export interface FieldNote {
  id: string;
  date: string;
  repName: string;
  meetingType: 'Standalone task' | 'On-Site Station Visit' | 'Virtual Demo' | 'Phone Call' | 'RFP Review' | 'Ride-Along';
  notes: string;
  nextAction: string;
  dueDate: string;
  followUpStatus?: 'open' | 'completed';
  followUpUpdatedAt?: string;
  taskOnly?: boolean;
  owner?: string;
  priority?: 'low' | 'normal' | 'high';
  history?: Array<{ id: string; at: string; before: Record<string, unknown>; after: Record<string, unknown> }>;

}


export interface ScoreBreakdown {
  clinicalAcuityPts: number; // Weighted score contribution
  fleetObsolescencePts: number; // Weighted score contribution
  cmsFinancialPts: number; // Deprecated; local claim-denial inputs are excluded from PulseIQ.
  demographicVulnerabilityPts: number; // Deprecated; not part of the active score.
  budgetGrantReadinessPts: number; // Weighted score contribution
  softwareWhitespacePts?: number; // Weighted score contribution
}

export interface CountyCityRecord {
  name: string;
  zipCode: string;
  latitude: number;
  longitude: number;
  isCountySeat: boolean;
}

export type CountyFigureSourceKey =
  | 'population'
  | 'averageTransportMinutes'
  | 'annualCardiacArrestIncidents'
  | 'annualEmergencyTransports'
  | 'seniorPopPct'
  | 'medianIncome'
  | 'povertyRatePct'
  | 'primaryCathLabDistanceMiles';

export interface CountyFigureSourceMetadata {
  source?: string;
  sourceUrl?: string;
  vintage?: string;
  scope?: string;
  reportingPeriod?: string;
}

export interface CountyHealthRecord {
  countyFips: string;
  stateFips?: string;
  countyName: string;
  rawName?: string;
  aliases?: string[];
  geographyVintage?: string;
  stateCode: string;
  stateName: string;
  countySeat: string;
  centroidLat?: number;
  centroidLng?: number;
  bbox?: [number, number, number, number];
  landAreaSqMiles?: number;
  population: number | null;
  seniorPopPct: number | null;
  medianIncome: number | null;
  povertyRatePct: number | null;
  annualEmergencyTransports: number | null;
  annualCardiacArrestIncidents: number | null;
  averageTransportMinutes: number | null;
  /** Per-figure provenance; absent metadata must be shown as unavailable, not inferred. */
  figureSources?: Partial<Record<CountyFigureSourceKey, CountyFigureSourceMetadata>>;
  /** Census ACS demographics are the published county figures. Unsourced operational counts stay null. */
  acsCountyContext?: {
    countyFips?: string;
    population: number | null;
    population65Plus: number | null;
    povertyUniverse: number | null;
    populationBelowPoverty: number | null;
    medianHouseholdIncome: number | null;
  } | null;
  primaryCathLabDistanceMiles: number | null;
  activeEmsAgencies: number | null;
  primaryZipCodes: string[];
  cities?: string[];
  cityRecords?: CountyCityRecord[];
  /** County-level Medicare denial values only; never populate from ZIP or state averages. */
  medicareDenialRatePct?: number;
  medicareDeniedClaimCount?: number;
  /** Same finalized ambulance-claim population and reporting period for both counts. */
  medicareAdjudicatedClaimCount?: number;
  medicareDenialClaimScope?: string;
  medicareDenialDefinition?: string;
  medicareDenialReportingPeriod?: string;
  medicareDenialSource?: string;
  medicareDenialSourceUrl?: string;
}

export type GeographicLevel =
  | 'national'
  | 'state'
  | 'county'
  | 'place'
  | 'zip'
  | 'tract'
  | 'service-area'
  | 'station'
  | 'agency';

export type GeographicRelationship =
  | 'located-at'
  | 'headquartered-in'
  | 'serves'
  | 'operates-station-in'
  | 'candidate-match';

export interface AgencyGeographicLink {
  relationship: GeographicRelationship;
  level: GeographicLevel;
  label: string;
  /** Native identifier from the geography source, not an app-generated ID. */
  sourceGeographyId?: string;
  sourceName?: string;
  sourceUrl?: string;
  geographyVintage?: string;
  matchBasis: 'source-id' | 'user-confirmed' | 'name-state-candidate' | 'display-label';
  reportingPeriod?: string;
}

export interface GisAndDemographics {
  populationDensityPerSqMile: number;
  medianHouseholdIncome: number;
  seniorPopulationPct: number; // percentage age 65+
  povertyRate: number; // percentage
  avgTransportTimeMinutes: number; // average EMS drive time to receiving facility
  distanceToNearestCathLabMiles: number; // distance to STEMI PCI Cath Lab
  traumaCenterLevel: 'Level 1 Trauma' | 'Level 2 Trauma' | 'Level 3 / Critical Access' | 'Not source-verified';
  publicAccessAedDeficitPct: number; // unmet public access AED need in schools, municipal buildings, parks
  highRiseBuildingDensity: 'High' | 'Moderate' | 'Low';
  annualTraumaIncidents: number;
  fiscalBudgetCycleQuarter: 'Q1 (Jan-Mar)' | 'Q2 (Apr-Jun)' | 'Q3 (Jul-Sep)' | 'Q4 (Oct-Dec)';
  territoryClusterId: string;
  territoryClusterName: string;
  primaryReceivingHospital?: string;
  annualHospitalDestinationTransports?: number;
  avgTransportDistanceToTraumaMiles?: number;
  estimatedTransportLatencyMinutes?: number;
}

export interface ClinicalQualityMetrics {
  // NEMSQA Standard Measures
  nemsqaStemi12LeadAcquisitionPct: number; // Cardiac-01: 12-lead acquired <= 10 mins (benchmark: 85%)
  nemsqaChestCompressionFractionPct: number; // CCF fraction of CPR time compressions active (benchmark: 78%)
  nemsqaEtco2VentilationCompliancePct: number; // ETCO2 maintained between 35-45 mmHg without hyperventilation (benchmark: 64%)
  nemsqaPediatricRespiratorySupportPct: number; // Pediatrics-01 (benchmark: 72%)
  nemsqaStrokeLkwDocumentedPct: number; // Stroke-01: Last Known Well (benchmark: 80%)
  nemsqaPainManagementEffectivePct: number; // Trauma-01: Pain documented & addressed (benchmark: 75%)
  
  // Neurological Outcome Metrics (CARES Registry)
  caresGoodNeurologicalSurvivalPct: number; // Cerebral Performance Category CPC 1 or 2 at discharge
  ahaMissionLifelineTier: 'Gold Plus' | 'Gold' | 'Silver' | 'Bronze' | 'Not Recognized / Gap';
  
  // Cost & Underpayment Analytics
  gadcsCostToChargeRatio: number; // CMS GADCS cost-to-charge ratio (e.g. 0.68)
  commercialUnderpaymentPerTrip: number; // Dollar gap between billed and allowed commercial payment
}

export interface CompetitorContractExpiry {
  vendor: 'Stryker ProCare' | 'Philips Master Service' | 'Medtronic Legacy' | 'Philips Legacy' | 'Third-Party ISO' | string;
  contractEndDate: string; // e.g. '2027-01-31'
  renewalWindowDays: number;
  annualServiceCostPerUnit: number;
  status: 'Expiring Soon (90 Days)' | 'Active Term' | 'Active' | 'Month-to-Month / Lapsed' | string;
  actionRecommendation: string;
  isVerifiedContract?: boolean;
  contractNumber?: string;
  contractSourceDoc?: string;
}

/** A written agency-specific offer, never a competitive-intelligence benchmark. */
export interface DocumentedTradeInOffer {
  id: string;
  kind: 'cash-buyback' | 'vendor-credit';
  provider: string;
  eligibleDevice?: string;
  offerDate?: string;
  expiryDate?: string;
  conditions?: string;
  perUnitValue?: number | null;
  eligibleQuantity?: number | null;
  /** Explicit currency code; missing currency must not imply USD. */
  currency?: string;
  sourceName?: string;
  sourceUrl?: string;
}

export interface Agency {
  /** Public, source-native identity stored with the account; separate from browser-local reviews. */
  registryIdentity?: import('../services/registryAccountLink').RegistryIdentity;
  /** Read-only transport projection; the API always derives this, never a review history. */
  publicRegistryLinks?: import('../../../../shared/registryIdentity.mjs').PublicRegistryLinks;
  sourceCountyName?: string;
  sourceCountyFips?: string;
  countyLocationBasis?: 'canonical-name' | 'town-crosswalk' | 'user-confirmed';
  countyAssignmentReviewedAt?: string;
  /** Derived UI overlay metadata; imported data remains unchanged. */
  _factReviews?: import('../services/factReviewStore').FactReviewEntry[];
  _reviewOriginalValues?: Record<string, string>;
  /** Private, editor-maintained profile data; never part of public directory projections. */
  workspaceProfile?: import('../services/tmProfile').TmProfileData;
  /** Server-stamped append-only review history for workspaceProfile fields. */
  _tmProfileEvents?: import('../services/tmProfile').TmProfileEvent[];
  documentedTradeInOffers?: DocumentedTradeInOffer[];
  id: string;
  name: string;
  fdid: string; // Fire Dept Identification or State EMS ID
  agencyType: AgencyType;
  jurisdictionLevel: 'Local' | 'County' | 'State' | 'National Benchmark';
  
  // Location
  state: string;
  stateCode: string;
  county: string;
  city: string;
  zipCode: string;
  address: string;
  latitude: number;
  longitude: number;
  /** Optional source-native identifiers; never infer these from a name or point alone. */
  stateFips?: string;
  countyFips?: string;
  placeGeoid?: string;
  tractGeoid?: string;
  /** Explicitly confirmed service-area geography IDs; each should also have its source attached in geographicLinks. */
  serviceAreaGeographyIds?: string[];
  geographicLinks?: AgencyGeographicLink[];

  // Operational metrics (NEMSIS & USFA)
  populationServed: number;
  responseAreaSqMiles: number;
  stationsCount: number;
  totalAmbulances: number;
  totalFireEngines: number;
  totalEMSStaff: number;
  annualCallVolume: number;
  annual911Transports: number;
  frontlineRescueUnitCount?: number;
  responseUnitCount?: number;
  annualCardiacArrestCalls: number; // Out-of-Hospital Cardiac Arrest (OHCA)
  bystanderCPRRate: number; // percentage
  utsteinSurvivalRate: number; // percentage survival to hospital discharge (CARES)

  // GIS & Public Health Statistics
  gisData: GisAndDemographics;

  // Clinical Quality & Regulatory Measures (NEMSQA, AHA, CARES)
  qualityMetrics: ClinicalQualityMetrics & {
    isCaresVerified?: boolean;
    isNemsqaVerified?: boolean;
    caresSubmissionId?: string;
  };

  // Competitive Service Contract Expiration Timeline
  competitorContract: CompetitorContractExpiry;

  // CMS & Health Insurance Reimbursement Data
  cmsData: {
    medicareBilledAnnual: number;
    medicareAllowedAnnual: number;
    claimDenialRate?: number | null; // County/provider rate only when supported by a direct source
    medicareDeniedClaimCount?: number;
    medicareAdjudicatedClaimCount?: number;
    medicareDeniedAmountAnnual?: number;
    medicareDenialClaimScope?: string;
    medicareDenialDefinition?: string;
    medicareDenialReportingPeriod?: string;
    medicareDenialSource?: string;
    medicareDenialSourceUrl?: string;
    topDenialReason?: string;
    topDenialReasonCode?: string;
    medicaidBilledAnnual: number;
    commercialPayerMixPct: number;
    medicarePayerPct?: number;
    medicaidPayerPct?: number;
    selfPayPayerPct?: number;
    gadcsReportingStatus: 'Selected - In Progress' | 'Compliant' | 'Pending Audit' | 'Exempt';
    estimatedRecoverableRevenue: number | null;
    medicareClaimsVolume?: number;
    totalMedicareBilled?: number;
    avgMedicarePaymentPerRun?: number;
    avgBlsPaymentPerRun?: number;
    isVerifiedCmsClaims?: boolean;
    cmsClaimPufYear?: string;
    cmsPufReportingPeriod?: string;
    payerMix?: {
      medicare: number;
      medicaid: number;
      commercial: number;
      selfPay: number;
    };
    primaryPayerMix?: string;
  };

  // Installed Equipment Fleet (Competitive Intel)
  installedFleet: {
    /** Independent AED inventory; optional until sourced, never copied from the monitor fleet. */
    aedBrand?: string;
    aedUnitsCount?: number;
    defibBrand: string; // 'Stryker LIFEPAK 15', 'Philips MRx', 'ZOLL X Series', etc.
    defibUnitsCount: number;
    defibAgeYears: number;
    defibWarrantyStatus: 'Expired' | 'Active' | 'Third-Party' | 'Out of Warranty' | string;
    mechanicalCPR: string; // 'Stryker LUCAS 3', 'None / Manual Only', 'ZOLL AutoPulse'
    cprUnitsCount: number;
    transportVentilator: string; // 'None / Bag-Valve-Mask Only', 'Hamilton T1', 'ZOLL Z Vent', 'Legacy Impact'
    ventUnitsCount: number;
    epcrCadSoftware: string; // 'ImageTrend Elite', 'ESO Solutions', 'ZOLL RescueNet', 'Paper'
    dispatchCadVendor?: string; // 'CentralSquare Enterprise CAD', 'Motorola PremierOne CAD', 'Hexagon OnCall', 'Tyler New World'
    billingSoftware: string; // 'Digitech', 'In-House Municipal', 'ZOLL Billing', 'Optum'
    alsMonitorsCount?: number;
    blsDefibsCount?: number;
    isVerifiedEquipment?: boolean;
    procurementResolutionId?: string;
    procurementSourceDoc?: string;
    capitalAssetLedgerId?: string;
    isVerifiedWarranty?: boolean;
    warrantyContractDoc?: string;
  };

  // Public Grants & Budget
  grantStatus: {
    afgAwarded: boolean;
    afgAwardAmount: number;
    afgFiscalYear: number;
    afgPurpose: string;
    afgAwardNumber?: string;
    saferGrantActive: boolean;
    fiscalYearEndMonth: string; // e.g. "September", "December", "June"
  };

  // ZOLL Predictive Analytics & CRM Intelligence
  zollOpportunity: {
    pulseIqScore: number; // 0 to 100
    priorityTier: PriorityTier;
    primaryTargetProduct: ZollProductLine;
    recommendedBundle: string[];
    projectedPipelineValue: number;
    clinicalBenefitNarrative: string;
    financialRoiNarrative: string;
    scoreRationale: string; // Detailed business analyst justification
    scoreBreakdown: ScoreBreakdown;
    salesStage: LeadStage;
    probabilityPct: number;
    estimatedDealValue?: number;
  };
  /** Inputs and assumptions attached to generated pipeline-value estimates. */
  planningValueModel?: {
    modelId: 'national_provider_population_proxy_v1' | 'territory_county_population_proxy_v1';
    populationInput: number;
    populationBasis: 'provider_population_proxy' | 'county_population_proxy';
    populationPerModeledUnit: number;
    minimumModeledUnits: number;
    dollarsPerModeledUnit: number;
    period: string | null;
  };

  keyContacts: KeyContact[];
  fieldNotes: FieldNote[];
  followUpTasks?: FieldNote[];
  alternateNames?: string[];
  lastContactDate: string;
  isBookmarked: boolean;
  inDayRoute: boolean;

  // Optional telemetry, verification, and fleet synchronization properties
  providerCategory?: 'FIRE' | 'EMS' | string;
  stateLicenseNumber?: string;
  stateLicenseType?: string;
  stateLicenseExpiration?: string;
  isFdidVerified?: boolean;
  isOperationalDataVerified?: boolean;
  npiNumber?: string;
  taxonomyCode?: string;
  taxonomyDescription?: string;
  nppesOfficialName?: string;
  nppesOfficialTitle?: string;
  nppesLastUpdated?: string;
  nppesRegistryUrl?: string;
  usfaRegistryUrl?: string;
  liveFemaAwards?: Array<{
    awardNumber: string;
    grantee: string;
    programActivity: string;
    federalShareAwarded: number;
    awardDate: string;
    programYear: number;
  }>;
  headquartersPhone?: string;
  officialWebsite?: string;
  googleMapsUri?: string;
  mapSearchUri?: string;
  verificationSource?: 'Federal CMS NPI Registry' | 'USFA & Municipal Registry' | 'Google Maps Verified' | 'Replit Backend Synced' | string;
  isVerifiedRecord?: boolean;
  lastVerifiedAt?: string;
  verificationAttempt?: {
    timestamp: string;
    outcome: string;
    status: string;
    details?: string;
  };
  budgetCycleEndMonth?: string;
  _syncedAt?: string;
  _updatedAt?: string;
  _revision?: number;
  isCloudPersisted?: boolean;
  dataProvenanceTier?: 'replit_backend_synced' | 'live_federal_registry' | 'public_federal_baseline' | 'generated_prospect';
  operatingRelationship?: 'DIRECT_OPERATING_AGENCY' | 'PARENT_MUNICIPALITY' | 'CONTRACTED_PROVIDER' | 'UNRELATED_ENTITY' | 'UNRESOLVED' | string;
  operatingRelationshipSummary?: string;
  registryEntityConfirmed?: boolean;
  /**
   * A fact is considered source-verified only when an individual evidence record
   * is attached to that fact. Agency identity verification never verifies
   * operational, clinical, fleet, hospital, contract, or leadership fields.
   */
  factEvidence?: Partial<Record<AgencyFactEvidenceKey, AgencyFactEvidence>>;
  /** User-decided public-source matches. These are local review records, not proof of operations. */
  sourceRecordAssociations?: AgencySourceRecordAssociation[];
  /** Source-backed values entered for this agency without overwriting the modeled baseline. */
  sourceFacts?: AgencySourceFact[];

  // Granular Apparatus Vehicle Fleet Breakdown
  apparatusFleet?: {
    alsAmbulances: number;
    blsAmbulances: number;
    fireEngines: number;
    ladderTrucks: number;
    heavyRescueUnits: number;
    commandVehicles: number;
    totalActiveUnits: number;
    avgVehicleAgeYears: number;
    replacementCycleYears: number;
  };

  // Hospital Trauma & STEMI PCI Cath Lab Transport Logistics
  hospitalLogistics?: {
    primaryTraumaHospital: string;
    traumaLevel: string;
    distanceToTraumaMiles: number;
    transportTimeMinutes: number;
    primaryCathLabHospital: string;
    cathLabDistanceMiles: number;
    cathLabTransportMinutes: number;
    annualEdTransports: number;
    avgEdOffloadLatencyMinutes: number;
  };

  // Multi-Year FEMA AFG & SAFER Federal Grant History
  femaGrantHistory?: Array<{
    fiscalYear: number;
    programName: string;
    purpose: string;
    awardAmount: number;
    localMatchAmount: number | null;
    federalSharePct: number | null;
    status: 'Awarded & Disbursed' | 'Awarded - Active Spending' | 'Application Pending' | 'Eligible' | 'Award recorded — disbursement not reported';
    applicationRound?: string;
  }>;

  clinical?: {
    annualCardiacArrestCalls: number;
    utsteinSurvivalRate: number;
    nationalBenchmarkSurvivalRate: number;
    avgEdTurnaroundMinutes: number;
    primaryReceivingHospitals: string[];
  };
  fleet?: {
    alsAmbulances: number;
    blsAmbulances: number;
    fireEngines: number;
    ladderTrucks: number;
    totalStations: number;
    currentDefibVendor: string;
    defibFleetAgeYears: number;
    currentCprDevice: string;
    currentVentilator: string;
    currentEpcrVendor: string;
    currentCadVendor: string;
    contractExpirationDate: string;
  };
  afgGrants?: Array<{
    grantYear: number;
    program: string;
    purpose: string;
    awardDate: string;
    status: string;
    awardAmount: number;
  }>;
}

export type AgencyFactEvidenceKey =
  | 'providerAddress'
  | 'departmentRegistry'
  | 'agencyLeadership'
  | 'decisionMakers'
  | 'frontlineApparatusStations'
  | 'annualEmergencyVolume'
  | 'apparatusBreakdown'
  | 'receivingHospitalStemi'
  | 'aedFleet'
  | 'defibrillatorBiomedicalFleet'
  | 'maintenanceContracts'
  | 'communicationsSystems'
  | 'equipmentSuppliers'
  | 'verifiedHardware'
  | 'operationalVolumeContracts'
  | 'clinicalOutcomes'
  | 'cmsClaims'
  | 'federalGrant'
  | 'stationCount'
  | 'frontlineRescueUnits'
  | 'annualCallsReceived'
  | 'epcrSystem'
  | 'billingSoftware'
  | 'monitorModelTransition'
  | 'serviceArea';

export interface AgencyFactEvidence {
  /** True only after a reviewer checks that this source supports this exact fact. */
  reviewed: boolean;
  sourceKind?: 'link' | 'api' | 'mcp' | 'dataset' | 'logic' | 'manual';
  sourceName: string;
  sourceUrl?: string;
  sourceRecordId: string;
  reviewedAt?: string;
  reportingPeriod?: string;
  geographicLevel?: GeographicLevel;
  geographicId?: string;
  geographicRelationship?: GeographicRelationship;
  geographicMatchBasis?: AgencyGeographicLink['matchBasis'];
  note?: string;
}

export interface AgencySourceRecordAssociation {
  id: string;
  sourceName: string;
  sourceRecordId: string;
  sourceUrl: string;
  decision: 'confirmed' | 'rejected';
  matchBasis: string;
  sourceDate?: string | null;
  retrievedAt: string;
  decidedAt: string;
  sourceFields: Record<string, unknown>;
}

export type AgencySourceFactBasis =
  | 'source-reported'
  | 'user-entered'
  | 'calculated';

export interface AgencySourceFact {
  /** Explicit document semantics; generic source facts never imply installed equipment or open procurement. */
  intelligence?: import('../services/documentedIntelligence').IntelligenceMetadata;
  id: string;
  fieldKey: AgencyFactEvidenceKey;
  value: string;
  unit?: string;
  sourceName: string;
  sourceRecordId: string;
  sourceUrl?: string;
  reportingPeriod?: string;
  effectivePeriod?: string;
  geographicLevel: GeographicLevel;
  geographicId: string;
  geographicRelationship?: GeographicRelationship;
  basis: AgencySourceFactBasis;
  note?: string;
  correction?: AgencySourceFactCorrection;
  enteredAt: string;
}

export interface AgencySourceFactCorrection {
  profileFieldLabel?: string;
  previousValue: string;
  previousUnit?: string;
  previousSourceName?: string;
  previousSourceRecordId?: string;
  previousSourceUrl?: string;
  previousReportingPeriod?: string;
  previousEffectivePeriod?: string;
  previousGeographicLevel?: GeographicLevel;
  previousGeographicId?: string;
  previousGeographicRelationship?: GeographicRelationship;
  previousBasis?: AgencySourceFactBasis;
  previousFactId?: string;
  capturedAt: string;
}

export interface TerritoryCluster {
  id: string;
  name: string;
  states: string[];
  description: string;
  primaryClinicalDrivers: string;
  bestFitProducts: ZollProductLine[];
  totalPipelineValue: number;
  averageSurvivalRate: number;
  averageTransportMinutes: number;
  highPriorityAgencyCount: number;
}

export interface SyncOutboxItem {
  id: string;
  timestamp: string;
  agencyId: string;
  agencyName: string;
  actionType: 'CREATE_FOLLOW_UP' | 'UPDATE_FOLLOW_UP' | 'UPDATE_STAGE' | 'ADD_FIELD_NOTE' | 'TOGGLE_ROUTE' | 'UPDATE_CONTACT' | 'AGENCY_PATCH' | 'CREATE_AGENCY' | 'FACT_REVIEW';
  error?: string;
  syncedRevision?: number;
  payload: any;
  status: 'PENDING' | 'SYNCED' | 'FAILED' | 'LOCAL_ONLY';
}

export type UserRole = 'EMS' | 'Fire' | 'Territory';

export interface PredictiveWeights {
  fleetAgeWeight: number; // e.g. 25
  cmsDenialWeight: number; // e.g. 25
  cardiacVolumeWeight: number; // e.g. 20
  grantAwardWeight: number; // e.g. 15
  softwareWhitespaceWeight: number; // e.g. 15
}
