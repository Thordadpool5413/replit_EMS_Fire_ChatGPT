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
  // Explicit source-row reviews using the already retained licensing, USFA and
  // department source records. Never reuse these as a name-only crosswalk.
  ...([
    ['row-3','STATE-EMS:FL:license:401','Bradford County Fire Rescue',
      'Exact named Florida Health award recipient and retained state EMS license 401, Starke, Bradford County. No parent municipality or billing identity substitution.',
      'https://www.floridahealth.gov/wp-content/uploads/2025/08/ems-providers.pdf'],
    ['row-24','FDID:FL:23022','Lynn Haven Fire & Emergency Services',
      'Award recipient uses and instead of ampersand. Retained USFA FL:23022 records this exact department in Lynn Haven; retained municipal station directory identifies the department at the same 1412 Pennsylvania Avenue address.',
      'https://www.cityoflynnhaven.gov/569/Our-Stations'],
    ['row-36','FDID:FL:10082','Pembroke Pines Fire Rescue',
      'Named municipal fire department; retained Florida EMS license 621 is already linked to USFA FL:10082, with the same 9500 Pines Boulevard headquarters and retained city station directory. No citywide asset allocation inferred.',
      'https://www.ppines.com/241/Stations-Apparatus'],
  ] as const).map(([rowId,providerKey,providerName,method,url])=>({
    recordId:fl+rowId,providerKey,providerName,reviewedOn:'2026-12-06',
    method:'Retained public-source row identity review: '+method+' Award recipient only; not current inventory, delivery, payment or user confirmation.',
    evidenceUrls:['https://www.floridahealth.gov/wp-content/uploads/2026/02/ems-matching-grants-awarded.pdf#page=1',url],
  })),
  ...([
    ['ES-C02/06-26:item-1','FDID:VA:00102','Greenbackville Volunteer Fire Department, Inc.',10,
      'Exact distinctive recipient name apart from legal suffix; retained USFA VA:00102 identifies Greenbackville, Accomack County, 1479 Stockton Avenue. The existing retained NPPES 1063442424 crosswalk independently resolves to the same department.','https://npiregistry.cms.hhs.gov/provider-view/1063442424'],
    ['BR-C03/06-26:item-1','FDID:VA:01900','Bedford County Department of Fire & Rescue',2,
      'Retained USFA VA:01900 names the county department at 1185 Turning Point Road, Bedford County. The award abbreviates County and spells out and; distinct from Bedford Volunteer Fire Company VA:51500.','https://bcofr.com/'],
    ['BR-C03/06-26:item-2','FDID:VA:01900','Bedford County Department of Fire & Rescue',2,
      'Same individually identified county-department recipient, separately reviewed RSAF item; distinct from Bedford Volunteer Fire Company VA:51500.','https://bcofr.com/'],
    ['BR-C03/06-26:item-3','FDID:VA:01900','Bedford County Department of Fire & Rescue',3,
      'Same individually identified county-department recipient, separately reviewed RSAF item; distinct from Bedford Volunteer Fire Company VA:51500.','https://bcofr.com/'],
  ] as const).map(([rowId,providerKey,providerName,page,method,url])=>({
    recordId:va+rowId,providerKey,providerName,reviewedOn:'2026-12-06',
    method:'Retained public-source row identity review: '+method+' Award recipient only; not current inventory, delivery, payment or user confirmation.',
    evidenceUrls:['https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf#page='+page,url],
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
