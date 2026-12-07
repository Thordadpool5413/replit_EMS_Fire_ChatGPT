import type { ProviderEvidence } from './providerProfileEvidence';

const cambriaFinance = {
  label: 'Cambria Community Healthcare District finance report', date: '2024-09-24',
  url: 'https://cambriahealth.specialdistrict.org/files/fca6a82ca/Board%2BAgenda%2BPacket%2BSept%2B24%2C%2B2024.pdf',
};
const cambriaAsset = {
  label: 'Cambria audited financial statements, note 7', date: 'FY ended June 30, 2023',
  url: 'https://cambriahealth.specialdistrict.org/files/28c9280df/Board%2BAgenda%2BPacket%2B%2BApril%2B23%2C%2B2024.pdf',
};
const normalReport = {
  label: 'Normal Town Council staff report, item E', date: '2023-03-20',
  url: 'https://www.normalil.gov/Archive/ViewFile/Item/4597',
};
const normalVote = {
  label: 'Normal Town Council minutes, resolution 6075', date: '2023-03-20',
  url: 'https://www.normalil.gov/ArchiveCenter/ViewFile/Item/4635',
};
const muskegon = {
  label: 'Muskegon City Commission minutes, 2021-95 item D', date: '2021-10-26',
  url: 'https://www.muskegon-mi.gov/documents/view/3/3781',
};
const santeeVote = {
  label: 'Santee Council minutes, resolution 129-2025', date: '2025-10-22',
  url: 'https://www.cityofsanteeca.gov/departments/city-clerk/document-central/city-clerk/council-agendas/2025/11-12-2025-agenda-packet.pdf',
};
const santeeStaff = {
  label: 'Santee Fire staff report and cooperative purchase proposal', date: '2025-10-22',
  url: 'https://www.cityofsanteeca.gov/departments/city-clerk/document-central/city-clerk/council-agendas/2025/10-22-2025-agenda-packet.pdf',
};

export const providerDocumentRecords: ProviderEvidence[] = [
  {
    registryKey: 'NPI:1255193140', registryName: 'HH HEALTH SYSTEM - EMERGENCY MEDICAL SERVICES LLC',
    identitySources: [
      {label:'NPPES organization 1255193140',date:'Accessed 2026-12-07',url:'https://npiregistry.cms.hhs.gov/provider-view/1255193140'},
      {label:'HEMSI operating locations',date:'Accessed 2026-12-07',url:'https://www.hemsi.org/locations'},
      {label:'Health Care Authority of the City of Huntsville audited FY2026 statements, Note 1',date:'Fiscal year ended 2026-06-30',url:'https://alison.legislature.state.al.us/files/pdf/eopa/audit_reports/27-062_27-062-CPA-HCA%20of%20the%20City%20of%20Huntsville-26.pdf#page=24'},
      {label:'USAspending federal legal recipient UEI USFASNDLKR95',date:'Accessed 2026-12-07',url:'https://www.usaspending.gov/recipient/4061bf21-6db0-32a8-37e4-26eb4c5d7dab-C/latest'},
    ],
    accountContext:[
      {area:'Purchasing',title:'Federal EMS and AED program service contract (NASA)',detail:'Federal award 80NSSC26P1476 reports $132,527 obligated to HH Health System Emergency Medical Services LLC (UEI USFASNDLKR95), with service performance in Huntsville, Madison County, Alabama from November 1, 2026 to October 31, 2027. NPPES NPI 1255193140 has the same legal organization name and a Huntsville land ambulance practice location; the operator lists a NASA location. This is a contractor service award, not a purchase of a specific device, available capital or an active bid.',source:{label:'USAspending exact federal award detail',date:'Accessed 2026-12-07',url:'https://api.usaspending.gov/api/v2/awards/CONT_AWD_80NSSC26P1476_8000_-NONE-_-NONE-/'}},
      {area:'Capital planning',title:'Separate ten-ambulance project, ITB-2025-002',detail:'On July 29, 2025, the parent Health Care Authority issued a bid for ten ambulances owned by the Authority and operated by its wholly owned EMS subsidiary. It reports $2,500,000 in HRSA federal support, an August 25, 2025 bid deadline and a planned April 1, 2027 delivery/final purchase. The bid deadline has elapsed. Verify the awarded vendor, contract execution, final specifications, delivery, equipment allocation and subsequent approved purchases. This is not the NASA award and is not a verified open solicitation, purchase completion or device opportunity.',source:{label:'Huntsville Hospital Health System invitation to bid ITB-2025-002, pages 1-2',date:'2025-07-29',url:'https://hh.health/wp-content/uploads/ITB-for-10-Ambulances-for-EMS-Operations.pdf#page=3'}},
      {area:'Purchasing',title:'Legal organization and operating identity over time',detail:'The parent Authority reports in its FY2026 audited statements that its EMS subsidiary assumed the former HEMSI operations, assets, employees, rights and obligations on January 1, 2024. Keep historical provider NPI 1336178458 distinct from current legal NPI 1255193140; do not automatically reassign old awards, billing or equipment. The 2025 ITB separately confirms the parent ownership and subsidiary operator roles.',source:{label:'Health Care Authority audited financial statements, FY2026, Note 1',date:'Fiscal year ended 2026-06-30',url:'https://alison.legislature.state.al.us/files/pdf/eopa/audit_reports/27-062_27-062-CPA-HCA%20of%20the%20City%20of%20Huntsville-26.pdf#page=24'}},
    ],
  },
  {
    registryKey: 'NPI:1710983929', registryName: 'CAMBRIA COMMUNITY HEALTHCARE DISTRICT',
    equipment: [{ category: 'monitor', manufacturer: 'ZOLL', model: 'X Series Manual Monitor/Defibrillator', quantity: 4,
      status: 'Service agreement', assetContext:{scope:'leased-assets',quantityBasis:'leased-units',events:[{kind:'lease-start',date:'2020-06-30',note:'Audited statements report the lease for four units.'},{kind:'right-to-use',date:'2023-06-30',note:'Right-to-use asset reported as of fiscal year end; current possession not established.'}]}, details: 'The audited statements record a June 30, 2020 lease for four units. This was a right-to-use asset at June 30, 2023.',
      supplier: 'ZOLL Medical Corporation', source: cambriaAsset }],
    billing: [{ label: 'Net ambulance billing', value: 94868, format: 'currency', reportingPeriod: 'August 2024', source: cambriaFinance }],
    billingDenials: [
      { label: 'BlueCross denied claims reported', denialPayer: 'BlueCross', value: 13, reportingPeriod: 'August 2024',
        context: 'All 13 claims were corrected and resubmitted. A same-period BlueCross adjudicated denominator was not reported.', source: cambriaFinance },
      { label: 'Previously denied BlueCross claims paid', value: 6, reportingPeriod: 'As of September 15, 2024', source: cambriaFinance },
      { label: 'Previously denied BlueCross claims pending payment processing', value: 3, reportingPeriod: 'As of September 15, 2024', source: cambriaFinance },
      { label: 'Previously denied BlueCross claims in review', value: 4, reportingPeriod: 'As of September 15, 2024', source: cambriaFinance },
    ],
  },
  {
    registryKey: 'FDID:IL:MK332', registryName: 'Normal Fire Department', combinedServices: true,
    equipment: [
      { category: 'monitor', manufacturer: 'ZOLL', owner: 'Town of Normal', quantity: 7, lastPurchasedOn: '2016',
        status: 'In service reported', deployment: 'Ambulances and paramedic-staffed engines',
        assetContext:{scope:'response-fleet',quantityBasis:'dated-inventory',allocations:[{kind:'apparatus-group',label:'Ambulances and paramedic-staffed engines'}]},
        details: 'The March 2023 staff report says seven cardiac monitor/defibrillators purchased in 2016 were in service at the time. Treat this as a dated inventory.', source: normalReport },
      { category: 'aed', manufacturer: 'ZOLL', status: 'In service reported', deployment: 'Other response vehicles', assetContext:{scope:'response-fleet',quantityBasis:'unresolved',allocations:[{kind:'apparatus-group',label:'Other response vehicles'}]},
        details: 'The March 2023 report describes ZOLL AEDs on other department response vehicles. It does not give their models or counts.', source: normalReport },
      { category: 'monitor', manufacturer: 'ZOLL', quantity: 8, status: 'Purchase approved', approvedOn: '2023-03-20',
        assetContext:{scope:'department-allocation',quantityBasis:'authorized'},
        supplier: 'ZOLL Medical Corporation', details: 'Council authorized $371,256.20 for eight units under the NPP Public Safety contract.', source: normalVote },
    ],
  },
  {
    registryKey: 'FDID:MI:06110', registryName: 'City of Muskegon Fire Department',
    equipment: [
      { category: 'aed', status: 'In service reported', details: 'In the 2021 minutes, two AED models were in use. Six units had batteries the department could no longer procure. Model names and total fleet size were not stated.', source: muskegon },
      { category: 'aed', manufacturer: 'ZOLL', supplier: 'ZOLL Medical Corporation', quantity: 8, status: 'Purchase approved',
        approvedOn: '2021-10-26', assetContext:{scope:'unresolved',quantityBasis:'authorized',capitalProject:{projectId:'muskegon-2021-95-d',sourceRecordId:'2021-95 item D',relationship:'exact-project',stage:'authorization',eventOn:'2021-10-26',purpose:'replacement',reason:'Six existing AEDs had batteries the department could no longer procure.',fundingStatus:'authorized',packageAmount:26088,fundingBasis:'Council-authorized package; no expenditure or available balance established.',procurementMethod:'named-vendor',authority:'City Commission',limitation:'Historical approval, no current open notice or receipt established.'},events:[{kind:'replacement-authorized',date:'2021-10-26',note:'Approved AED replacement purchase; subsequent receipt or current status unverified.'}]}, details: 'The approved consent agenda authorized the $26,088 replacement purchase.', source: muskegon },
    ],
  },
  {
    registryKey: 'FDID:CA:37150', registryName: 'Santee Fire Department', combinedServices: true,
    equipment: [
      { category: 'monitor', manufacturer: 'ZOLL', status: 'In service reported',
        details: 'Fire staff described a multi-year transition to ZOLL equipment as the standard for Santee and Lakeside. The report does not give a department fleet count.', source: santeeStaff },
      { category: 'monitor', manufacturer: 'ZOLL', model: 'X Series', quantity: 1, supplier: 'ZOLL Medical Corporation',
        status: 'Purchase approved', approvedOn: '2025-10-22',
        details: 'Council adopted resolution 129-2025 for one monitor/defibrillator and related accessories, with a $52,008.86 limit in the proposal.', source: santeeVote },
    ],
  },
];
