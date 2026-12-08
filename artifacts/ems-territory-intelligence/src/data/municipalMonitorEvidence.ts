import type { ProviderEvidence, ProviderEvidenceSource } from './providerProfileEvidence';

// Shaker Heights and Dearborn approvals already live in departmentPublishedReports.
// Keep a single source of truth for each approval; retain Brownsville's proposal and later authorization as separate observations.
const brownsville: ProviderEvidenceSource = {
  label: 'Brownsville commission agenda preview for December 1', date: '2026-11-27',
  url: 'https://www.brownsvilletx.gov/m/Newsflash/Home/Detail/3641',
};
const brownsvilleApproval:ProviderEvidenceSource={
  label:'Brownsville city announcement confirming December 1 commission approval',date:'2026-12-03',
  url:'https://www.brownsvilletx.gov/m/Newsflash/Home/Detail/3664',
};
export const municipalMonitorEvidence: ProviderEvidence[] = [
  {
    registryKey: 'FDID:TX:BV701', registryName: 'Brownsville Fire Department',
    equipment: [{ category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK 35', supplier: 'Stryker Sales LLC', quantity: 20,
      status: 'Proposed purchase', assetContext:{scope:'department-allocation',quantityBasis:'requested',capitalProject:{projectId:'brownsville-commission-2026-12-01-lp35',sourceRecordId:'city-preview-3641',relationship:'exact-project',stage:'proposal',eventOn:'2026-11-27',packageAmount:900000,fundingStatus:'requested',procurementMethod:'named-vendor',authority:'City Commission (consideration)',limitation:'Agenda preview only; scheduled consideration is not a purchasing window.'}}, details: 'The city preview lists twenty monitors and accessories for consideration on December 1, 2026.', source: brownsville },
      {category:'monitor',manufacturer:'Stryker',model:'LIFEPAK 35',supplier:'Stryker Sales LLC',quantity:20,status:'Purchase approved',approvedOn:'2026-12-01',
      assetContext:{scope:'department-allocation',quantityBasis:'authorized',capitalProject:{projectId:'brownsville-commission-2026-12-01-lp35',sourceRecordId:'city-announcement-3664',relationship:'exact-project',stage:'authorization',eventOn:'2026-12-01',packageAmount:900000,fundingStatus:'unknown',fundingBasis:'Approved contract package including accessories and 36 months of data services; current funding balance not published.',procurementMethod:'named-vendor',purpose:'acquisition',reason:'Modernize EMS cardiac monitoring equipment.',authority:'City Commission',limitation:'The December 3 announcement confirms contract approval, not signed order, receipt, deployment, incumbent equipment or open competition.'}},
      details:'City confirms commission approved the contract on December 1 for twenty monitors, accessories and a 36-month data subscription. Delivery and payment unverified.',source:brownsvilleApproval}],
    funding: [{ title: 'Proposed twenty LIFEPAK 35 monitors and accessories', status: 'Requested', amount: 900000,
      transactionId: 'brownsville-commission-2026-12-01-lp35', basis: 'Proposed package amount; agenda preview only. See the later contract approval; neither record is expenditure.', source: brownsville }],
    procurement:[{evidenceId:'brownsville-commission-2026-12-01-lp35-approval',transactionId:'brownsville-commission-2026-12-01-lp35',title:'LIFEPAK 35 monitor and data services package',supplier:'Stryker Sales LLC',amount:900000,status:'Approved',eventDate:'2026-12-01',amountBasis:'Authorization',details:'Commission approved the contract for twenty monitors, accessories and 36 months of data solutions. Not a confirmed delivery or payment.',source:brownsvilleApproval,retrievedOn:'2026-12-06'}],
  },
];
