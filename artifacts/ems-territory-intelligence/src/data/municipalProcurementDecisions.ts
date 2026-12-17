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


// Municipal records preserve dated fleet evidence, budget decisions, and procurement
// stage independently. Shared transaction IDs prevent treating one authorization as
// two independent monetary events. No proposed device is placed into installed stock.
const waterfordDecision:ProviderEvidenceSource={label:'Waterford Township Board minutes, item 11.4',date:'2026-03-09',url:'https://www.waterfordmi.gov/AgendaCenter/ViewFile/Minutes/_03092026-1603#page=10'};
const tetonDecision:ProviderEvidenceSource={label:'Teton County Board of County Commissioners minutes, item 11',date:'2026-10-06',url:'https://archive.tetonwyo.org/AgendaCenter/ViewFile/Minutes/_10062026-3136#page=1'};
const tetonStaff:ProviderEvidenceSource={label:'Teton County Fire/EMS mechanical chest compression device staff report and quote 11267433',date:'2026-10-06',url:'https://tetoncountywy.gov/DocumentCenter/View/42346/100611-Mechanical-Chest-Compression-Device#page=1'};
const fresnoBudget:ProviderEvidenceSource={label:'Fresno FY2025–2026 adopted budget, City Council motion 12, p. B-11',date:'FY2026',url:'https://www.fresno.gov/wp-content/uploads/2025/10/FY-2026-Adopted-Budget.pdf#page=88'};
const redmondStaff:ProviderEvidenceSource={label:'Redmond Fire & Rescue staff recommendation submitted February 12, board packet February 18',date:'2026-02-12',url:'https://www.rdmfire-or.gov/files/f2bf951ce/RFR%2BBoard%2BPacket%2BFebruary%2B18%2C%2B2026.pdf#page=26'};
const redmondQuote:ProviderEvidenceSource={label:'Redmond Fire & Rescue board packet, Stryker quote 11190796, version 1',date:'2026-02-05',url:'https://www.rdmfire-or.gov/files/f2bf951ce/RFR%2BBoard%2BPacket%2BFebruary%2B18%2C%2B2026.pdf#page=27'};
const waterfordId='waterford-board-2026-03-09-item-11-4';
const tetonId='teton-bcc-2026-10-06-item-11';
const redmondId='redmond-board-2026-02-18-ems-equipment';
const redmondProject:EquipmentCapitalProject={
 projectId:redmondId,sourceRecordId:'11190796-v1',relationship:'exact-project',stage:'proposal',eventOn:'2026-02-05',scopeId:'ems-equipment-package',
 fundingStatus:'budget-identified',packageAmount:574341,fundingBasis:'Vendor quote totals $574,341 including equipment, proposed service and data products, credits and shipping. Staff separately requested $400,000 from the capital budget; these amounts are not additive and the difference is unresolved.',
 procurementMethod:'named-vendor',authority:'Redmond Fire & Rescue Board',limitation:'Quote expired April 30, 2026. Final approval, financing, order, delivery, service contract execution and available balance are not established.'
};
const documentaryLifecycleRecords:ProviderEvidence[]=[
 {registryKey:'FDID:MI:06342',registryName:'Charter Township of Waterford',
 equipment:[{
  category:'cpr',model:'LUCAS',quantity:5,status:'In service reported',
  details:'March 9 minutes describe five older LUCAS devices in service at the time of the board record; trade-in was proposed. Model version, actual retirement and current count are not verified.',
  source:waterfordDecision,assetContext:{scope:'response-fleet',quantityBasis:'dated-inventory',events:[{kind:'in-service',date:'2026-03-09',note:'Five older devices reported in service in the board record; subsequent retirement not confirmed.'}]}
 },{
  category:'cpr',model:'LUCAS v3.1',manufacturer:'Stryker',quantity:5,status:'Purchase approved',approvedOn:'2026-03-09',
  details:'Conditional release of $99,382.20 approved for five replacement systems and accessories, net of $15,000 trade-in credit and including $1,660.45 shipping. Exact device-only quoted price $20,716 each; no receipt or installation established.',
  source:waterfordDecision,assetContext:{scope:'department-allocation',quantityBasis:'authorized',events:[{kind:'replacement-authorized',date:'2026-03-09',note:'Conditional approval for five replacement units.'}],capitalProject:{
   projectId:waterfordId,sourceRecordId:waterfordId,relationship:'exact-project',stage:'authorization',eventOn:'2026-03-09',scopeId:'cpr-five-replacements',purpose:'replacement',reason:'Board record identifies five older in-service units for trade-in.',intendedApparatus:'Frontline ALS units (planned assignment only)',fundingStatus:'authorized',packageAmount:99382.20,fundingBasis:'FY2026 Fire Department expenditure line 97125; release subject to counsel review and acceptable vendor contract revisions.',procurementMethod:'unreported',authority:'Waterford Township Board of Trustees',limitation:'Conditional approval only; do not treat as contract execution, payment, available balance, deployment, or open solicitation.'
  }}
 }],funding:[{title:'Conditional release of FY2026 fire budget funds for LUCAS replacements',amount:99382.20,status:'Approved',fiscalYear:2026,transactionId:waterfordId,basis:'Conditional release from expenditure line 97125, not an actual disbursement or independent additional appropriation.',source:waterfordDecision}],
 procurement:[{evidenceId:waterfordId+'-approval',transactionId:waterfordId,title:'Five replacement LUCAS systems and accessories',status:'Approved',eventDate:'2026-03-09',amount:99382.20,amountBasis:'Authorization',details:'Board approved release from existing fire budget subject to legal review and acceptable revisions to vendor terms.',source:waterfordDecision,retrievedOn:'2026-12-16'}]},
 {registryKey:'FDID:WY:39405',registryName:'Jackson Hole Fire/EMS',
 equipment:[{
  category:'cpr',manufacturer:'Stryker',model:'LUCAS',status:'In service reported',details:'Fire/EMS staff reported LUCAS systems already used on ambulances. The reported expansion to a sixth ambulance does not establish a precise installed device count or the current status of any individual device.',
  source:tetonStaff,assetContext:{scope:'response-fleet',quantityBasis:'unresolved',events:[{kind:'in-service',date:'2026-10-06',note:'Dated staff report describes existing ambulance equipment; no independently documented total.'}]}
 },{
  category:'cpr',model:'LUCAS 3 v3.1',manufacturer:'Stryker',supplier:'Stryker',quantity:1,status:'Purchase approved',approvedOn:'2026-10-06',
  details:'Board approved one system plus battery, power supply and shipping for the sixth ambulance received June 2026. The cited supplier quote specifies the model and quantity; ambulance receipt is not device receipt.',
  source:tetonDecision,assetContext:{scope:'department-allocation',quantityBasis:'authorized',capitalProject:{
   projectId:tetonId,sourceRecordId:tetonId,relationship:'exact-project',stage:'authorization',eventOn:'2026-10-06',scopeId:'sixth-ambulance-cpr',purpose:'acquisition',intendedApparatus:'Sixth Fire/EMS ambulance (intended only)',fundingStatus:'authorized',packageAmount:20366.29,fundingBasis:'Opioid Settlement account; no impact on FY27 CIP as reported by staff.',procurementMethod:'sole-source',authority:'Teton County Board of County Commissioners',restrictionDisposition:'restricted',restrictionsCheckedOn:'2026-10-06',restrictionsSourceUrl:'https://tetoncountywy.gov/DocumentCenter/View/42346/100611-Mechanical-Chest-Compression-Device#page=1',restrictionsBasis:'Staff report and attached justification identify Stryker as sole supplier for this historical LUCAS purchase.',limitation:'Approval is not order, delivery, installation, expenditure, current funding balance or an active opportunity.'
  }}
 }],funding:[{title:'Opioid Settlement funds authorized for one mechanical chest compression system',amount:20366.29,status:'Approved',transactionId:tetonId,basis:'Board-approved purchase using the separate settlement account, not payment or a currently available balance.',source:tetonDecision}],
 procurement:[{evidenceId:tetonId+'-approval',transactionId:tetonId,title:'Mechanical chest compression system',status:'Approved',eventDate:'2026-10-06',supplier:'Stryker',amount:20366.29,amountBasis:'Authorization',details:'County approved the staff recommendation for one system using Opioid Settlement funds; quote and sole-source basis retained in fleet evidence.',source:tetonDecision,retrievedOn:'2026-12-16'}]},
 {registryKey:'FDID:CA:10030',registryName:'City of Fresno Fire Department',
 funding:[{title:'FY2026 LUCAS device funding for Fire Station 2',amount:20000,status:'Approved',fiscalYear:2026,transactionId:'fresno-fy2026-motion-12',basis:'Adopted budget reports a budget-neutral $20,000 reallocation within City Council District 2 operating appropriations for a device intended for Fire Station 2. Not an additional appropriation, purchase approval, installation or verified uncommitted balance.',source:fresnoBudget}]},
 {registryKey:'FDID:OR:00538',registryName:'Redmond Fire & Rescue',
 equipment:[{
  category:'monitor',status:'In service reported',details:'Fire Chief staff report describes the response defibrillators as more than ten years old when reported, beyond the stated seven-year lifecycle, with parts and service support no longer available. Exact age, count, make and retirement dates are not established from the staff report.',
  source:redmondStaff,assetContext:{scope:'response-fleet',quantityBasis:'unresolved',events:[{kind:'in-service',date:'2026-02-12',note:'Existing response defibrillators described in dated staff report.'}]}
 },{
  category:'monitor',model:'LIFEPAK 35',manufacturer:'Stryker',supplier:'Stryker Sales, LLC',quantity:9,status:'Proposed purchase',details:'Vendor quote lists nine monitor/defibrillators, plus proposed trade-in credits for six LIFEPAK 15 V1 and three LIFEPAK 15 V4 High devices. Neither the trade-in proposal nor the new quote establishes installed inventory. Proposed ProCare covers nine monitors for 48 months; execution and actual service dates are unverified.',
  source:redmondQuote,assetContext:{scope:'department-allocation',quantityBasis:'requested',capitalProject:{...redmondProject,purpose:'replacement',reason:'Staff reported aging and unsupported response defibrillators.'},events:[{kind:'replacement-proposed',date:'2026-02-05',note:'Nine units proposed in the vendor quote; final purchase not verified.'}]}
 },{
  category:'cpr',model:'LUCAS 3 v3.1',manufacturer:'Stryker',supplier:'Stryker Sales, LLC',quantity:3,status:'Proposed purchase',details:'Same vendor quote lists three systems, a proposed trade-in credit for one LUCAS 2 and proposed 48-month ProCare coverage for three devices. No executed service term or actual replacement quantity established.',
  source:redmondQuote,assetContext:{scope:'department-allocation',quantityBasis:'requested',capitalProject:{...redmondProject,purpose:'unreported'}}
 }],funding:[{title:'EMS equipment capital-budget expenditure request',amount:400000,status:'Requested',transactionId:redmondId,basis:'Staff requested board approval to expend $400,000 from district capital funding after an unsuccessful 2024 AFG application. This is the expenditure request, not the $574,341 vendor package quote, an award or a verified available balance.',source:redmondStaff}]}
];

export const municipalProcurementDecisions: ProviderEvidence[] = approvals.map<ProviderEvidence>(({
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
})).concat(documentaryLifecycleRecords);
