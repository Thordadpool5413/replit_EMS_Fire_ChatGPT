import type { ProviderEvidence, ProviderEvidenceSource, ProviderFundingEvidence } from './providerProfileEvidence';

const rome = {
  label: 'Rome–Floyd Fire Department 2024 annual report, New Equipment', date: 'CY2024',
  url: 'https://embed-rech-01.dialog.cm/romefloydfiredepartment/docs/2024_annual_report',
} satisfies ProviderEvidenceSource;
const cambridge = {
  label: 'City of Cambridge Fire Department AED installation announcement', date: '2026-10-21',
  url: 'https://www.cambridgema.gov/cfd/news/detail?path=/sitecore/content/home/cfd/news/2026/10/cambridgeexpandsaccesstolifesavingaedsatparksandathleticfieldscitywide',
} satisfies ProviderEvidenceSource;
const wellesley = {
  label: 'Wellesley Fire Rescue AED installation release', date: '2026-05-21',
  url: 'https://wellesleyma.gov/DocumentCenter/View/51349/AEDs-at-Sprague-and-Hunnewell-Fields-news-release_WFD-FINAL',
} satisfies ProviderEvidenceSource;
const stuart = {
  label: 'City of Stuart weekly newsletter', date: '2024-07-26',
  url: 'https://www.stuartfl.gov/CivicSend/ViewMessage/message/236443',
} satisfies ProviderEvidenceSource;
const chicago = {
  label: 'Chicago vendor payment ledger, contract 243444', date: '2026-10-15',
  url: 'https://webapps1.chicago.gov/vcsearch/city/vendors/31286790H/contracts/243444/payments',
} satisfies ProviderEvidenceSource;
const paloAlto = {
  label: 'Palo Alto Fire Department annual report, p. 10', date: 'CY2024',
  url: 'https://www.paloalto.gov/files/content/public/v/24/departments/fire/fire-administration/calendar-year-2024.pdf',
} satisfies ProviderEvidenceSource;
const sarasota = {
  label: 'Sarasota County Fire Department cardiac care announcement', date: '2025-05-07',
  url: 'https://www.scgov.net/Home/Components/News/News/7682/6094',
} satisfies ProviderEvidenceSource;
const tamarac = {
  label: 'Tamarac Fire Rescue annual report, p. 18', date: 'CY2024',
  url: 'https://tamaracfirerescue.org/wp-content/uploads/2025/11/2024-Annual-Report.pdf',
} satisfies ProviderEvidenceSource;
const medicTransit = {
  label: 'HHS Departmental Appeals Board decision CR6832, background and findings', date: '2026',
  url: 'https://www.hhs.gov/about/agencies/dab/decisions/alj-decisions/2026/alj-cr6832/index.html',
} satisfies ProviderEvidenceSource;

export const chicagoDefibrillatorPayments: ProviderFundingEvidence[] = [{
  title: 'ZOLL defibrillator and AED contract payments in 2024', amount: 8666476.35,
  status: 'Reported expenditure', fiscalYear: 2024, purchasingVehicle: '243444',
  basis: 'The city ledger publishes the combined 2024 payment total for the Chicago Fire contract. The total covers the contract and does not break out individual model or unit quantities.',
  source: { ...chicago, date: 'CY2024' },
}, {
  title: 'ZOLL defibrillator and AED contract payment, October 15, 2026', amount: 3570,
  status: 'Reported expenditure', purchasingVehicle: '243444 · voucher PVCI26CI702389',
  basis: 'Dated city payment to ZOLL Medical Corp under the department contract. The voucher listing does not identify the delivered line item.',
  source: chicago,
}];

export const departmentPublishedReports: ProviderEvidence[] = [
  {
    registryKey: 'FDID:GA:05702', registryName: 'Rome Fire Department',
    equipment: [{
      category: 'aed', manufacturer: 'ZOLL', model: 'AED 3 BLS', quantity: 10,
      status: 'Purchase documented', lastPurchasedOn: '2024', owner: 'Rome–Floyd Fire Department', deployment: 'Frontline fire apparatus',
      details: 'The department reported buying 10 units in 2024 with grant funding. It credited the International Paper Foundation and Firehouse Subs Public Safety Foundation. The purchase count is for 2024.',
      source: rome,
    }],
  },
  {
    registryKey: 'FDID:MA:17049', registryName: 'Cambridge Fire Department',
    equipment: [{
      category: 'aed', quantity: 42, status: 'In service reported', owner: 'City of Cambridge',
      deployment: 'City parks and athletic fields',
      details: 'The city reported 42 newly installed public-access units and more than 90 indoor units in its buildings. Four further locations were planned. The 42 count describes the outdoor expansion.',
      source: cambridge,
    }],
  },
  {
    registryKey: 'FDID:MA:21317', registryName: 'Wellesley Fire Department',
    equipment: [{
      category: 'aed', quantity: 2, status: 'Purchase documented', maintainedBy: 'Wellesley Fire Department',
      deployment: 'Sprague Field house and Hunnewell Field bathroom building',
      details: 'The town confirmed that the fire, police, and health departments purchased the two public-access units and that they were installed by the report date. The release gives the installation sites and maintenance responsibility.',
      source: wellesley,
    }],
  },
  {
    registryKey: 'FDID:FL:42082', registryName: 'City of Stuart Fire Rescue',
    equipment: [{
      category: 'aed', status: 'Documented historically',
      deployment: 'Sailfish Park and Guy Davis Field',
      details: 'The city reported installation at both public-access locations by July 2024. The announcement identifies the locations. The current unit count, manufacturer, and purchase date remain unknown.',
      source: stuart,
    }],
  },
  {
    registryKey: 'FDID:CA:43060', registryName: 'City of Palo Alto Fire Department', combinedServices: true,
    quality: [{
      label: 'Return of spontaneous circulation (ROSC)', value: 25, format: 'percent', reportingPeriod: 'CY2024',
      context: 'The department reports 15 of 61 cardiac arrest patients achieved ROSC after high-performance CPR.',
      source: paloAlto,
    }],
  },
  {
    registryKey: 'FDID:FL:16072', registryName: 'Sarasota County Fire Department', combinedServices: true,
    quality: [
      { label: 'Bystander CPR', value: 46.5, format: 'percent', reportingPeriod: 'FY2024', source: sarasota },
      { label: 'Sustained heart rhythm restored', value: 32.6, format: 'percent', reportingPeriod: 'FY2024',
        context: 'Non-traumatic cardiac arrest patients. The release does not report the cohort size.', source: sarasota },
      { label: 'Overall survival to hospital discharge', value: 27.7, format: 'percent', reportingPeriod: 'FY2024',
        context: 'Overall cardiac arrest survival to hospital discharge as reported by the county. The release does not report the cohort size.', source: sarasota },
    ],
  },
  {
    registryKey: 'FDID:FL:10202', registryName: 'Tamarac Fire Rescue', combinedServices: true,
    quality: [{
      label: 'Out-of-hospital return of spontaneous circulation (ROSC)', value: 31, format: 'percent',
      reportingPeriod: 'CY2024', context: 'The annual report presents 31% ROSC alongside 62 Utstein cardiac arrests. It does not give the ROSC numerator.',
      source: tamarac,
    }],
  },
  {
    registryKey: 'NPI:1346361698', registryName: 'MEDIC TRANSIT EMS, INC.',
    billingDenials: [{
      label: 'Medicare denials upheld after appeal (targeted review)', value: 39, denialPayer: 'Medicare',
      reportingPeriod: 'April–June 2019 services, 2019 post-payment review',
      context: '39 of 67 claims in the targeted sample were upheld after appeal, or 58% of reviewed claims. This historical sample covers non-emergency ground ambulance claims.',
      source: medicTransit,
    }, {
      label: 'Medicare claims denied in targeted review', value: 16, denialPayer: 'Medicare',
      reportingPeriod: 'July–November 2021 services, 2022 post-payment review',
      context: 'All 16 claims in the post-payment review sample were denied. The decision reports no appeal of this sample.',
      source: medicTransit,
    }],
  },
];
