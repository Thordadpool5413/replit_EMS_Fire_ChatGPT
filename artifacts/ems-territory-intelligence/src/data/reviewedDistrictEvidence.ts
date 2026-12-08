import type { ProviderEvidence, ProviderEvidenceSource, ProviderStation } from './providerProfileEvidence';

const clearcreek: ProviderEvidenceSource = {
  label: 'Clearcreek Township Fire District station directory',
  date: 'Accessed November 29, 2026',
  url: 'https://www.clearcreektownship.com/fire-district-and-emergency-medical-services/fire-and-rescue-services/stations/',
};
const morrow: ProviderEvidenceSource = {
  label: 'Morrow County EMS apparatus and station directory',
  date: 'Accessed November 29, 2026',
  url: 'https://mcems.net/apparatus/',
};
const morrowService: ProviderEvidenceSource = {
  label: 'Morrow County EMS service description',
  date: 'Accessed November 29, 2026',
  url: 'https://mcems.net/',
};
const hays: ProviderEvidenceSource = {
  label: 'Hays County Emergency Services District 9 official contact page',
  date: 'Accessed November 29, 2026',
  url: 'https://www.hayscountyesd9.gov/',
};
const haysCounty: ProviderEvidenceSource = {
  label: 'Hays County emergency services district boundary map',
  date: 'Accessed November 29, 2026',
  url: 'https://www.hayscountytx.gov/346/Emergency-Services-Districts',
};
const fayette: ProviderEvidenceSource = {
  label: 'Fayette County Emergency Medical Services directory',
  date: 'Accessed November 29, 2026',
  url: 'https://fayette-co-oh.com/284/Emergency-Medical-Services',
};

const station = (number: string, address: string, name = 'Station ' + number): ProviderStation => {
  return { number, name, address, category: 'Department' };
};

export const reviewedDistrictEvidence: ProviderEvidence[] = [
  {
    registryKey: 'FDID:OH:83101',
    registryName: 'Clearcreek Fire District',
    combinedServices: true,
    stationDirectory: {
      source: clearcreek,
      stations: [
        station('24', '735 Gardner Road, Springboro, OH 45066', 'Headquarters · Station 24'),
        station('21', '925 South Main Street, Springboro, OH 45066'),
        station('22', '346 East Lytle Five Points Road, Springboro, OH 45066'),
        station('23', '3809 North State Route 48, Lebanon, OH 45036'),
      ],
    },
  },
  {
    registryKey: 'STATE-EMS:OH:agency-code:59-E006',
    registryName: 'Morrow County E.M.S.',
    serviceAreas: [{ countyFips: '39117', city: 'Mount Gilead', source: morrowService }],
    contacts: [{ role: 'EMS department office', phone: '419-946-7727', source: morrow }],
    stationDirectory: {
      source: morrow,
      stations: [
        station('1', '140 South Main Street, Mount Gilead, OH 43338'),
        station('2', '215 Park Street, Cardington, OH 43315'),
        station('3', '4600 OH-229, Marengo, OH 43334'),
        station('4', '3450 OH-309, Galion, OH 44833', 'Station 4 · Iberia'),
        station('5', '7478 County Road 242, Mount Gilead, OH 43338', 'Station 5 · Johnsville'),
      ],
    },
  },
  {
    registryKey: 'NPI:1417729773',
    registryName: 'FAYETTE COUNTY EMERGENCY MEDICAL SERVICE DISTRICT',
    contacts: [
      { role: 'EMS Director', name: 'Rodney List', email: 'rlist@fcems-oh.org', source: fayette },
      { role: 'EMS department office', phone: '740-335-6137', source: fayette },
    ],
  },
  {
    registryKey: 'TX-DSHS:license:1001135',
    registryName: 'HAYS COUNTY EMERGENCY SERVICES DISTRICT 9',
    serviceAreas: [{ countyFips: '48209', city: 'Kyle', source: haysCounty }],
    contacts: [{ role: 'District office', phone: '737-330-1031', source: hays }],
    offices: [{
      name: 'District office',
      address: '101 Uhland Road, Suite 218, San Marcos, TX 78666',
      source: hays,
    }],
  },
];
