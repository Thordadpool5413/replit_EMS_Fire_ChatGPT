import type { ProviderEvidence, ProviderEvidenceSource, ProviderMedicalOversight } from './providerProfileEvidence';

const floridaDirectors = (page: number): ProviderEvidenceSource => ({
  label: 'Florida Department of Health EMS medical directors roster',
  date: 'Accessed 2026-11-30; roster date undisclosed',
  url: 'https://www.floridahealth.gov/wp-content/uploads/2026/01/medical-directors.pdf#page=' + page,
});

const floridaBoard = (record: number): ProviderEvidenceSource => ({
  label: 'Florida Medical Quality Assurance license verification',
  date: 'Accessed 2026-11-30',
  url: 'https://mqa-internet.doh.state.fl.us/MQASearchServices/HealthCareProviders/LicenseVerification?LicInd=' + record + '&ProCde=1501',
});

const austinOffice: ProviderEvidenceSource = {
  label: 'City of Austin Office of the Chief Medical Officer',
  date: 'Accessed 2026-11-30',
  url: 'https://www.austintexas.gov/ems/office-chief-medical-officer',
};

const mqaMcPherson = floridaBoard(49633);
const mcPherson = { name: 'John Ramey McPherson, MD', license: 'FL ME58708', npi: '1437260791' };

const floridaOversight = (
  id: string,
  person: ProviderMedicalOversight['person'],
  page: number,
  medicalBoard: ProviderEvidenceSource,
  reportedEffectiveOn: string,
): ProviderMedicalOversight => ({
  id: 'FL-MQA:EMS:' + id + ':' + person.license,
  person,
  role: 'EMS medical director',
  scope: 'Provider license ' + id,
  observedOn: '2026-11-30',
  reportedEffectiveOn,
  source: floridaDirectors(page),
  corroboration: [medicalBoard],
});

export const providerMedicalDirection: ProviderEvidence[] = [
  {
    registryKey: 'FDID:FL:11062', registryName: 'Alachua County Fire Rescue Services',
    medicalOversight: [floridaOversight('101',
      { name: 'Jason Maury Jones, MD', license: 'FL ME115097', npi: '1699086843' }, 1, floridaBoard(113829), '2019-06-03')],
  },
  {
    registryKey: 'FDID:FL:19182', registryName: 'Brevard County Fire Rescue',
    medicalOversight: [floridaOversight('501', mcPherson, 2, mqaMcPherson, '2018-11-27')],
  },
  {
    registryKey: 'FDID:FL:19012', registryName: 'Indialantic Fire Rescue',
    medicalOversight: [floridaOversight('516', mcPherson, 17, mqaMcPherson, '2020-09-22')],
  },
  {
    registryKey: 'TX-DSHS:license:227007', registryName: 'AUSTIN / TRAVIS COUNTY EMS',
    medicalOversight: [{
      id: 'TX:ATCEMS:system-medical-director:N3637',
      person: { name: 'Mark Edward Escott, MD', license: 'TX N3637', npi: '1972718757' },
      role: 'EMS system medical director',
      scope: 'Austin and Travis County EMS system',
      observedOn: '2026-11-30',
      source: austinOffice,
      corroboration: [{
        label: 'US Acute Care Solutions physician biography',
        date: 'Accessed 2026-11-30',
        url: 'https://www.usacs.com/leadership/mark-escott',
      }],
    }],
  },
];
