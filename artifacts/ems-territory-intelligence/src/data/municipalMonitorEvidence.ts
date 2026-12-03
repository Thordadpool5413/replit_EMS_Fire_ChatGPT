import type { ProviderEvidence, ProviderEvidenceSource } from './providerProfileEvidence';

// Direct official municipal documents; identifiers from the retained native USFA review.
// The build must confirm each exact identity and county before release.
const shaker: ProviderEvidenceSource = {
  label: 'Shaker Heights council minutes, ordinance 26-39', date: '2026-04-27',
  url: 'https://www.shakerheightsoh.gov/AgendaCenter/ViewFile/Minutes/_04272026-1622#page=2',
};
const dearborn: ProviderEvidenceSource = {
  label: 'Dearborn council minutes, unanimously adopted resolution 1-47-26', date: '2026-01-27',
  url: 'https://dearborn.gov/sites/default/files/2026-01/Jan.%2027%2C%202026%20-%20Council%20Meeting%20Minutes.pdf#page=12',
};
const brownsville: ProviderEvidenceSource = {
  label: 'Brownsville commission agenda preview for December 1', date: '2026-11-27',
  url: 'https://www.brownsvilletx.gov/m/Newsflash/Home/Detail/3641',
};
export const municipalMonitorEvidence: ProviderEvidence[] = [
  {
    registryKey: 'FDID:OH:18084', registryName: 'Shaker Heights Fire Department',
    equipment: [{ category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK 35', supplier: 'Stryker Corporation', quantity: 5,
      status: 'Purchase approved', approvedOn: '2026-04-27', details: 'Five monitors authorized with seven years of maintenance; prior cardiac devices were reported ten years old and out of warranty. Delivery, actual payment and current inventory are unverified.', source: shaker }],
    procurement: [{ evidenceId: 'shaker-heights-ordinance-26-39-approval', transactionId: 'shaker-heights-ordinance-26-39', title: 'Five LIFEPAK 35 monitors and maintenance',
      status: 'Approved', supplier: 'Stryker Corporation', eventDate: '2026-04-27', amount: 349793.4, amountBasis: 'Authorization',
      details: 'Ordinance 26-39 authorizes the purchase and seven-year maintenance package. Neither receipt nor payment is established.', source: shaker, retrievedOn: '2026-12-02' }],
  },
  {
    registryKey: 'FDID:MI:08205', registryName: 'Dearborn Fire Department',
    equipment: [{ category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK 35', supplier: 'Stryker Sales, LLC', quantity: 10,
      status: 'Purchase approved', approvedOn: '2026-01-27', details: 'Council unanimously authorized the contract subject to legal review and compliance. Contract execution, receipt and payment are unverified.', source: dearborn }],
    procurement: [{ evidenceId: 'dearborn-resolution-1-47-26-approval', transactionId: 'dearborn-council-2026-01-27-item-18', title: 'Ten LIFEPAK 35 monitors, accessories and service',
      status: 'Approved', supplier: 'Stryker Sales, LLC', eventDate: '2026-01-27', amount: 643660, amountBasis: 'Authorization',
      details: 'Resolution 1-47-26 was adopted unanimously. The purchasing agent was authorized to execute a contract subject to legal approval and compliance with specifications. No receipt or payment established.', source: dearborn, retrievedOn: '2026-12-02' }],
  },
  {
    registryKey: 'FDID:TX:BV701', registryName: 'Brownsville Fire Department',
    equipment: [{ category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK 35', supplier: 'Stryker Sales LLC', quantity: 20,
      status: 'Proposed purchase', details: 'The city preview lists twenty monitors and accessories for consideration on December 1, 2026. Vote, execution, delivery and payment are unverified.', source: brownsville }],
    funding: [{ title: 'Proposed twenty LIFEPAK 35 monitors and accessories', status: 'Requested', amount: 900000,
      transactionId: 'brownsville-commission-2026-12-01-lp35', basis: 'Proposed package amount; agenda preview only. No award or expenditure established.', source: brownsville }],
  },
];
