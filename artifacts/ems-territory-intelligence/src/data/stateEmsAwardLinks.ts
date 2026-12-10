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
  {
    recordId:fl+'row-20',providerKey:'STATE-EMS:FL:license:10040',providerName:'Jewish Volunteer Ambulance Corps',reviewedOn:'2026-12-09',
    method:'Individual retained source review: Florida 2026 EMS grant row names Jewish Volunteer Ambulance Corp (JVAC); retained Florida Health license 10040 names Jewish Volunteer Ambulance Corps in Boynton Beach, Palm Beach County. The distinctive organization name differs only by final s and abbreviation. No department or site alias redirects the license. Recipient identity only; not a delivery, purchase, current license or inventory claim.',
    evidenceUrls:['https://www.floridahealth.gov/wp-content/uploads/2026/02/ems-matching-grants-awarded.pdf#page=1','https://www.floridahealth.gov/wp-content/uploads/2025/08/ems-providers.pdf'],
  },
  ...([
    ['PI-C03/06-26:item-1','1699812495','BLUE RIDGE VOLUNTEER RESCUE SQUAD INC','Ararat',4],
    ['SC-C01/06-26:item-3','1396035747','CHARLOTTE COUNTY RESCUE SQUAD INC','Keysville',6],
    ['SC-C03/06-26:item-2','1093765976','PRINCE EDWARD VOLUNTEER RESCUE SQUAD, INC','Farmville',25],
    ['MT-C01/06-26:item-1','1295723658','WASHINGTON COUNTY LIFE SAVING CREW INC','Abingdon',31],
  ] as const).map(([rowId,npi,providerName,city,page])=>({
    recordId:va+rowId,providerKey:'NPI:'+npi,providerName,reviewedOn:'2026-12-09',
    method:'Individual retained source review: the Virginia RSAF item names this distinctive recipient; the pinned Virginia NPPES ambulance directory identifies '+providerName+' in '+city+', Virginia, and retained Q4 2026 PECOS enrollment confirms the same organization and NPI. Legal suffix punctuation is not a different entity. No canonical department or site alias redirects this NPI. Recipient identity only; not proof of delivery, purchase, current license or installed equipment.',
    evidenceUrls:['https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf#page='+page,'https://npiregistry.cms.hhs.gov/api/?version=2.1&number='+npi,
      ...(npi==='1295723658'?['https://wclsc.com/','https://wclsc.com/contact/','https://www.vdh.virginia.gov/content/uploads/sites/23/EMS-Agency-Data-Quality-Report-March-2026.pdf']:[])],
  })),

  // Individually corroborated retained Virginia equipment awards, second review batch.
  {"recordId":"VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:RA-C04/06-26:item-1","providerKey":"FDID:VA:15703","providerName":"Amissville Volunteer Fire & Rescue Company","reviewedOn":"2026-12-09","method":"Individual original award recipient review: 14711 Lee Highway, Amissville: agency site and Rappahannock County volunteer association agree with retained USFA; retained NPI 1306230131 aliases to this department, not a second recipient. Recipient identity only; no proof of acquisition, payment, delivery, active license, current inventory, replacement schedule or purchasing delegation.","evidenceUrls":["https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf#page=1","https://www.amissvillevfr.org/","https://www.rappfirerescue.org/"]},
  {"recordId":"VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:BR-C04/06-26:item-1","providerKey":"NPI:1437215704","providerName":"APPOMATTOX COUNTY RESCUE SQUAD INC","reviewedOn":"2026-12-09","method":"Individual original award recipient review: County public safety page uses both Appomattox Volunteer Rescue Squad and Appomattox County Rescue Squad for the EMS organization; its own site identifies the independent volunteer-based squad at 763 Confederate Boulevard. Retained NPPES 1437215704 is the exact operating organization; distinct from the nearby volunteer fire department. Recipient identity only; no proof of acquisition, payment, delivery, active license, current inventory, replacement schedule or purchasing delegation.","evidenceUrls":["https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf#page=2","https://www.appomattoxcountyva.gov/197/Public-Safety","https://www.appomattoxrescue.com/","https://npiregistry.cms.hhs.gov/provider-view/1437215704"]},
  {"recordId":"VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:CS-C03/06-26:item-1","providerKey":"NPI:1912203019","providerName":"BUENA VISTA RESCUE SQUAD INC","reviewedOn":"2026-12-09","method":"Individual original award recipient review: Exact distinctive squad name in award and retained NPPES organization 1912203019, Buena Vista. Municipal Fire and Rescue page separately identifies Buena Vista Rescue Squad, and its published phone agrees with NPPES. Not the separate Buena Vista Fire Department; street-number difference is not resolved by this award review. Recipient identity only; no proof of acquisition, payment, delivery, active license, current inventory, replacement schedule or purchasing delegation.","evidenceUrls":["https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf#page=5","https://bv.sitevision.com/residents/public-safety/fire-rescue/","https://npiregistry.cms.hhs.gov/provider-view/1912203019"]},
  {"recordId":"VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:SC-C01/06-26:item-2","providerKey":"NPI:1396035747","providerName":"CHARLOTTE COUNTY RESCUE SQUAD INC","reviewedOn":"2026-12-09","method":"Individual original award recipient review: Exact same recipient and RSAF application SC-C01/06-26 as the separately reviewed item 3, pinned Virginia NPPES organization in Keysville. This is the distinct original monitor item, not an additional CPR item or merged award. Recipient identity only; no proof of acquisition, payment, delivery, active license, current inventory, replacement schedule or purchasing delegation.","evidenceUrls":["https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf#page=6","https://npiregistry.cms.hhs.gov/provider-view/1396035747"]},
  {"recordId":"VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:TJ-C03/06-26:item-1","providerKey":"FDID:VA:10900","providerName":"Louisa County Department of Fire and Emergency Medical Services","reviewedOn":"2026-12-09","method":"Individual original award recipient review: County department overview spells out Fire and Emergency Medical Services; county directory lists 105 Woolfolk Avenue, Louisa, matching retained USFA VA:10900. County department recipient, not an individual volunteer company or separate rescue squad. Recipient identity only; no proof of acquisition, payment, delivery, active license, current inventory, replacement schedule or purchasing delegation.","evidenceUrls":["https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf#page=20","https://www.louisacounty.gov/153/Fire-EMS-Divisions","https://www.louisacounty.gov/m/directory/department?did=6"]},
  {"recordId":"VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:CR-C01/06-26:item-1","providerKey":"FDID:VA:73000","providerName":"Petersburg Fire, Rescue and Emergency Services","reviewedOn":"2026-12-09","method":"Individual original award recipient review: City Fire Administration page identifies Petersburg Fire, Rescue and Emergency Services at 125 N Union Street, matching retained USFA VA:73000. Award abbreviates municipal department name; no station allocation inferred. Recipient identity only; no proof of acquisition, payment, delivery, active license, current inventory, replacement schedule or purchasing delegation.","evidenceUrls":["https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf#page=24","https://petersburgva.gov/Facilities/Facility/Details/Fire-Administration-9","https://www.petersburgva.gov/155/Fire-Rescue"]},
  {"recordId":"VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:SC-C03/06-26:item-1","providerKey":"NPI:1093765976","providerName":"PRINCE EDWARD VOLUNTEER RESCUE SQUAD, INC","reviewedOn":"2026-12-09","method":"Individual original award recipient review: Exact same recipient and RSAF application SC-C03/06-26 as separately reviewed item 2, pinned Virginia NPPES organization in Farmville. Distinct original monitor item; preserve separate CPR award. Recipient identity only; no proof of acquisition, payment, delivery, active license, current inventory, replacement schedule or purchasing delegation.","evidenceUrls":["https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf#page=24","https://npiregistry.cms.hhs.gov/provider-view/1093765976"]},
  {"recordId":"VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:WV-C02/06-26:item-1","providerKey":"FDID:VA:77500","providerName":"Salem Fire & EMS Department","reviewedOn":"2026-12-09","method":"Individual original award recipient review: City department EMS page identifies Fire-EMS at 216 South Broad Street, Salem, matching retained USFA VA:77500. Recipient identity only; the independent apparatus description is not evidence of delivery of this monitor award. Recipient identity only; no proof of acquisition, payment, delivery, active license, current inventory, replacement schedule or purchasing delegation.","evidenceUrls":["https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf#page=26","https://www.salemva.gov/229/Emergency-Medical-Services"]},
  {"recordId":"VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:TI-C01/06-26:item-1","providerKey":"FDID:VA:80000","providerName":"Suffolk Fire Department","reviewedOn":"2026-12-09","method":"Individual original award recipient review: City department site identifies Suffolk Fire & Rescue at 300 Kings Fork Road, matching retained USFA VA:80000. City department is distinct from its volunteer companies; award does not assign devices to those stations. Recipient identity only; no proof of acquisition, payment, delivery, active license, current inventory, replacement schedule or purchasing delegation.","evidenceUrls":["https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf#page=28","https://www.suffolkva.us/220/Fire-Rescue"]},
  {"recordId":"VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:MT-C05/06-26:item-1","providerKey":"FDID:VA:17303","providerName":"Town of Chilhowie Fire & EMS Department","reviewedOn":"2026-12-09","method":"Individual original award recipient review: Department facilities page gives 315 East Lee Highway, Chilhowie, matching retained USFA VA:17303 and the exact town department name. Not the separately named ambulance organization in Abingdon. Recipient identity only; no proof of acquisition, payment, delivery, active license, current inventory, replacement schedule or purchasing delegation.","evidenceUrls":["https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf#page=28","https://chilhowiefireva.org/about/facilities/"]},
];
