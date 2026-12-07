import type { ProviderEvidence, ProviderEvidenceSource } from './providerProfileEvidence';

const approvedMinutes = {
  label: 'Durham County commissioners · April 13 approved minutes', date: '2026-04-13',
  url: 'https://dconc.gov/Board-of-Commissioners1/Agendas-and-Minutes/2026/4.13.2026-RS.pdf#page=34',
} satisfies ProviderEvidenceSource;

const stateDirectory = {
  label: 'North Carolina OSFM directory · Durham County EMS, FDID 03252', date: '2026-11-04',
  url: 'https://www.ncosfm.gov/nc-fire-department-rescue-ems-directory-including-fdid/open#page=32',
} satisfies ProviderEvidenceSource;

const countyEms = {
  label: 'Durham County · Office of Emergency Services, EMS division (retrieved November 30)', date: '2026-11-30',
  url: 'https://dconc.gov/Emergency-Services/Administration/About-Us/About-EMS',
} satisfies ProviderEvidenceSource;

const monitorAuthorization = 'The board approved the combined monitor and AED authorization for the county EMS division. The schedule assigns $2,739,043.70 to monitors and $40,525.68 to AEDs. Receipt, payment, installation and the in-service count are unverified.';

export const durhamCountyEmsEvidence: ProviderEvidence = {
  registryKey: 'NPI:1437159613',
  registryName: 'COUNTY OF DURHAM FINANCE DEPT',
  reportedNames: ['Durham County EMS', 'COUNTY OF DURHAM FINANCE DEPT'],
  identitySources: [stateDirectory, countyEms],
  equipment: [
    {
      category: 'monitor', manufacturer: 'Stryker', model: 'LIFEPAK 35', quantity: 55, supplier: 'Stryker',
      status: 'Purchase approved', approvedOn: approvedMinutes.date, details: monitorAuthorization, source: approvedMinutes,
      assetContext:{scope:'department-allocation',quantityBasis:'authorized',capitalProject:{projectId:'durham-county-26-0145',sourceRecordId:'26-0145',relationship:'exact-project',stage:'authorization',eventOn:approvedMinutes.date,scopeId:'26-0145-monitor',fundingStatus:'authorized',packageAmount:2779569.38,fundingBasis:'Combined monitor and AED authorization; never sum across categories. Not paid expenditure or available funding.',procurementMethod:'named-vendor',authority:'Durham County Board of Commissioners',limitation:'Authorized 55 LIFEPAK 35 devices; order, delivery, installation and remaining quantities unverified.'}},
    },
    {
      category: 'aed', manufacturer: 'Stryker', model: 'LIFEPAK CR2', quantity: 26, supplier: 'Stryker',
      status: 'Purchase approved', approvedOn: approvedMinutes.date, details: monitorAuthorization, source: approvedMinutes,
      assetContext:{scope:'department-allocation',quantityBasis:'authorized',capitalProject:{projectId:'durham-county-26-0145',sourceRecordId:'26-0145',relationship:'exact-project',stage:'authorization',eventOn:approvedMinutes.date,scopeId:'26-0145-aed',fundingStatus:'authorized',packageAmount:2779569.38,fundingBasis:'Combined monitor and AED authorization; never sum across categories. Not paid expenditure or available funding.',procurementMethod:'named-vendor',authority:'Durham County Board of Commissioners',limitation:'Authorized 26 LIFEPAK CR2 devices; order, delivery, installation and remaining quantities unverified.'}},
    },
  ],
  procurement: [
    {
      evidenceId: 'durham-county-26-0145-approval', transactionId: 'durham-county-26-0145',
      title: '55 LIFEPAK 35 monitors and 26 LIFEPAK CR2 AEDs',
      status: 'Approved', eventDate: approvedMinutes.date, supplier: 'Stryker',
      amount: 2779569.38, amountBasis: 'Authorization', details: monitorAuthorization,
      source: approvedMinutes, retrievedOn: '2026-11-30',
    },
    {
      evidenceId: 'durham-county-26-0160-approval', transactionId: 'durham-county-26-0160',
      title: 'EMS medical supplies contract amendment',
      status: 'Approved', eventDate: approvedMinutes.date, supplier: 'Boundtree Medical',
      amount: 75000, amountBasis: 'Authorization',
      details: 'The board authorized $75,000 in additional funding for supplies, bringing the authorized contract amount to $450,000. The decision gives the additional authorization. Executed terms, actual payments and individual purchases remain unverified.',
      source: approvedMinutes, retrievedOn: '2026-11-30',
    },
  ],
};
