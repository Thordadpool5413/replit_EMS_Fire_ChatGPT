import type { ReviewedStateAwardLink } from './stateEmsAwardTypes';

// These are explicit document-row reviews, not a reusable recipient-name crosswalk.
// New document hashes/amendments require a new review.
const fl = 'FL:sha256:d81ae05dac8db6f1e8384955daaf5e6f7537ce832061751873bd6c23fd42353d:';
const va = 'VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:';
const packet = 'https://www.bakercountyfl.org/board/agenda/CountyCommission_2172026_1.pdf';
export const reviewedStateAwardLinks: ReviewedStateAwardLink[] = [
  ...[
    ['row-1', 'FDID:FL:52021', 'Baker County Fire Rescue Department'],
    ['row-2', 'FDID:FL:52021', 'Baker County Fire Rescue Department'],
    ['row-19', 'FDID:FL:02072', 'Jacksonville Fire and Rescue'],
    ['row-21', 'FDID:FL:43041', 'Laurel Hill Volunteer Fire Department'],
    ['row-25', 'FDID:FL:35081', 'Madison County Fire Rescue'],
  ].map(([rowId, providerKey, providerName]) => ({
    recordId: fl + rowId, providerKey, providerName, reviewedOn: '2026-11-29',
    method: 'Public-source review by Replit Agent: retained the existing individually imported department identity and award purpose from the county packet; compared the exact project row against the live Florida Health schedule. Not a user fact confirmation.',
    evidenceUrls: [packet, 'https://www.floridahealth.gov/wp-content/uploads/2026/02/ems-matching-grants-awarded.pdf'],
  })),
  {
    recordId: va + 'MR-C01/06-26:item-1', providerKey: 'NPI:1134124431',
    providerName: 'RICHMOND AMBULANCE AUTHORITY', reviewedOn: '2026-11-29',
    method: 'Public-source review by Replit Agent: RSAF recipient MR-C01/06-26 identifies Richmond Ambulance Authority. Its official contact page and NPPES organization 1134124431 both report office phone 804-254-1150; NPPES reports Richmond, VA and land ambulance taxonomy. Distinguished from Richmond Ambulance Service Inc. This supports recipient identity only, not current licensure or delivered equipment. Not a user fact confirmation.',
    evidenceUrls: [
      'https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf#page=25',
      'https://raaems.org/contact/',
      'https://npiregistry.cms.hhs.gov/api/?version=2.1&number=1134124431',
    ],
  },
];
