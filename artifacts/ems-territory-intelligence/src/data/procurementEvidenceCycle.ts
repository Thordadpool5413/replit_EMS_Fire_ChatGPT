import type { ProviderEvidence } from './providerProfileEvidence';

/** Public government records only. Shared transaction IDs link—not add to—existing funding observations. */
export const procurementEvidenceCycle: ProviderEvidence[] = [
  {
    registryKey: 'FDID:FL:19182', registryName: 'Brevard County Fire Rescue',
    procurement: [{
      evidenceId: 'brevard-legistar-7981-approval', transactionId: 'brevard-legistar-7981',
      title: 'Six power-load systems and six stretchers', status: 'Approved', eventDate: '2025-05-20',
      amount: 397667.78, amountBasis: 'Authorization', retrievedOn: '2026-11-29',
      details: 'Adopted approval for BCFR in the FY2024–25 vehicle budget. The record anticipates receipt and installation within six months after approval and order placement, but no order, receipt, payment or in-service inventory is established by the approval or its attached quote. The quote names Stryker Sales, LLC as its seller; that is not proof of the awarded or contracted supplier. No delivery or payment fact is added.',
      source: {
        label: 'Brevard commissioners · adopted file 7981, full text', date: '2025-05-20',
        url: 'https://brevardfl.legistar.com/LegislationDetail.aspx?GUID=9F254495-784C-45CB-99E8-095777FDD297&ID=7398381&FullText=1',
        excerpt: 'Request the Board of County Commissioners approve the purchase of six (6) Stryker power load systems and six (6) Stryker stretchers for a total cost of $397,667.78.',
      },
    }],
  },
  {
    registryKey: 'FDID:IL:CS931', registryName: 'Chicago Fire Department',
    procurement: [{
      evidenceId: 'chicago-243444-original-award', transactionId: 'chicago-243444',
      title: 'Portable cardiac monitors/defibrillators and AEDs · contract 243444',
      status: 'Awarded', eventDate: '2023-12-21', supplier: 'ZOLL MEDICAL CORP',
      amount: 10000000, amountBasis: 'Contract ceiling', startsOn: '2023-12-20', endsOn: '2028-12-19',
      retrievedOn: '2026-11-29',
      details: 'City contract register identifies Chicago Fire Department as the original department and specification 1235914. The City payment page separately reports payments under this same transaction; those dated and period-total observations appear in Funding & purchasing with this transaction reference. Up to $10,000,000 is a contract ceiling, not paid expenditure. Payment records do not identify delivered products or quantities, prove current inventory, or establish a later supplier.',
      source: {
        label: 'City of Chicago · original contract 243444', date: '2023-12-21',
        url: 'https://webapps1.chicago.gov/vcsearch/city/contracts/243444',
        excerpt: 'Vendor name: ZOLL MEDICAL CORP. Original Department: CHICAGO FIRE DEPARTMENT. Original award amount: Up To $10,000,000.00. Start Date: 12/20/2023. End Date: 12/19/2028.',
      },
    }],
  },
];
