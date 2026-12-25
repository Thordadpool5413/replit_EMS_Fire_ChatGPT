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
  status: 'Reported expenditure', transactionId: 'chicago-243444', purchasingVehicle: '243444',
  basis: 'The City payment page publishes a summarized 2024 payment total for the Chicago Fire Department under contract 243444. This is contract-level payment, not a delivered-product or unit-quantity record.',
  source: { ...chicago, date: 'CY2024' },
}, {
  title: 'ZOLL defibrillator and AED contract payments in 2025', amount: 315912.56,
  status: 'Reported expenditure', transactionId: 'chicago-243444', purchasingVehicle: '243444 · 30 payment entries',
  basis: 'Sum of 30 dated City payment entries under contract 243444 for Chicago Fire Department and ZOLL Medical Corp. The records document payments but do not identify delivered products or quantities.',
  source: { ...chicago, date: 'CY2025' },
}, {
  title: 'ZOLL defibrillator and AED contract payments through October 15, 2026', amount: 416809.49,
  status: 'Reported expenditure', transactionId: 'chicago-243444', purchasingVehicle: '243444 · 13 payment entries',
  basis: 'Sum of 13 dated City payment entries through 2026-10-15. This includes voucher PVCI26CI702389 for $3,570, previously shown separately; it is not an additional amount. Together with the 2024 and 2025 observations, the retrieved records total $9,399,198.40. These are contract-level payments, not a certified remaining contract balance; the City dataset does not identify delivered products or quantities.',
  source: { ...chicago, date: 'through 2026-10-15' },
}];

const maynard = {
  label: 'Maynard Fire Department AED installation announcement', date: '2025-10-09',
  url: 'https://maynardfd.com/2025/10/09/maynard-fire-announces-five-new-aeds-officially-installed-in-town-thanks-to-local-girl-scout/',
} satisfies ProviderEvidenceSource;
// Original municipal agenda finance memo, distinct from the subsequent adopted resolution.
const dearbornMonitorProposal = {
  label: 'Dearborn council agenda item 18, January 5 finance memo, PDF page 19', date: '2026-01-27',
  url: 'https://dearborn.gov/sites/default/files/2026-01/Jan.%2027%2C%202026%20-%20Council%20Meeting%20Agenda.pdf#page=19',
} satisfies ProviderEvidenceSource;
const dearbornMonitorApproval = {
  label: 'Dearborn City Council · adopted resolution 1-47-26', date: '2026-01-27',
  url: 'https://dearborn.gov/sites/default/files/2026-01/Jan.%2027%2C%202026%20-%20Council%20Meeting%20Minutes.pdf#page=12',
} satisfies ProviderEvidenceSource;
const shakerMonitorApproval = {
  label: 'Shaker Heights City Council · enacted ordinance 26-39', date: '2026-04-27',
  url: 'https://www.shakerheightsoh.gov/AgendaCenter/ViewFile/Minutes/_04272026-1622#page=2',
} satisfies ProviderEvidenceSource;
const elPasoMonitorApproval = {
  label: 'El Paso City Council · item 25, purchase reference 2023-0033', date: '2023-01-18',
  url: 'https://elpasotexas.legistar.com/View.ashx?G=2431E662-8524-4328-8249-389E26A066A2&GUID=C2EFB04D-6E5D-4E20-94BF-35C542DCCE9D&ID=1073351&M=M#page=59',
} satisfies ProviderEvidenceSource;
const elPasoMonitorPackage = {
  label: 'El Paso Fire Department · staff package for council file 23-59', date: '2023-01-18',
  url: 'https://elpasotexas.legistar.com/View.ashx?G=2431E662-8524-4328-8249-389E26A066A2&GUID=CB198ECE-5C64-4213-95A6-A464C84A4E09&ID=11571181&M=F#page=1',
} satisfies ProviderEvidenceSource;
const sharon = {
  label: 'Town of Sharon AED installation announcement', date: '2026-08-04',
  url: 'https://sharonma.gov/m/newsflash/Home/Detail/144',
} satisfies ProviderEvidenceSource;
const district = {
  label: 'DC Fire and EMS FY25–26 oversight response, pp. 24–25', date: 'FY2025',
  url: 'https://dccouncil.gov/wp-content/uploads/2026/03/FEMS-FY25-26-Oversight-Pre-Hearing-RESPONSES.pdf',
} satisfies ProviderEvidenceSource;
const stateGrant = {
  label: 'Florida Health 2026 State EMS Matching Grant Awards, published in Baker County packet', date: '2026-02-17',
  url: 'https://www.bakercountyfl.org/board/agenda/CountyCommission_2172026_1.pdf',
} satisfies ProviderEvidenceSource;
const devine = {
  label: 'HHS Departmental Appeals Board decision 3159, claims review findings', date: '2024-10-31',
  url: 'https://www.hhs.gov/about/agencies/dab/decisions/board-decisions/2024/board-dab-3159/index.html',
} satisfies ProviderEvidenceSource;

const nowthen = {
  label: 'Nowthen City Council payment register, reference 2103432', date: '2021-10-05',
  url: 'https://www.cityofnowthen.gov/media/1906',
} satisfies ProviderEvidenceSource;
const delano = {
  label: 'Delano Fire Department invoice distribution report, fund 704', date: '2025-06-03',
  url: 'https://www.delanomn.gov/DocumentCenter/View/5463/10A1---CLAIMS-LISTING-FOR-JUNE-3-2025-PDF?bidId=',
} satisfies ProviderEvidenceSource;
const quincy = {
  label: 'Quincy City Council minutes, AED replacement resolution', date: '2022-09-12',
  url: 'https://www.quincyil.gov/files/assets/city/v/1/city-council-archive/2022/minutes/2022-09-12council-minutes.pdf',
} satisfies ProviderEvidenceSource;

const salemSpecializedResponse = {
  label: 'Salem Fire and EMS official emergency medical services page',
  date: 'Undated page; observed 2026-12-09',
  url: 'https://www.salemva.gov/229/Emergency-Medical-Services',
} satisfies ProviderEvidenceSource;

export const departmentPublishedReports: ProviderEvidence[] = [
  {
    registryKey: 'FDID:VA:77500', registryName: 'Salem Fire & EMS Department',
    equipment: [
      {
        category: 'cpr', model: 'LUCAS 2', status: 'Documented historically',
        details: 'The undated department page identifies the LUCAS 2 among the specialized equipment carried by the EMS Captain response vehicle, Fire Medic 1. The source does not establish an inventory count, acquisition date, legal owner, replacement schedule or verified present deployment.',
        assetContext: {scope:'response-fleet',quantityBasis:'unresolved',allocations:[{kind:'apparatus',label:'Fire Medic 1'}]},
        source: salemSpecializedResponse,
      },
      {
        category: 'ventilator', brand: 'ZOLL', status: 'Documented historically',
        details: 'The undated department page identifies a ZOLL ventilator on Fire Medic 1. Specific model, acquisition date, legal owner, fleet quantity and present operational status are not verified; no replacement or purchase opportunity is inferred.',
        assetContext: {scope:'response-fleet',quantityBasis:'unresolved',allocations:[{kind:'apparatus',label:'Fire Medic 1'}]},
        source: salemSpecializedResponse,
      },
    ],
  },
  {
    registryKey: 'FDID:TX:GB803', registryName: 'El Paso Fire Department',
    equipment: [{
      category: 'monitor', manufacturer: 'ZOLL', model: 'X Series', quantity: 8,
      supplier: 'Zoll Medical Corporation', status: 'Purchase approved', approvedOn: elPasoMonitorApproval.date,
      details: 'The Fire Department staff package specifies eight additional monitor defibrillators with accessories, warranty and service. Council approved the matching purchase authorization under reference 2023-0033.',
      source: elPasoMonitorPackage,
    }],
    procurement: [{
      evidenceId: 'el-paso-2023-0033-approval', transactionId: 'el-paso-2023-0033',
      title: 'ZOLL X Series monitors and services',
      status: 'Approved', eventDate: elPasoMonitorApproval.date, supplier: 'Zoll Medical Corporation',
      amount: 370052.72, amountBasis: 'Authorization', retrievedOn: '2026-11-30',
      details: 'Council authorized an estimated amount for a one year purchase order. The published action identifies the Mobile Integrated Health Team and Rescues 36 and 38 as the intended recipients of the package.',
      source: elPasoMonitorApproval,
    }],
  },
  {
    registryKey: 'FDID:MI:08205', registryName: 'Dearborn Fire Department',
    equipment: [{
      category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK 35', quantity: 10,
      supplier: 'Stryker Sales, LLC', status: 'Proposed purchase',
      assetContext: { scope: 'department-allocation', quantityBasis: 'requested',
        serviceTerm: 'Proposed 4-year ProCare and 7-year LIFENET coverage; commencement unverified.',
        capitalProject: { projectId: 'dearborn-resolution-1-47-26', sourceRecordId: 'dearborn-agenda-item-18-2026-01-05-memo',
          relationship: 'exact-project', scopeId: 'X06254:monitor', stage: 'proposal', eventOn: '2026-01-05',
          packageAmount: 643660, fundingStatus: 'requested',
          fundingBasis: 'January 5 memo: project X06254 had zero approved and available budget; request contingent on FY27 budget adoption. This is historical, not the current balance.',
          procurementMethod: 'sole-source', purpose: 'replacement',
          incumbentManufacturer: 'Stryker', incumbentModel: 'LIFEPAK 15 V2',
          reason: 'Aging cardiac monitor fleet; ten older units proposed for trade-in.',
          authority: 'Dearborn City Council',
          limitation: 'Agenda request and trade-in plan only. No executed contract, delivery, payment, current inventory or remaining quantity established.' } },
      details: 'January 5 finance memo proposes exchanging ten LIFEPAK 15 V2 units for ten LIFEPAK 35 units. The package includes accessories, four years of ProCare and seven years of LIFENET. Payment is deferred until month seven after commencement; commencement and actual payment are unverified.',
      source: dearbornMonitorProposal,
    },{
      category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK 35', quantity: 10,
      supplier: 'Stryker Sales, LLC', status: 'Purchase approved', approvedOn: dearbornMonitorApproval.date,
      assetContext: { scope: 'department-allocation', quantityBasis: 'authorized',
        capitalProject: { projectId: 'dearborn-resolution-1-47-26', sourceRecordId: 'dearborn-resolution-1-47-26-approval',
          relationship: 'exact-project', scopeId: 'X06254:monitor', stage: 'authorization', eventOn: dearbornMonitorApproval.date,
          packageAmount: 643660, fundingStatus: 'unknown', procurementMethod: 'sole-source',
          restrictionDisposition:'restricted',restrictionsCheckedOn:'2026-01-27',restrictionsSourceUrl:dearbornMonitorApproval.url,
          restrictionsBasis:'Adopted resolution 1-47-26 designated Stryker Sales, LLC as sole source for the ten-monitor package under the municipal procurement ordinance; contract execution subject to legal approval.',
          authority: 'Dearborn City Council',
          limitation: 'Adopted resolution authorizes a formal contract subject to legal approval. Budget availability, contract execution, delivery, payment and trade-in completion are not established.' } },
      details: 'City Council approved ten monitor defibrillators with accessories and service coverage for the Fire Department.',
      source: dearbornMonitorApproval,
    }],
    procurement: [{
      evidenceId: 'dearborn-resolution-1-47-26-approval', transactionId: 'dearborn-resolution-1-47-26',
      title: '10 LIFEPAK 35 monitor defibrillators and service coverage',
      status: 'Approved', eventDate: dearbornMonitorApproval.date, supplier: 'Stryker Sales, LLC',
      amount: 643660, amountBasis: 'Authorization', retrievedOn: '2026-11-30',
      details: 'The adopted resolution designated the sole source. The amount covers monitors, accessories and service coverage. Contract execution is subject to legal approval in the resolution.',
      source: dearbornMonitorApproval,
    }],
  },
  {
    registryKey: 'FDID:OH:18084', registryName: 'Shaker Heights Fire Department',
    equipment: [{
      category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK 35', quantity: 5,
      supplier: 'Stryker Corporation', status: 'Purchase approved', approvedOn: shakerMonitorApproval.date,
      assetContext: { scope: 'department-allocation', quantityBasis: 'authorized',
        serviceTerm: 'Seven-year maintenance agreement in authorized package; commencement unverified.',
        capitalProject: { projectId: 'shaker-heights-ordinance-26-39', sourceRecordId: 'shaker-heights-ordinance-26-39-approval',
          relationship: 'exact-project', scopeId: 'ordinance-26-39:monitor', stage: 'authorization', eventOn: shakerMonitorApproval.date,
          packageAmount: 349793.4, fundingStatus: 'unknown', procurementMethod: 'named-vendor', purpose: 'replacement',
          reason: 'At the April 27 meeting, the fire chief reported that existing cardiac LIFEPAK units were ten years old and out of warranty.',
          authority: 'Shaker Heights City Council',
          limitation: 'Enacted authorization identifies a named supplier. Prior model, prior quantity, acquisition and warranty dates, order, receipt, payment and current inventory are unverified.' } },
      details: 'City Council authorized five cardiac monitors for the Fire Department, including a seven year maintenance agreement. The fire chief reported ten-year-old, out-of-warranty incumbent units on April 27, 2026.',
      source: shakerMonitorApproval,
    }],
    procurement: [{
      evidenceId: 'shaker-heights-ordinance-26-39-approval', transactionId: 'shaker-heights-ordinance-26-39',
      title: '5 LIFEPAK 35 cardiac monitors with seven year maintenance',
      status: 'Approved', eventDate: shakerMonitorApproval.date, supplier: 'Stryker Corporation',
      amount: 349793.4, amountBasis: 'Authorization', retrievedOn: '2026-11-30',
      details: 'The enacted ordinance authorizes a combined equipment and maintenance amount. The minutes identify the seller as Stryker Corporation.',
      source: shakerMonitorApproval,
    }],
  },
  {
    registryKey: 'FDID:GA:05702', registryName: 'Rome Fire Department',
    equipment: [{
      category: 'aed', manufacturer: 'ZOLL', model: 'AED 3 BLS', quantity: 10,
      status: 'Purchase documented', lastPurchasedOn: '2024', owner: 'Rome–Floyd Fire Department', deployment: 'Frontline fire apparatus',
      assetContext:{scope:'response-fleet',quantityBasis:'purchase'},
      details: 'The department reported buying 10 units in 2024 with grant funding. It credited the International Paper Foundation and Firehouse Subs Public Safety Foundation. The purchase count is for 2024.',
      source: rome,
    }],
  },
  {
    registryKey: 'FDID:MA:17049', registryName: 'Cambridge Fire Department',
    equipment: [{
      category: 'aed', quantity: 42, status: 'In service reported', owner: 'City of Cambridge',
      assetContext:{scope:'public-access',quantityBasis:'dated-inventory',events:[{kind:'installed',date:cambridge.date,note:'42 newly installed outdoor public-access units, not the indoor program or total fleet.'}]},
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
      assetContext:{scope:'public-access',quantityBasis:'purchase',events:[{kind:'installed',date:wellesley.date,note:'Both public-access units reported installed by the release date.'}],allocations:[{kind:'public-site',label:'Sprague Field house'},{kind:'public-site',label:'Hunnewell Field bathroom building'}]},
      details: 'The town confirmed that the fire, police, and health departments purchased the two public-access units and that they were installed by the report date. The release gives the installation sites and maintenance responsibility.',
      source: wellesley,
    }],
  },
  {
    registryKey: 'FDID:FL:42082', registryName: 'City of Stuart Fire Rescue',
    equipment: [{
      category: 'aed', status: 'Documented historically',
      deployment: 'Sailfish Park and Guy Davis Field',
      assetContext:{scope:'public-access',quantityBasis:'unresolved',events:[{kind:'installed',date:'2024-07',note:'Installation reported by July 2024; actual installation day and quantity unspecified.'}],allocations:[{kind:'public-site',label:'Sailfish Park'},{kind:'public-site',label:'Guy Davis Field'}]},
      details: 'The city reported installation at both public-access locations by July 2024. The announcement identifies the locations. The current unit count, manufacturer, and purchase date remain unknown.',
      source: stuart,
    }],
  },
  {
    registryKey: 'FDID:CA:43060', registryName: 'City of Palo Alto Fire Department', combinedServices: true,
    quality: [{
      label: 'Return of spontaneous circulation (ROSC)', value: 25, format: 'percent', reportingPeriod: 'CY2024',
      clinicalObservation: { measureId: 'palo-alto-cy2024-rosc', scope: 'provider', kind: 'outcome', reporter: 'Palo Alto Fire Department', cohort: 'Cardiac arrest patients receiving high-performance CPR', numerator: 15, denominator: 61 },
      context: 'The department reports 15 of 61 cardiac arrest patients achieved ROSC after high-performance CPR. Published rate rounded to 25%.',
      source: paloAlto,
    }],
  },
  {
    registryKey: 'FDID:FL:16072', registryName: 'Sarasota County Fire Department', combinedServices: true,
    quality: [
      { label: 'Bystander CPR', value: 46.5, format: 'percent', reportingPeriod: 'FY2024',
        clinicalObservation: {measureId: "sarasota-fy2024-cpr", scope: "provider", kind: "process", reporter: "Sarasota County Fire Department", cohort: "Bystander CPR in the cardiac care report, eligibility unspecified", numerator: null, denominator: null}, source: sarasota },
      { label: 'Sustained heart rhythm restored', value: 32.6, format: 'percent', reportingPeriod: 'FY2024',
        clinicalObservation: { measureId: 'sarasota-fy2024-sustained-rhythm', scope: 'provider', kind: 'outcome', reporter: 'Sarasota County Fire Department', cohort: 'Patients experiencing non-traumatic cardiac arrest', numerator: null, denominator: null },
        context: 'Non-traumatic cardiac arrest patients. The release does not report the cohort size.', source: sarasota },
      { label: 'Overall survival to hospital discharge', value: 27.7, format: 'percent', reportingPeriod: 'FY2024',
        clinicalObservation: { measureId: 'sarasota-fy2024-survival-discharge', scope: 'provider', kind: 'outcome', reporter: 'Sarasota County Fire Department', cohort: 'Overall cardiac arrest cases as defined by the reporting agency', numerator: null, denominator: null },
        context: 'Overall cardiac arrest survival to hospital discharge as reported by the county. The release does not report the cohort size.', source: sarasota },
    ],
  },
  {
    registryKey: 'FDID:FL:10202', registryName: 'Tamarac Fire Rescue', combinedServices: true,
    quality: [{
      label: 'Out-of-hospital return of spontaneous circulation (ROSC)', value: 31, format: 'percent',
        clinicalObservation: {measureId: "tamarac-2024-rosc", scope: "provider", kind: "outcome", reporter: "Tamarac Fire Rescue", cohort: "Out-of-hospital cardiac arrest, ROSC denominator unspecified", numerator: null, denominator: null},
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
  {
    registryKey: 'FDID:MA:17174', registryName: 'Maynard Fire Department',
    equipment: [{
      category: 'aed', manufacturer: 'ZOLL', supplier: 'ZOLL', quantity: 5, owner: 'Town of Maynard',
      status: 'In service reported', deployment: 'Five public-access locations',
      assetContext:{scope:'public-access',quantityBasis:'dated-inventory',events:[{kind:'installed',date:'2025-10',note:'Five donated devices reported installed and introduced in October 2025.'}]},
      details: 'The fire department reports five donated devices installed and introduced in October 2025. The count is specific to that deployment.',
      source: maynard,
    }],
  },
  {
    registryKey: 'FDID:MA:21266', registryName: 'Town of Sharon Fire Department',
    equipment: [{
      category: 'aed', quantity: 4, status: 'In service reported', deployment: 'Sharon public-access expansion',
      assetContext:{scope:'public-access',quantityBasis:'dated-inventory',events:[{kind:'installed',date:sharon.date,note:'Four newly installed public-access devices, not the complete municipal inventory.'}]},
      details: 'The town reported four newly installed units from a fire, public works, schools and recreation partnership. The count covers the 2026 additions.',
      source: sharon,
    }],
  },
  {
    registryKey: 'FDID:DC:11001', registryName: 'Washington, DC Fire & EMS Department', combinedServices: true,
    quality: [{
      label: 'Utstein 1 survival to hospital discharge',
        clinicalObservation: {measureId: "dc-fy2025-utstein-1", scope: "provider", kind: "outcome", reporter: "Washington, DC Fire & EMS Department", cohort: "Utstein 1 · Initial ventricular fibrillation", numerator: null, denominator: null}, value: 38.25, format: 'percent', reportingPeriod: 'FY2025',
      context: 'The department measure covers sudden cardiac arrest with an initial rhythm of ventricular fibrillation.',
      source: district,
    }, {
      label: 'Utstein 2 survival to hospital discharge',
        clinicalObservation: {measureId: "dc-fy2025-utstein-2", scope: "provider", kind: "outcome", reporter: "Washington, DC Fire & EMS Department", cohort: "Utstein 2 · Suspected cardiac cause, initial ventricular fibrillation, non-911 bystander witness and layperson CPR", numerator: null, denominator: null}, value: 48.25, format: 'percent', reportingPeriod: 'FY2025',
      context: 'The department tracks suspected cardiac etiology with initial ventricular fibrillation, witnessed by a bystander other than 911 personnel, and layperson CPR.',
      source: district,
    }, {
      label: 'Overall sudden cardiac arrest survival to hospital discharge', value: 8.73, format: 'percent', reportingPeriod: 'FY2025',
      clinicalObservation: {
        measureId: 'dc-fems-fy25-sudden-cardiac-arrest-overall-discharge', scope: 'provider', kind: 'outcome',
        reporter: 'DC Fire and EMS', cohort: 'Patients overall who experienced a sudden cardiac arrest',
        numerator: null, denominator: null,
      },
      source: { ...district, label: 'DC Fire and EMS FY2025 performance actuals, p. 24', url: district.url + '#page=25' },
    }, {
      label: 'Cardiac arrest with CPR from a layperson before EMS arrival', value: 36.5, format: 'percent', reportingPeriod: 'FY2025',
      clinicalObservation: {
        measureId: 'dc-fems-fy25-layperson-cpr', scope: 'provider', kind: 'process',
        reporter: 'DC Fire and EMS', cohort: 'Patients eligible for the department’s layperson CPR measure',
        numerator: null, denominator: null,
      },
      context: 'Layperson CPR includes family members and lay medical providers. The measure excludes first responders and EMS personnel.',
      source: { ...district, label: 'DC Fire and EMS FY2025 performance actuals, p. 24', url: district.url + '#page=25' },
    }],
  },
  {
    registryKey: 'FDID:FL:52021', registryName: 'Baker County Fire Rescue Department', combinedServices: true,
    equipment: [{
      category: 'monitor', manufacturer: 'Stryker / Physio-Control', model: 'LIFEPAK 15',
      status: 'Documented historically', deployment: 'Primary rescue units',
      assetContext:{scope:'response-fleet',quantityBasis:'unresolved',allocations:[{kind:'apparatus-group',label:'Primary rescue units'}]},
      details: 'The February 2026 grant attachment describes then-current LIFEPAK 15 units as 14 years old. The county sought two LIFEPAK 35 replacements, one for each of two primary rescue units.',
      source: { ...stateGrant, label: 'Baker County Fire Rescue local grant request and equipment description' },
    },{
      category:'monitor',manufacturer:'Stryker',model:'LIFEPAK 35',supplier:'Stryker',quantity:2,status:'Proposed purchase',
      assetContext:{scope:'response-fleet',quantityBasis:'requested',capitalProject:{
        projectId:'baker-county-2026-ems-monitor-grant-request',sourceRecordId:'2026-02-17:agenda:p94:VI-3',
        relationship:'exact-project',scopeId:'2025-26-ems-grant:monitor-replacement',stage:'proposal',eventOn:'2026-02-10',
        fundingStatus:'requested',packageAmount:130000,procurementMethod:'sole-source',purpose:'replacement',
        incumbentManufacturer:'Stryker / Physio-Control',incumbentModel:'LIFEPAK 15',
        restrictionDisposition:'restricted',restrictionsCheckedOn:'2026-02-10',restrictionsSourceUrl:stateGrant.url+'#page=94',
        restrictionsBasis:'February 10 agenda request proposed purchasing directly from Stryker as sole source if the grant-acceptance motion were approved.',
        intendedApparatus:'Two primary rescue units',limitation:'Historical conditional proposal only. Separate grant award is retained in the state award record; no purchase approval, order, receipt, current inventory or available balance established by this request.'
      }},
      details:'The February 17 meeting packet reports a request for two replacement LIFEPAK 35 monitors with a total proposed cost of $130,000.',
      source:{...stateGrant,label:'Baker County February 17 agenda, page 94, submitted February 10',url:stateGrant.url+'#page=94'}
    }],
    // Award observations are reconciled by exact document/row in stateEmsAwards.
    // This independently sourced historical equipment observation remains separate.
  },
  {
    registryKey: 'TX-DSHS:license:1000830', registryName: 'QUICK RESPONSE EMS',
    billingDenials: [{
      label: 'Medicare claim denials upheld on reconsideration', value: 13, denialPayer: 'Medicare',
      reportingPeriod: 'January 2014–February 2015 services, 2016 reconsideration',
      context: '13 of 32 reviewed ambulance claims remained denied following reconsideration, according to the final Board decision.',
      source: devine,
    }, {
      label: 'Medicare claims denied in sampled review', value: 35, denialPayer: 'Medicare',
      reportingPeriod: 'September–October 2018 services, 2018 review',
      context: 'The final Board decision reports 35 of 39 sampled claims for A0425 and A0428. This is a historical review cohort.',
      source: devine,
    }],
  },
  {
    registryKey: 'NERIS:FD27003711', registryName: 'Nowthen Fire Department',
    equipment: [{
      category: 'aed', manufacturer: 'Physio-Control / Stryker', model: 'LIFEPAK 1000',
      supplier: 'Advanced First Aid Inc.', status: 'Purchase documented', paidOn: '2021-10-05',
      details: 'The city register identifies a $2,180 cash payment on October 5 for Fire Department invoice 0921-599, dated September 28, 2021.',
      source: nowthen,
    }],
  },
  {
    registryKey: 'FDID:MN:86106', registryName: 'Delano Fire Department',
    equipment: [{
      category: 'aed', manufacturer: 'ZOLL', model: 'AED Plus Semi-Automatic', supplier: 'Lifeline Incorporated',
      status: 'Documented historically',
      details: 'The city lists a $1,924.81 invoice line for this model in the Fire Department capital equipment fund. The report includes open and paid items and shows no check number for this line.',
      source: delano,
    }],
  },
  {
    registryKey: 'FDID:IL:AA211', registryName: 'Quincy Fire Department',
    equipment: [{
      category: 'aed', model: 'LIFEPAK 1000', status: 'Documented historically',
      assetContext:{scope:'unresolved',quantityBasis:'unresolved',events:[{kind:'in-service',date:'2022-09',note:'Quincy use reported in council minutes. This is the observation month only.'}]},
      details: 'The council minutes state that Quincy Fire and Adams County Ambulance were using this model in September 2022.',
      source: quincy,
    }],
  },
  {
    registryKey: 'NPI:1730186271', registryName: 'ADAMS COUNTY AMBULANCE & E M S',
    equipment: [{
      category: 'aed', model: 'LIFEPAK 1000', status: 'Documented historically',
      assetContext:{scope:'unresolved',quantityBasis:'unresolved',events:[{kind:'in-service',date:'2022-09',note:'Adams County Ambulance use reported in Quincy minutes. No acquisition date supplied.'}]},
      details: 'The council minutes identify Adams County Ambulance as a user of this model in September 2022.',
      source: quincy,
    }],
  },
  {
    registryKey: 'TX-DSHS:license:227007', registryName: 'AUSTIN / TRAVIS COUNTY EMS',
    quality: [
      { label: 'Pulse on arrival at a medical facility', value: 28.6, format: 'percent', reportingPeriod: 'FY2024',
        clinicalObservation: {
          measureId: 'austin-eperformance-1448', scope: 'provider', kind: 'outcome', reporter: 'Austin-Travis County EMS',
          cohort: 'Patients with cardiac arrest from cardiac causes delivered to an appropriate medical facility',
          numerator: null, denominator: null,
        },
        context: 'Applies to patients in cardiac arrest from cardiac causes. The city reports the rate without a case count.',
        source: { label: 'Austin-Travis County EMS public safety performance overview, July 2026', date: 'FY2024',
          url: 'https://services.austintexas.gov/edims/document.cfm?id=478193' } },
      { label: 'Pulse on arrival at a medical facility', value: 29.2, format: 'percent', reportingPeriod: 'FY2025',
        clinicalObservation: {
          measureId: 'austin-eperformance-1448', scope: 'provider', kind: 'outcome', reporter: 'Austin-Travis County EMS',
          cohort: 'Patients with cardiac arrest from cardiac causes delivered to an appropriate medical facility',
          numerator: null, denominator: null,
        },
        context: 'Applies to patients in cardiac arrest from cardiac causes. The city reports the rate without a case count.',
        source: { label: 'Austin-Travis County EMS public safety performance overview, July 2026', date: 'FY2025',
          url: 'https://services.austintexas.gov/edims/document.cfm?id=478193' } },
      ...([['FY2024', 49], ['FY2025', 51]] as const).map(([reportingPeriod, value]) => ({
        label: 'Naloxone administered before EMS arrival',
        value, format: 'percent' as const, reportingPeriod,
        clinicalObservation: {
          measureId: 'austin-kpi-478193-prearrival-naloxone',
          scope: 'provider' as const, kind: 'process' as const, reporter: 'Austin-Travis County EMS',
          cohort: 'Patients with reported opioid overdose', numerator: null, denominator: null,
        },
        context: 'The city reports the rate without a case count.',
        source: {
          label: 'Austin-Travis County EMS public safety performance overview, July 2026',
          date: reportingPeriod,
          url: 'https://services.austintexas.gov/edims/document.cfm?id=478193',
        },
      })),
    ],
  },
  {
    registryKey: 'FDID:PA:06777', registryName: 'Reading PA Department of Fire & Rescue Services', combinedServices: true,
    equipment: [{
      category: 'aed', manufacturer: 'Stryker', supplier: 'Stryker Sales LLC', quantity: 20,
      status: 'Proposed purchase',
      details: 'The November 2025 council meeting materials identify 20 AEDs in a combined contract item with EMS litters. The equipment model, payment and delivery are unconfirmed.',
      source: { label: 'Reading City Council meeting materials, contract item E', date: '2025-11-10',
        url: 'https://www.readingpa.gov/regular-council-meeting-11-10-2025' },
    }],
  },
  {
    registryKey: 'FDID:MI:04117', registryName: 'Plainfield Fire Department',
    equipment: [{
      category: 'aed', manufacturer: 'Stryker / Physio-Control', model: 'LIFEPAK CR2',
      supplier: 'Stryker', status: 'In service reported',
      details: 'Plainfield Charter Township in Kent County reported that crews used a CR2 in May 2026. The department was replacing older units through a trade-in with Stryker. The release does not give the number installed.',
      source: { label: 'Plainfield Charter Township AED deployment announcement', date: '2026-06-04',
        url: 'https://www.plainfieldmi.org/m/newsflash/home/detail/80' },
    }],
  },
  {
    registryKey: 'FDID:FL:40040', registryName: 'Hernando County Fire Rescue', combinedServices: true,
    equipment: [
      { category: 'aed', quantity: 3, status: 'Purchase documented',
        details: 'The completed-capital-projects section lists three AEDs procured in FY2023–25. Model and exact purchase date are unspecified.',
        source: { label: 'Hernando County Fire Rescue budget, completed capital projects', date: 'FY2023–25',
          url: 'https://stories.opengov.com/hernandocountyfl/published/9GFrri9RDX' } },
      { category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK family', quantity: 17, status: 'Purchase documented',
        details: 'Completed procurement in FY2023–25. The exact LIFEPAK model and purchase date are unspecified.',
        source: { label: 'Hernando County Fire Rescue budget, completed capital projects', date: 'FY2023–25',
          url: 'https://stories.opengov.com/hernandocountyfl/published/9GFrri9RDX' } },
      { category: 'cpr', manufacturer: 'Stryker', model: 'LUCAS family', quantity: 10, status: 'Purchase documented',
        details: 'Completed procurement in FY2023–25. The generation of the units and exact purchase date are unspecified.',
        source: { label: 'Hernando County Fire Rescue budget, completed capital projects', date: 'FY2023–25',
          url: 'https://stories.opengov.com/hernandocountyfl/published/9GFrri9RDX' } },
    ],
  },
];
