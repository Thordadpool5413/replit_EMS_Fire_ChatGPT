import type { ProviderEvidence, ProviderEvidenceSource, ProviderStation } from './providerProfileEvidence';

const source = (label: string, date: string, url: string): ProviderEvidenceSource => ({ label, date, url });
const waukegan = source('City of Waukegan fire station directory', 'Accessed Nov 27, 2026', 'https://www.waukeganil.gov/m/faq?cat=24');
const miamiBeach = source('City of Miami Beach fire station directory', 'Accessed Nov 27, 2026', 'https://www.miamibeachfl.gov/city-hall/fire/fire-rescue/');
const lynnHaven = source('City of Lynn Haven station and apparatus directory', 'Accessed Nov 27, 2026', 'https://www.cityoflynnhaven.gov/569/Our-Stations');
const carver = source('Town of Carver administrator update', '2025-02', 'https://www.carverma.gov/sites/g/files/vyhlif4221/f/news/2025_february_final_rs.pdf');
const cache = source('Cache County Council budget carryover packet, PO 28957', '2022-04-26', 'https://www.cachecounty.gov/assets/meetings/countycouncil/2022/Media/04-26-2022%20MEDIA%20PACKET.pdf');
const californiaCity = source('California City paid check register, check 202400591', '2024-11-07', 'https://www.californiacity-ca.gov/CC/images/11_12_2024_AGENDA.pdf');
const fairfaxQuality = source('Fairfax County FY2025 Adopted Budget, fire and rescue performance', 'CY2023', 'https://www.fairfaxcounty.gov/budget/sites/budget/files/Assets/documents/fy2025/adopted/volume1/92.pdf');
const fairfaxBilling = source('Fairfax County FY2026 Adopted Budget, EMS transport billing performance', 'FY2026 budget', 'https://www.fairfaxcounty.gov/budget/sites/budget/files/Assets/documents/fy2026/adopted/pm/92_pm.pdf');
const lafayette = source('Lafayette Fire Department annual report', 'CY2025', 'https://www.lafayetteco.gov/DocumentCenter/View/46439/2025-Annual-Report-v33?bidId=');
const fairfaxPayments = source('Fairfax County FY2024 budget questions, EMS charges and collections', '2023',
  'https://www.fairfaxcounty.gov/budget/sites/budget/files/assets/documents/fy2024/qa/fy_2024_qa.pdf');

const elginInventory = source('City of Elgin council inventory report', '2025-09-24', 'https://elginil.gov/Archive/ViewFile/Item/9437');
const elginBudget = source('City of Elgin September 24, 2025 council packet, page 137 budget impact table', '2025-09-24', 'https://elginil.gov/Archive/ViewFile/Item/9437#page=137');
const elginApproval = source('City of Elgin council minutes', '2025-09-24', 'https://elginil.gov/Archive.aspx?ADID=9488');
const middletownDeployment = source('Town of Middletown AED deployment announcement', '2024-03-07',
  'https://www.middletownri.gov/m/newsflash/Archive/Item/2513?arcId=4430');

function directStations(name: string, jurisdiction: string, rows: [string, string, string][], citation: ProviderEvidenceSource): ProviderStation[] {
  return rows.map(([number, street, phone]) => ({
    number, name, address: street + ', ' + jurisdiction, category: 'Department',
    contact: { role: 'Published station phone', phone, source: citation },
  }));
}

export const expandedProviderRecords: ProviderEvidence[] = [
  {
    registryKey: 'FDID:IL:KA191', registryName: 'Elgin Fire Department', combinedServices: true,
    equipment: [
      { category: 'aed', status: 'In service reported', quantity: 142, owner: 'City of Elgin',
        maintainedBy: 'Elgin Fire Department', deployment: 'City buildings and vehicles',
        assetContext:{scope:'municipal-mixed',quantityBasis:'dated-inventory'},
        details: 'The September 2025 report counts 142 deployed municipal AEDs. It identifies ZOLL AED 3 units in the program and does not give a complete model-by-model count.',
        source: elginInventory },
      { category: 'aed', status: 'Proposed purchase', manufacturer: 'ZOLL', model: 'AED 3',
        supplier: 'Second Chance Cardiac Solutions', quantity: 22,
        assetContext:{scope:'municipal-mixed',quantityBasis:'requested',capitalProject:{
          projectId:'elgin-aed-replacement-289199-2025',sourceRecordId:'9437:p137:289199',relationship:'exact-project',
          scopeId:'289199:aed-replacement',stage:'proposal',eventOn:'2025-09-24',fundingStatus:'budget-identified',
          availableFundingAmount:40000,availableFundingAsOf:'2025-09-24',
          availableFundingBasis:'Council packet budget impact table: General Fund, account 010-2802-735.92-46, project 289199; budgeted and available amounts both $40,000 at reporting.',
          packageAmount:35151,procurementMethod:'cooperative',purpose:'replacement',
          limitation:'Historical reported budget availability, not a current uncommitted balance, payment or separate additive purchase.'
        }},
        details:'Staff requested replacement of 22 AEDs using the state purchasing contract; the proposed price and available budget are different measures.',
        source:elginBudget },
      { category: 'aed', status: 'Purchase approved', manufacturer: 'ZOLL', model: 'AED 3',
        supplier: 'Second Chance Cardiac Solutions', quantity: 22, approvedOn: '2025-09-24',
        deployment: 'Citywide AED replacement program', assetContext:{scope:'municipal-mixed',quantityBasis:'authorized',capitalProject:{
          projectId:'elgin-aed-replacement-289199-2025',sourceRecordId:'9488:aed-replacement',relationship:'exact-project',
          scopeId:'289199:aed-replacement',stage:'authorization',eventOn:'2025-09-24',fundingStatus:'authorized',
          packageAmount:35151,procurementMethod:'cooperative',purpose:'replacement',
          fundingBasis:'Council approval of 22 AEDs; not a disbursement or current available balance.',
          limitation:'Order, delivery and payment remain unverified.'
        }}, details: 'Council authorized the contract. The minutes do not include an invoice, payment or delivery date.',
        source: elginApproval },
    ],
    funding: [{ title: 'Replacement AED contract', status: 'Approved', amount: 35151, transactionId:'elgin-aed-replacement-289199-2025',
      basis: 'Council authorized the replacement contract for 22 devices through the State of Illinois contract.',
      source: elginApproval }],
  },
  {
    registryKey: 'FDID:RI:01900', registryName: 'Middletown Fire Department',
    equipment: [{ category: 'aed', status: 'In service reported', manufacturer: 'ZOLL', model: 'AED 3', quantity: 1,
      deployment: 'Gaudet Athletic Complex public-access site',
      assetContext:{scope:'public-access',quantityBasis:'allocation',events:[{kind:'installed',date:'2024-03',note:'Town reported deployment at this site in March 2024.'}],allocations:[{kind:'public-site',label:'Gaudet Athletic Complex',quantity:1}]},
      details: 'The town reported that Middletown Fire provided this device at one public-access site. The announcement describes deployment in March 2024.',
      source: middletownDeployment }],
  },
  {
    registryKey: 'FDID:IL:LA401', registryName: 'Waukegan Fire Department', combinedServices: true,
    stationDirectory: {
      source: waukegan,
      stations: directStations('Waukegan Fire Department', 'Waukegan, IL', [
        ['1', '1101 Belvidere Road', '847-249-5410'],
        ['2', '4505 McGaw Road', '847-599-2964'],
        ['3', '216 N. Lewis Avenue', '847-599-2684'],
        ['4', '825 Golf Road', '847-599-2681'],
        ['5', '3221 N. Green Bay Road', '847-596-5490'],
      ], waukegan),
    },
  },
  {
    registryKey: 'FDID:FL:01012', registryName: 'Miami Beach Fire Department', combinedServices: true,
    stationDirectory: {
      source: miamiBeach,
      stations: directStations('Miami Beach Fire Department', 'Miami Beach, FL', [
        ['1', '1051 Jefferson Avenue', '305-673-7135'],
        ['2', '2300 Pine Tree Drive', '305-673-7171'],
        ['3', '5303 Collins Avenue', '305-673-7179'],
        ['4', '6880 Indian Creek Drive', '305-673-7136'],
      ], miamiBeach),
    },
  },
  {
    registryKey: 'FDID:FL:23022', registryName: 'Lynn Haven Fire & Emergency Services',
    stationDirectory: {
      source: lynnHaven,
      visitContact: { role: 'Department line listed for both stations', phone: '850-265-7335', source: lynnHaven },
      stations: [
        { number: '1', name: 'Fire Administration', address: '1412 Pennsylvania Avenue, Lynn Haven, FL 32444', category: 'Department',
          apparatus: '2025 Sutphen engine, 2020 Rosenbauer aerial, 2015 Ford F450 rescue vehicle, 2023 Chevrolet battalion chief vehicle' },
        { number: '2', name: 'Lynn Haven Fire & Emergency Services', address: '1200 Mosley Drive, Lynn Haven, FL 32444', category: 'Department' },
      ],
    },
  },
  {
    registryKey: 'FDID:MA:23052', registryName: 'Carver Fire Department',
    equipment: [{
      category: 'aed', model: 'LIFEPAK 1000', manufacturer: 'Physio-Control / Stryker', quantity: 4,
      status: 'Documented historically', deployment: 'Fire department allocation', acquiredOn: '2024-01-24',
      assetContext:{scope:'department-allocation',quantityBasis:'allocation',events:[{kind:'allocated',date:'2024-01-24',note:'Four of eleven acquired town devices distributed to the fire department; seven assigned elsewhere.'}],allocations:[{kind:'department',label:'Carver Fire Department',quantity:4}]},
      details: 'The town reported distributing four of eleven acquired LIFEPAK 1000 AEDs to the fire department on this date. The remaining LIFEPAK 1000 units were allocated to police and EMS.',
      source: carver,
    }],
    funding: [{
      title: 'Townwide public safety AED project', status: 'Reported expenditure', amount: 43657.42,
      basis: 'Opiate settlement funds. Amount covers the full town project including other departments and a separate public-access AED.',
      source: carver,
    }],
  },
  {
    registryKey: 'FDID:UT:05002', registryName: 'Cache County Fire District',
    equipment: [{
      category: 'aed', manufacturer: 'ZOLL', model: 'AED Plus', supplier: 'ZOLL Medical',
      lastPurchasedOn: '2022', status: 'Purchase documented',
      assetContext:{scope:'department-allocation',quantityBasis:'unresolved',events:[{kind:'ordered',date:'2021',note:'Fire purchase order placed in 2021.'},{kind:'received',date:'2022',note:'Budget carryover packet records receipt in 2022.'},{kind:'paid',date:'2022',note:'Budget carryover packet records payment in 2022.'}]},
      details: 'County budget records state that the Fire purchase order was placed in 2021 and the AED was received and paid for in 2022. The source specifies the year.',
      source: cache,
    }],
  },
  {
    registryKey: 'FDID:CA:15065', registryName: 'California City Fire Department', combinedServices: true,
    equipment: [{
      category: 'aed', manufacturer: 'ZOLL', model: 'AED Pro', supplier: 'ZOLL Medical Corporation',
      paidOn: '2024-11-07', status: 'Purchase documented',
      details: 'City EMS medical account lists the AED Pro and pads on paid invoice 4070072, dated October 18, 2024. The source gives the check date and combined amount.',
      source: californiaCity,
    }],
    funding: [{
      title: 'AED Pro and accessories payment', amount: 3592.87, status: 'Reported expenditure',
      basis: 'Check 202400591 includes the AED Pro and related supplies.', purchasingVehicle: 'Invoice 4070072', source: californiaCity,
    }],
  },
  {
    registryKey: 'FDID:VA:05900', registryName: 'Fairfax County Fire and Rescue Department', combinedServices: true,
    quality: [
      { label: 'Cardiac arrest resuscitation attempts', value: 605, reportingPeriod: 'CY2023', source: fairfaxQuality },
      { label: 'Utstein survival to hospital discharge',
        clinicalObservation: {measureId: "fairfax-2023-discharge", scope: "provider", kind: "outcome", reporter: "Fairfax County Fire and Rescue Department", cohort: "Reported Utstein cohort", numerator: 28, denominator: 61}, value: 45.9, format: 'percent', reportingPeriod: 'CY2023',
        context: '28 of 61 patients in the reported Utstein cohort. All 28 survivors had CPC 1 or 2 at discharge.', source: fairfaxQuality },
      { label: 'Utstein survivors with Cerebral Performance Category 1 or 2 at discharge',
        value: 28, reportingPeriod: 'CY2023', source: fairfaxQuality,
        clinicalObservation: {
          measureId: 'fairfax-2023-utstein-survivors-cpc-1-2', scope: 'provider', kind: 'outcome',
          reporter: 'Fairfax County Fire and Rescue Department',
          cohort: 'Survivors discharged from the reported Utstein cohort only',
          numerator: 28, denominator: 28,
        },
        context: 'All 28 survivors had CPC 1 or 2. These are the same 28 survivors counted in the 61-patient discharge measure.' },
      { label: 'Sustained return of spontaneous circulation',
        clinicalObservation: {measureId: "fairfax-2023-sustained-rosc", scope: "provider", kind: "outcome", reporter: "Fairfax County Fire and Rescue Department", cohort: "Reported Utstein cohort, count with sustained ROSC", numerator: 35, denominator: 61}, value: 35, reportingPeriod: 'CY2023',
        context: 'Count among the 61 patients in the reported Utstein cohort.', source: fairfaxQuality },
    ],
    billing: [
      { label: 'Payments received on EMS transports', value: 21492217.91, format: 'currency', reportingPeriod: 'FY2022', source: fairfaxPayments },
      { label: 'EMS transport charges', value: 39058632.80, format: 'currency', reportingPeriod: 'FY2022', source: fairfaxPayments },
      { label: 'Actual transport revenue billing', value: 23000000, format: 'currency', reportingPeriod: 'FY2023', context: 'Department program figure. Payer split unpublished.', source: fairfaxBilling },
      { label: 'Actual transport revenue billing', value: 16500000, format: 'currency', reportingPeriod: 'FY2024', context: 'Department program figure. Payer split unpublished.', source: fairfaxBilling },
      { label: 'Transport bills processed', value: 59334, reportingPeriod: 'FY2023', source: fairfaxBilling },
      { label: 'Transport bills processed', value: 43011, reportingPeriod: 'FY2024', source: fairfaxBilling },
    ],
    payerMix: [
      { label: 'Share of payments received from insurance, including Medicare', value: 96.5, format: 'percent', reportingPeriod: 'FY2022', context: 'Share of dollars collected.', source: fairfaxPayments },
      { label: 'Share of payments received directly from patients', value: 3.5, format: 'percent', reportingPeriod: 'FY2022', context: 'Share of dollars collected.', source: fairfaxPayments },
    ],
  },
  {
    registryKey: 'FDID:CO:01354', registryName: 'Lafayette Fire Department', combinedServices: true,
    quality: [{
      label: 'Cardiac arrest survival to hospital discharge',
        clinicalObservation: {measureId: "lafayette-2025-discharge", scope: "provider", kind: "outcome", reporter: "Lafayette Fire Department", cohort: "Cardiac arrest patients treated and transported by Lafayette Fire", numerator: null, denominator: null}, value: 31, format: 'percent', reportingPeriod: 'CY2025',
      context: 'Reported for cardiac arrest patients treated and transported by Lafayette Fire. The report gives the rate without a case count.', source: lafayette,
    }],
    operations: [{
      label: 'EMS share of total department responses', value: 71, format: 'percent', reportingPeriod: 'CY2025', source: lafayette,
    }],
  },
];
