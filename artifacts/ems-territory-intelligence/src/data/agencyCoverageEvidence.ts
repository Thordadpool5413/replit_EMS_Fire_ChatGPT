import type { DepartmentMetric, ProviderEvidence, ProviderEvidenceSource } from './providerProfileEvidence';

const westPalmOutcomes = {
  label: 'West Palm Beach Fire Department · Annual Cardiac Arrest Survival Report',
  date: '2025',
  url: 'https://www.wpb.org/files/assets/city/v/1/fire-department/documents/annual-cardiac-arrest-survival-report-2025.pdf',
};
const streatorOutcomes = {
  label: 'Streator Fire Department · Annual Report',
  date: '2023',
  url: 'https://www.streatorfd.org/app/download/7250381091/SFD%2B2023%2BAnnual%2BReport.pdf',
};
const virginiaWinchester = {
  label: 'Winchester · adopted FY2025 capital budget, LifePak project',
  date: 'FY2025',
  url: 'https://www.winchesterva.gov/files/assets/public/v/1/finance/fy2025-obb-capital-budget.pdf',
};
const northHaysOperations = {
  label: 'North Hays EMS · Operations and fleet',
  date: 'Accessed Nov 28, 2026',
  url: 'https://www.northhayscountyesd1.gov/operations',
};
const northHays = {
  label: 'North Hays County ESD No. 1 · service and operations overview',
  date: 'Accessed Nov 28, 2026',
  url: 'https://www.northhayscountyesd1.gov/',
};

function percent(
  label: string, value: number, reportingPeriod: string, context: string, source: ProviderEvidenceSource,
  clinicalObservation: NonNullable<DepartmentMetric['clinicalObservation']>,
): DepartmentMetric {
  return { label, value, format: 'percent', reportingPeriod, context, source, clinicalObservation };
}

export const agencyCoverageEvidence: ProviderEvidence[] = [
  {
    registryKey: 'FDID:FL:06272', registryName: 'West Palm Beach Fire Department', combinedServices: true,
    quality: [
      percent('Survived to hospital discharge', 10.4, 'Calendar 2025', '17 of 164 non-traumatic cardiac arrests with attempted resuscitation.', westPalmOutcomes,
        {measureId: "wpb-2025-discharge", scope: "provider", kind: "outcome", reporter: "West Palm Beach Fire Department", cohort: "17 of 164 non-traumatic cardiac arrests with attempted resuscitation.", numerator: 17, denominator: 164}),
      percent('Utstein survival to discharge', 30.8, 'Calendar 2025', '4 of 13 bystander-witnessed cardiac arrests with an initially shockable rhythm.', westPalmOutcomes,
        {measureId: "wpb-2025-utstein", scope: "provider", kind: "outcome", reporter: "West Palm Beach Fire Department", cohort: "4 of 13 bystander-witnessed cardiac arrests with an initially shockable rhythm.", numerator: 4, denominator: 13}),
      percent('Utstein survival with bystander intervention', 37.5, 'Calendar 2025', '3 of 8 in the Utstein subset who received bystander CPR or AED use.', westPalmOutcomes,
        {measureId: "wpb-2025-intervention", scope: "provider", kind: "outcome", reporter: "West Palm Beach Fire Department", cohort: "3 of 8 in the Utstein subset who received bystander CPR or AED use.", numerator: 3, denominator: 8}),
      percent('Public AED use', 9.6, 'Calendar 2025', '5 of 52 eligible arrests in the department report. Measures bystander AED use.', westPalmOutcomes,
        {measureId: "wpb-2025-aed", scope: "provider", kind: "process", reporter: "West Palm Beach Fire Department", cohort: "5 of 52 eligible arrests in the department report. Measures bystander AED use.", numerator: 5, denominator: 52}),
      percent('Bystander CPR', 60.4, 'Calendar 2025', '64 of 106 eligible cases. The report excludes arrests witnessed by 911 responders and cases in nursing homes or healthcare facilities.', westPalmOutcomes,
        {measureId: "wpb-2025-cpr", scope: "provider", kind: "process", reporter: "West Palm Beach Fire Department", cohort: "64 of 106 eligible cases. The report excludes arrests witnessed by 911 responders and cases in nursing homes or healthcare facilities.", numerator: 64, denominator: 106}),
    ],
  },
  {
    registryKey: 'FDID:IL:LB331', registryName: 'Streator Fire Department',
    quality: [
      percent('Return of circulation within the city', 61.9, 'Calendar 2023', '13 of 21 cardiac arrest cases within Streator after the department’s inclusion and exclusion criteria.', streatorOutcomes,
        {measureId: "streator-2023-city-rosc", scope: "provider", kind: "outcome", reporter: "Streator Fire Department", cohort: "13 of 21 cardiac arrest cases within Streator after the department’s inclusion and exclusion criteria.", numerator: 13, denominator: 21}),
      { label: 'Neurologically intact discharges within the city', value: 3, reportingPeriod: 'Calendar 2023', context: 'Three of 21 eligible cardiac arrests in the city cohort. This is the city subset of the department report.', source: streatorOutcomes,
        clinicalObservation: {measureId: "streator-2023-city-neurologic", scope: "provider", kind: "outcome", reporter: "Streator Fire Department", cohort: "Eligible cardiac arrests within Streator city only", numerator: 3, denominator: 21} },
    ],
  },
  {
    registryKey: 'FDID:VA:84000', registryName: 'Winchester Fire & Rescue',
    equipment: [{ category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK 15', status: 'Purchase documented',
      lastPurchasedOn: '2015', details: 'Capital project documentation reports that the department purchased this generation of cardiac monitors in 2015 and later proposed replacement.', source: virginiaWinchester }],
  },
  {
    registryKey: 'TX-DSHS:license:1001118', registryName: 'NORTH HAYS EMS',
    operations: [
      { label: 'Units in service', value: 4, source: northHaysOperations },
      { label: 'Reserve units', value: 2, source: northHaysOperations },
      { label: 'Units in production', value: 1, source: northHaysOperations },
      { label: 'Emergency calls', value: 2990, reportingPeriod: 'Calendar 2025', source: northHaysOperations },
      { label: 'Emergency calls', value: 2799, reportingPeriod: 'Calendar 2024', source: northHaysOperations },
    ],
    serviceAreas: [{ countyFips: '48209', city: 'Dripping Springs', source: northHays }],
  },
];
