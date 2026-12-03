import type { ProviderEvidence, ProviderEvidenceSource } from './providerProfileEvidence';

// Shaker Heights and Dearborn approvals already live in departmentPublishedReports.
// Keep a single source of truth for each approval; only add the new Brownsville proposal.
const brownsville: ProviderEvidenceSource = {
  label: 'Brownsville commission agenda preview for December 1', date: '2026-11-27',
  url: 'https://www.brownsvilletx.gov/m/Newsflash/Home/Detail/3641',
};
export const municipalMonitorEvidence: ProviderEvidence[] = [
  {
    registryKey: 'FDID:TX:BV701', registryName: 'Brownsville Fire Department',
    equipment: [{ category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK 35', supplier: 'Stryker Sales LLC', quantity: 20,
      status: 'Proposed purchase', details: 'The city preview lists twenty monitors and accessories for consideration on December 1, 2026. Vote, execution, delivery and payment are unverified.', source: brownsville }],
    funding: [{ title: 'Proposed twenty LIFEPAK 35 monitors and accessories', status: 'Requested', amount: 900000,
      transactionId: 'brownsville-commission-2026-12-01-lp35', basis: 'Proposed package amount; agenda preview only. No award or expenditure established.', source: brownsville }],
  },
];
