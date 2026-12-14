import type { ReviewedStateAwardLink } from './stateEmsAwardTypes';

const documentId = 'ID:sha256:5cbc79aaef5e45da97d422b1fad2211a3379777254682f148a3c6cb2913d02ba:';
const vehicleReportDocumentId = 'ID:sha256:69fbb80ffe27ceaba58581ce78f3ae2bee59cfcea3ff80a3fc0e1ec40539b69b:';
const directory = 'https://doi.idaho.gov/state-fire-marshal/fire-department-directory/';
const agencies = 'https://ems.idaho.gov/agencies/';
const award = 'https://ems.idaho.gov/wp-content/uploads/2026/06/FY2025-Award-List-Final.pdf';
const vehicleReport = 'https://ems.idaho.gov/wp-content/uploads/2026/06/FY22-FY26-EMSAVE-Report_Final.pdf';

/**
 * Individually reviewed award rows, not an automatic name crosswalk.
 * Fire recipients are checked against the official directory and state-qualified
 * USFA identity. EMS recipients require an exact, unique NPI organization/location
 * match plus the Idaho grant program's licensed-agency scope. Ambiguous identities,
 * stations, shared buyers and neighboring agencies do not inherit these awards.
 */
export const reviewedIdahoAwardLinks: ReviewedStateAwardLink[] = [
  ...[
  ['vehicles-2', '85334', 'Cascade Rural Fire Protection District', 'Cascade Fire Protection District', '109 E. Pine Street', 'Cascade'],
  ['vehicles-5', '03340', 'Meadows Valley Fire Protection District', 'Meadows Valley Rural Fire District', '200 Highway 95', 'New Meadows'],
  ['equipment-1', '11101', 'Blackfoot Fire Department', 'Blackfoot Fire Department', '225 N. Ash Street', 'Blackfoot'],
  ['equipment-2', '31201', 'City of Burley Fire Department', 'Burley Fire Department', '1235 Miller Avenue', 'Burley'],
  ['equipment-4', '85334', 'Cascade Rural Fire Protection District', 'Cascade Fire Protection District', '109 E. Pine Street', 'Cascade'],
  ['equipment-8', '13306', 'Sun Valley Fire Department', 'Sun Valley Fire Department', '100 Arrowleaf Road', 'Sun Valley'],
  ['equipment-14', '85304', 'Donnelly Rural Fire Protection District', 'Donnelly Rural Fire Protection District', '244 W. Roseberry Road', 'Donnelly'],
  ['equipment-23', '13203', 'Ketchum Fire Department', 'Ketchum Fire Department', '480 East Avenue North', 'Ketchum'],
  ['equipment-25', '69201', 'Lewiston Fire Department', 'Lewiston Fire Department', '1245 Idaho Street', 'Lewiston'],
  ['equipment-28', '67336', 'Minidoka County Fire Protection District', 'Minidoka County Fire Protection District', '1120 21st Street', 'Heyburn'],
  ['equipment-39', '79234', 'Shoshone County Fire Protection District #2', 'Shoshone County Fire Protection District 2', '14 W. Market Street', 'Kellogg'],
  ['equipment-42', '81334', 'Teton County Fire Protection District', 'Teton County Fire & Rescue', '911 N. Highway 33', 'Driggs'],
].map(([rowId, fdid, providerName, directoryName, address, city]) => ({
  recordId: documentId + rowId, providerKey: 'FDID:ID:' + fdid, providerName,
  reviewedOn: '2026-11-30',
  method: `Public-source identity review by Replit Agent, not user confirmation: exact pinned FY2025 EMSAVE row recipient compared with Idaho Fire Marshal directory "${directoryName}", ${address}, ${city}, Idaho, and the same organization/locality/street in USFA ID:${fdid}. Name variants are retained; this establishes award recipient identity only, not current inventory, payment, delivery, supplier or service area.`,
  evidenceUrls: [award + '#page=1', directory],
})),
  {
  recordId: documentId + 'vehicles-1',
  providerKey: 'NPI:1962485946',
  providerName: 'BANNOCK COUNTY AMBULANCE DISTRICT',
  reviewedOn: '2026-11-30',
  method: 'Public-source identity review by Replit Agent, not user confirmation: the FY2022–2026 EMSAVE report names Bannock County Ambulance District in Bannock County; the report identifies recipients as licensed Idaho EMS agencies. The exact organization name in CMS NPPES NPI 1962485946 reports Pocatello, Idaho and ambulance taxonomy, consistent with the existing Bannock County profile. Award recipient identity only; no purchase, payment, delivery, inventory or supplier is inferred.',
  evidenceUrls: [
    vehicleReport + '#page=8',
    'https://ems.idaho.gov/agencies/',
    'https://npiregistry.cms.hhs.gov/api/?version=2.1&number=1962485946',
  ],
  },
  ...([
  ['vehicles-FY2022-1', 'NPI:1962485946', 'BANNOCK COUNTY AMBULANCE DISTRICT', 'Bannock', 'Bannock County Ambulance District'],
  ['vehicles-FY2022-2', 'FDID:ID:11101', 'Blackfoot Fire Department', 'Bingham', 'Blackfoot Fire Department'],
  ['vehicles-FY2022-9', 'FDID:ID:85334', 'Cascade Rural Fire Protection District', 'Valley', 'Cascade Fire Protection District'],
  ['vehicles-FY2024-1', 'NPI:1861558868', 'COUNCIL VALLEY AMBULANCE', 'Adams', 'Council Valley Ambulance'],
  ['vehicles-FY2026-2', 'FDID:ID:15311', 'Garden Valley Fire Protection District', 'Boise', 'Garden Valley Fire Protection District'],
  ['vehicles-FY2026-4', 'FDID:ID:47323', 'Hagerman Fire Protection District', 'Gooding', 'Hagerman Fire Protection District'],
  ] as const).map(([rowId, providerKey, providerName, county, directoryName]) => {
  const isNpi = providerKey.startsWith('NPI:');
  const npi = isNpi ? providerKey.slice(4) : '';
  const reportPageByRowId: Record<string, number> = {
    'vehicles-FY2022-1': 11,
    'vehicles-FY2022-2': 11,
    'vehicles-FY2022-9': 11,
    'vehicles-FY2024-1': 9,
    'vehicles-FY2026-2': 7,
    'vehicles-FY2026-4': 7,
  };
  const evidenceUrls = isNpi
    ? [
        vehicleReport + '#page=' + reportPageByRowId[rowId],
        agencies,
        'https://npiregistry.cms.hhs.gov/api/?version=2.1&number=' + npi,
      ]
    : [vehicleReport + '#page=' + reportPageByRowId[rowId], directory];
  const method = isNpi
    ? `Public-source identity review by Replit Agent, not user confirmation: the report names "${directoryName}" in ${county} County and describes the recipient cohort as currently licensed Idaho EMS agencies. CMS NPPES NPI ${npi} reports the exact organization name, Idaho location and ambulance taxonomy; this exact name/location has one matching canonical EMS profile. This is an award-recipient link, not a service-area assertion or proof of purchase, payment, vehicle delivery, supplier or current inventory.`
    : `Public-source identity review by Replit Agent, not user confirmation: the report names "${directoryName}" in ${county} County; Idaho Fire Marshal's directory confirms the same department and locality, and the state-qualified USFA department record has the same name and county. This is an award-recipient link, not a service-area assertion or proof of purchase, payment, vehicle delivery, supplier or current inventory.`;
  return {
    recordId: vehicleReportDocumentId + rowId, providerKey, providerName,
    reviewedOn: '2026-11-30', method, evidenceUrls,
  };
  }),
  // December 9 exact retained state award, NPPES and PECOS organization reviews.
  ...([
    ['equipment-10','1841291630','CLARK FORK VALLEY AMBULANCE SERVICE, INC.','Clark Fork'],
    ['equipment-13','1720082712','DEARY AMBULANCE','Deary'],
    ['equipment-37','1174130074','SHOSHONE COUNTY AMBULANCE SERVICE DISTRICT','Osburn'],
  ] as const).map(([rowId,npi,providerName,city])=>({
    recordId:documentId+rowId,providerKey:'NPI:'+npi,providerName,reviewedOn:'2026-12-09',
    method:'Individual retained source review: the FY2025 EMSAVE equipment row names this recipient; the pinned Idaho NPPES ambulance taxonomy directory identifies '+providerName+' in '+city+', Idaho, and the retained Q4 2026 PECOS organization enrollment names the same NPI. No canonical department or site alias overrides this identity. This supports the award-recipient relationship only, not a current license determination, current inventory, payment, purchase, delivery or supplier.',
    evidenceUrls:[award+'#page=1',agencies,'https://npiregistry.cms.hhs.gov/api/?version=2.1&number='+npi],
  })),
  // Original FY2027 award edition, independently reviewed recipients only.
  {"recordId":"ID:sha256:c66b6d78c24a45ac2f16f16b769e4e2ba3cc8975b78a1c4db6edebd4680fe9f4:equipment-3","providerKey":"FDID:ID:31201","providerName":"City of Burley Fire Department","reviewedOn":"2026-12-14","method":"Individual source review: The official state directory and retained USFA identity identify the Burley department at 1235 Miller Avenue, with existing NERIS alias FD16031364. Award recipient only; not proof of current license, delivery, purchase, payment, supplier, available funding or inventory.","evidenceUrls":["https://ems.idaho.gov/wp-content/uploads/2026/06/Award-List-Published-062926.pdf#page=1","https://doi.idaho.gov/state-fire-marshal/fire-department-directory/"]},
  {"recordId":"ID:sha256:c66b6d78c24a45ac2f16f16b769e4e2ba3cc8975b78a1c4db6edebd4680fe9f4:equipment-8","providerKey":"NPI:1841291630","providerName":"CLARK FORK VALLEY AMBULANCE SERVICE, INC.","reviewedOn":"2026-12-14","method":"Individual source review: The prior individually reviewed FY2025 recipient is the same retained Idaho organization and NPI with ambulance taxonomy, corroborated by the HHS administrative decision and county ambulance district source; not the fire department. Award recipient only; not proof of current license, delivery, purchase, payment, supplier, available funding or inventory.","evidenceUrls":["https://ems.idaho.gov/wp-content/uploads/2026/06/Award-List-Published-062926.pdf#page=1","https://www.hhs.gov/about/agencies/dab/decisions/alj-decisions/2025/alj-cr6704/index.html","https://www.bonnercountyid.gov/departments/ambulancedistrict","https://npiregistry.cms.hhs.gov/api/?version=2.1&number=1841291630"]},
  {"recordId":"ID:sha256:c66b6d78c24a45ac2f16f16b769e4e2ba3cc8975b78a1c4db6edebd4680fe9f4:equipment-9","providerKey":"NPI:1720082712","providerName":"DEARY AMBULANCE","reviewedOn":"2026-12-14","method":"Individual source review: The exact FY2027 name matches the prior individually reviewed FY2025 Idaho recipient and the retained Idaho NPPES ambulance taxonomy and Q4 2026 PECOS organization identity, with no overriding department alias. Award recipient only; not proof of current license, delivery, purchase, payment, supplier, available funding or inventory.","evidenceUrls":["https://ems.idaho.gov/wp-content/uploads/2026/06/Award-List-Published-062926.pdf#page=1","https://ems.idaho.gov/agencies/","https://npiregistry.cms.hhs.gov/api/?version=2.1&number=1720082712"]},
  {"recordId":"ID:sha256:c66b6d78c24a45ac2f16f16b769e4e2ba3cc8975b78a1c4db6edebd4680fe9f4:equipment-17","providerKey":"FDID:ID:13301","providerName":"Hailey Fire Department","reviewedOn":"2026-12-14","method":"Individual source review: The exact department name, state directory and retained USFA address 617 S 3rd Avenue, Hailey, agree with the existing NERIS alias FD16013518. Award recipient only; not proof of current license, delivery, purchase, payment, supplier, available funding or inventory.","evidenceUrls":["https://ems.idaho.gov/wp-content/uploads/2026/06/Award-List-Published-062926.pdf#page=1","https://doi.idaho.gov/state-fire-marshal/fire-department-directory/","https://haileycityhall.org/hailey-fire-department/fire-department-general-information/"]},
  {"recordId":"ID:sha256:c66b6d78c24a45ac2f16f16b769e4e2ba3cc8975b78a1c4db6edebd4680fe9f4:equipment-24","providerKey":"FDID:ID:67336","providerName":"Minidoka County Fire Protection District","reviewedOn":"2026-12-14","method":"Individual source review: The state directory and retained USFA organization at 1120 21st Street, Heyburn, agree with the existing NERIS alias FD16067310. Award recipient only; not proof of current license, delivery, purchase, payment, supplier, available funding or inventory.","evidenceUrls":["https://ems.idaho.gov/wp-content/uploads/2026/06/Award-List-Published-062926.pdf#page=1","https://doi.idaho.gov/state-fire-marshal/fire-department-directory/"]},
  {"recordId":"ID:sha256:c66b6d78c24a45ac2f16f16b769e4e2ba3cc8975b78a1c4db6edebd4680fe9f4:equipment-25","providerKey":"FDID:ID:57301","providerName":"Moscow Fire Department","reviewedOn":"2026-12-14","method":"Individual source review: The retained USFA department at 229 Pintail Lane and state directory identify the Moscow department; existing NERIS alias FD16057635 preserves this identity. Award recipient only; not proof of current license, delivery, purchase, payment, supplier, available funding or inventory.","evidenceUrls":["https://ems.idaho.gov/wp-content/uploads/2026/06/Award-List-Published-062926.pdf#page=1","https://doi.idaho.gov/state-fire-marshal/fire-department-directory/","https://www.ci.moscow.id.us/fire"]},
  {"recordId":"ID:sha256:c66b6d78c24a45ac2f16f16b769e4e2ba3cc8975b78a1c4db6edebd4680fe9f4:equipment-28","providerKey":"NPI:1871717272","providerName":"NORTH CUSTER HOSPITAL DISTRICT","reviewedOn":"2026-12-14","method":"Individual source review: The exact district name matches the retained Idaho NPPES organization with ambulance taxonomy; the district's published ambulance-services page corroborates the operating service. Award recipient only; not proof of current license, delivery, purchase, payment, supplier, available funding or inventory.","evidenceUrls":["https://ems.idaho.gov/wp-content/uploads/2026/06/Award-List-Published-062926.pdf#page=1","https://cahcinc.com/ambulance-services/","https://npiregistry.cms.hhs.gov/api/?version=2.1&number=1871717272"]},
  {"recordId":"ID:sha256:c66b6d78c24a45ac2f16f16b769e4e2ba3cc8975b78a1c4db6edebd4680fe9f4:equipment-34","providerKey":"NERIS:FD16015191","providerName":"Wilderness Ranch Fire Protection District","reviewedOn":"2026-12-14","method":"Individual source review: The exact award recipient agrees with the retained Idaho NERIS department at 46 Wilderness Ranch Road and state Fire Marshal directory; no historical FDID is asserted. Award recipient only; not proof of current license, delivery, purchase, payment, supplier, available funding or inventory.","evidenceUrls":["https://ems.idaho.gov/wp-content/uploads/2026/06/Award-List-Published-062926.pdf#page=1","https://doi.idaho.gov/state-fire-marshal/fire-department-directory/"]},
];
