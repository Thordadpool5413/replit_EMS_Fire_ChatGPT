import type { EquipmentCapitalProject, EquipmentCategory, ProviderEvidence, ProviderEvidenceSource } from './providerProfileEvidence';

type MunicipalApproval = Pick<ProviderEvidence, 'registryKey' | 'registryName'> & {
  transactionId: string;
  title: string;
  supplier: string;
  amount: number;
  details: string;
  source: ProviderEvidenceSource;
  device?: { category: EquipmentCategory; manufacturer: string; model: string; quantity: number };
  reviewedProjectContext?: Pick<EquipmentCapitalProject, 'purpose' | 'reason' | 'intendedApparatus' | 'fundingBasis' | 'procurementMethod' | 'scopeId' | 'restrictionDisposition' | 'restrictionsCheckedOn' | 'restrictionsSourceUrl' | 'restrictionsBasis'>;
};

const brokenArrowCouncilMinutes = 'https://brokenarrow.legistar.com/View.ashx?GUID=C27D136F-6DCB-45A9-BE60-5EB18E3B361D&ID=16107475&M=F#page=2';

// Each decision records the approval stage. A service scope has no device purchase quantity.
const approvals: MunicipalApproval[] = [
  {
    registryKey: 'FDID:CA:24030', registryName: 'City of Merced Fire Department',
    transactionId: 'merced-council-26-798', title: 'LIFEPAK 35 monitor and accessories',
    supplier: 'Stryker', amount: 60000,
    details: 'Council authorized up to $60,000 for one monitor and accessories under Sourcewell contract 041823-STY. The staff report identifies Truck 51 as the intended placement, adding monitoring capability rather than replacing an existing monitor.',
    reviewedProjectContext: {
      purpose: 'acquisition', intendedApparatus: 'Truck 51',
      reason: 'Additional cardiac monitoring capability; staff reported no dedicated LIFEPAK 35 on Truck 51 and department equipment standardization.',
      fundingBasis: 'Staff reported funding in the adopted FY 2026/27 budget, Fund 2003 (Measure Y). Council authorization is not expenditure or a current uncommitted balance.',
    },
    device: { category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK 35', quantity: 1 },
    source: {
      label: 'Merced City Council · passed file 26-798', date: '2026-10-05',
      url: 'https://cityofmerced.legistar.com/LegislationDetail.aspx?FullText=1&GUID=5289737F-2C4D-4207-BA29-7CCD724A6660&ID=8257494',
    },
  },
  {
    registryKey: 'FDID:MI:08108', registryName: 'Pittsfield Township Fire Department',
    transactionId: 'pittsfield-board-2026-10-28-9-7', title: 'Five LIFEPAK 35 monitors, accessories, service and data',
    supplier: 'Stryker Sales, LLC', amount: 340732.6,
    details: 'The township board approved a ceiling of $340,732.60 for the package, using Sourcewell pricing and trade-in credit.',
    device: { category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK 35', quantity: 5 },
    source: {
      label: 'Pittsfield Township Board · October 28 minutes, item 9.7', date: '2026-10-28',
      url: 'https://www.pittsfield-mi.gov/AgendaCenter/ViewFile/Agenda/_11182026-1032#page=7',
    },
  },
  {
    registryKey: 'FDID:MI:08101', registryName: 'City of Ann Arbor Fire Department',
    transactionId: 'ann-arbor-council-21-0125', title: 'Six LUCAS mechanical CPR devices',
    supplier: 'Stryker Medical', amount: 95793.67,
    details: 'The adopted resolution set the base authorization at $95,793.67 from the Fire Services operating budget. A separate $9,579.37 contingency required City Administrator approval.',
    device: { category: 'cpr', manufacturer: 'Stryker', model: 'LUCAS', quantity: 6 },
    source: {
      label: 'Ann Arbor City Council · adopted file 21-0125', date: '2021-02-16',
      url: 'https://a2gov.legistar.com/LegislationDetail.aspx?FullText=1&GUID=75B85574-DE72-430A-B637-283727986A68&ID=4773971&Options=&Search=',
    },
  },
  {
    registryKey: 'FDID:TX:KZ601', registryName: 'Borger Fire Department',
    transactionId: 'borger-council-2025-02-04-lifepak35', title: 'LIFEPAK 35 monitor and associated equipment',
    supplier: 'Stryker Sales, LLC', amount: 66655.37,
    details: 'The city council approved one monitor and associated equipment for EMS operations and approved the sole-source determination. The amount covers the package.',
    reviewedProjectContext:{procurementMethod:'sole-source',scopeId:'2025-02-04:lifepak35',restrictionDisposition:'restricted',
      restrictionsCheckedOn:'2025-02-04',restrictionsSourceUrl:'https://www.borgertx.gov/AgendaCenter/ViewFile/Minutes/_02042025-481#page=7',
      restrictionsBasis:'The carried motion approved Stryker as sole supplier for the specified LIFEPAK 35 package; not a determination about subsequent projects.'},
    device: { category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK 35', quantity: 1 },
    source: {
      label: 'Borger City Council · February 4 minutes', date: '2025-02-04',
      url: 'https://www.borgertx.gov/AgendaCenter/ViewFile/Minutes/_02042025-481#page=7',
    },
  },
  {
    registryKey: 'FDID:TN:71333', registryName: 'Cookeville Fire Department',
    transactionId: 'cookeville-council-2026-03-19-6d', title: 'ZOLL X Series monitor defibrillator',
    supplier: 'ZOLL Medical Corporation', amount: 45728.94,
    details: 'Council approved the Fire Department’s sole source purchase of one monitor. The matching staff recommendation in Appendix 6D specifies the $45,728.94 package.',
    reviewedProjectContext:{procurementMethod:'sole-source',scopeId:'6D:monitor',restrictionDisposition:'restricted',
      restrictionsCheckedOn:'2026-03-19',restrictionsSourceUrl:'https://www.cookeville-tn.gov/AgendaCenter/ViewFile/Minutes/_03192026-783#page=2',
      restrictionsBasis:'The adopted March 19 consent agenda identifies ZOLL as sole-source provider for one X Series monitor/defibrillator; historical project scope only.'},
    device: { category: 'monitor', manufacturer: 'ZOLL', model: 'X Series', quantity: 1 },
    source: {
      label: 'Cookeville City Council · March 19 minutes and Appendix 6D', date: '2026-03-19',
      url: 'https://www.cookeville-tn.gov/AgendaCenter/ViewFile/Minutes/_03192026-783#page=2',
    },
  },
  {
    registryKey: 'FDID:OK:72002', registryName: 'Broken Arrow Fire Department',
    transactionId: 'broken-arrow-council-26-1516', title: 'Twelve LIFEPAK 35 cardiac monitors',
    supplier: 'Stryker Emergency Medical Services Equipment', amount: 642760.12,
    details: 'Minutes record a carried consent motion that includes item 26-1516. The matching staff report gives the amount, names the Fire Department’s EMS division, and describes the planned replacement of older monitors under Sourcewell 041823-STY.',
    device: { category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK 35', quantity: 12 },
    source: { label: 'Broken Arrow City Council · October 6 minutes, item 26-1516', date: '2026-10-06', url: brokenArrowCouncilMinutes },
  },
  {
    registryKey: 'FDID:OK:72002', registryName: 'Broken Arrow Fire Department',
    transactionId: 'broken-arrow-council-26-1517', title: 'Three LUCAS mechanical CPR devices',
    supplier: 'Stryker Emergency Medical Services Equipment', amount: 48410.67,
    details: 'Minutes record a carried consent motion that includes item 26-1517. The matching staff report gives the Fire Department package price for three devices, accessories and a four-year service agreement.',
    device: { category: 'cpr', manufacturer: 'Stryker', model: 'LUCAS', quantity: 3 },
    source: { label: 'Broken Arrow City Council · October 6 minutes, item 26-1517', date: '2026-10-06', url: brokenArrowCouncilMinutes },
  },
  {
    registryKey: 'FDID:CA:07090', registryName: 'Contra Costa County Fire Protection District',
    transactionId: 'contra-costa-board-25-683', title: 'LIFEPAK maintenance agreement authorization',
    supplier: 'Stryker Sales, LLC', amount: 100900,
    details: 'The board authorized the fire chief to execute a maintenance agreement of up to $100,900 with a stated term from January 2025 through December 2027. Fifteen units are within the authorized service scope. Execution, payment and in-service inventory are unverified.',
    source: {
      label: 'Contra Costa County Board of Supervisors · approved file 25-683', date: '2025-02-25',
      url: 'https://contra-costa.legistar.com/LegislationDetail.aspx?GUID=1788272F-9372-4736-9FA9-28BDEB9B5771&ID=7146041&Options=&Search=',
    },
  },
  {
    registryKey: 'FDID:CA:30060', registryName: 'Orange Fire Department',
    transactionId: 'orange-council-25-0359', title: 'EMS supplies, equipment and preventive maintenance',
    supplier: 'Zoll Medical Corporation', amount: 40000,
    details: 'The city council approved a combined FY2025–26 blanket order authorization. The amount covers the service and supplies package. Specific device quantities, receipts and payments are unverified.',
    source: {
      label: 'Orange City Council · approved file 25-0359', date: '2025-06-24',
      url: 'https://cityoforange.legistar.com/LegislationDetail.aspx?FullText=1&GUID=9D537F6C-2EE3-4AFE-9B26-4916AE616DFE&ID=7443933&Options=&Search=',
    },
  },
];

export const municipalProcurementDecisions: ProviderEvidence[] = approvals.map(({
  registryKey, registryName, transactionId, title, supplier, amount, details, source, device, reviewedProjectContext,
}) => ({
  registryKey,
  registryName,
  equipment: device && [{ ...device, supplier, status: 'Purchase approved', approvedOn: source.date, details, source,
    assetContext:{scope:'department-allocation',quantityBasis:'authorized',capitalProject:{projectId:transactionId,sourceRecordId:transactionId,relationship:'exact-project',stage:'authorization',eventOn:source.date,fundingStatus:'authorized',packageAmount:amount,fundingBasis:'Council or board authorization, not paid expenditure or current balance.',procurementMethod:transactionId==='cookeville-council-2026-03-19-6d'?'sole-source':/Sourcewell/.test(details)?'cooperative':'named-vendor',purpose:transactionId==='broken-arrow-council-26-1516'?'replacement':'unreported',authority:'Approving council or board identified in cited record',limitation:'Order, receipt, deployment and open competition not established.',...reviewedProjectContext}} }],
  procurement: [{
    evidenceId: `${transactionId}-approval`, transactionId, title, supplier, amount,
    status: 'Approved', eventDate: source.date, amountBasis: 'Authorization', details, source,
    retrievedOn: '2026-11-30',
  }],
}));
