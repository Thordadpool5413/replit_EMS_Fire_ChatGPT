import floridaMqaBatch from './providerFloridaMqaBatch.json';
import floridaNpiCorroboration from './providerFloridaNpiCorroboration.json';
import {validateNpiCheckDigit} from '../services/npiVerificationService';
import type { ProviderEvidence, ProviderEvidenceSource, ProviderMedicalOversight } from './providerProfileEvidence';

const floridaDirectors = (page: number, observedOn: string): ProviderEvidenceSource => ({
  label: 'Florida Department of Health EMS medical directors roster',
  date: 'Accessed ' + observedOn + '; roster date undisclosed',
  url: 'https://www.floridahealth.gov/wp-content/uploads/2026/01/medical-directors.pdf#page=' + page,
});

const floridaBoard = (record: number, profession = 1501, observedOn = '2026-11-30'): ProviderEvidenceSource => ({
  label: 'Florida Medical Quality Assurance license verification',
  date: 'Accessed ' + observedOn,
  url: 'https://mqa-internet.doh.state.fl.us/MQASearchServices/HealthCareProviders/LicenseVerification?LicInd=' + record + '&ProCde=' + profession,
});

const austinOffice: ProviderEvidenceSource = {
  label: 'City of Austin Office of the Chief Medical Officer',
  date: 'Accessed 2026-11-30',
  url: 'https://www.austintexas.gov/ems/office-chief-medical-officer',
};

const mqaMcPherson = floridaBoard(49633);
const mcPherson = { name: 'John Ramey McPherson, MD', license: 'FL ME58708', npi: '1437260791' };

// Keep the original board/roster observation unchanged; supplement only an
// exact state license and compatible professional identity. Leading zeros and
// punctuation are presentation differences within the same ME/OS namespace.
function floridaLicenseKey(value:string){
  const match=/^(?:FL\s+)?(ME|OS)\s*0*(\d+)\.?$/i.exec(value.trim());
  return match?match[1].toUpperCase()+match[2]:undefined;
}
function professionalName(value:string):string[]{return value.toUpperCase().match(/[A-Z]+/g)??[];}
export function reviewedFloridaNpi(person:ProviderMedicalOversight['person']){
  const key=floridaLicenseKey(person.license);
  const matches=floridaNpiCorroboration.records.filter(r=>key&&r.boardLicense===key&&r.boardName===person.name);
  if(!matches.length)return undefined;
  if(matches.length!==1)throw Error('Conflicting Florida physician identity');
  const row=matches[0],tokens=professionalName(person.name);
  if(row.enumerationType!=='individual'||row.nppesStatus!=='A'||row.licenseState!=='FL'||
    floridaLicenseKey(row.reportedLicense)!==key||!validateNpiCheckDigit(row.npi).isValid||
    ![...professionalName(row.firstName),...professionalName(row.lastName)].every(token=>tokens.includes(token))||
    row.sourceUrl!=='https://npiregistry.cms.hhs.gov/provider-view/'+row.npi||
    (person.npi&&person.npi!==row.npi))throw Error('Invalid reviewed Florida NPI '+key);
  return row;
}
const floridaOversight = (
  id: string,
  person: ProviderMedicalOversight['person'],
  page: number,
  medicalBoard: ProviderEvidenceSource,
  reportedEffectiveOn: string,
  observedOn = '2026-11-30',
): ProviderMedicalOversight => {
  const reviewed=reviewedFloridaNpi(person);
  return {
    id: 'FL-MQA:EMS:' + id + ':' + person.license,
    person: reviewed?{...person,npi:reviewed.npi}:person,
    role: 'EMS medical director',
    scope: 'Provider license ' + id,
    observedOn,
    reportedEffectiveOn,
    source: floridaDirectors(page, observedOn),
    corroboration: [medicalBoard,...(reviewed?[{
      label:'Official NPPES individual identity: matching Florida license '+reviewed.reportedLicense,
      date:'Accessed '+floridaNpiCorroboration.observedOn+'; NPPES last updated '+reviewed.lastUpdated,
      url:reviewed.sourceUrl,
    }]:[])],
  };
};

const verifiedFloridaBatch: ProviderEvidence[] = floridaMqaBatch.records.map(row => ({
  registryKey: row.registryKey,
  registryName: row.registryName,
  medicalOversight: [floridaOversight(
    row.providerLicense,
    { name: row.physicianName, license: 'FL ' + row.physicianLicense, npi: row.npi ?? undefined },
    row.rosterPage,
    floridaBoard(row.boardRecord, row.boardProfession, floridaMqaBatch.observedOn),
    row.reportedEffectiveOn,
    floridaMqaBatch.observedOn,
  )],
}));

export const providerMedicalDirection: ProviderEvidence[] = [
  ...verifiedFloridaBatch,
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
    registryKey: 'FDID:FL:52021', registryName: 'Baker County Fire Rescue Department',
    medicalOversight: [floridaOversight('201',
      { name: 'Grant Patrick Barker, MD', license: 'FL ME154935', npi: '1477013555' }, 2, floridaBoard(159780), '2025-12-04')],
  },
  {
    registryKey: 'STATE-EMS:FL:license:304', registryName: 'Bay County Fire Rescue',
    medicalOversight: [floridaOversight('304',
      { name: 'Huan Minh-Ngo Vu, MD', license: 'FL ME82406', npi: '1164429874' }, 2, floridaBoard(79190), '2023-03-08')],
  },
  {
    registryKey: 'STATE-EMS:FL:license:401', registryName: 'Bradford County Fire Rescue',
    medicalOversight: [floridaOversight('401',
      { name: 'Matthew Richard Odom, MD', license: 'FL ME112150', npi: '1780828988' }, 2, floridaBoard(111083), '2021-08-24')],
  },
  {
    registryKey: 'FDID:FL:18022', registryName: 'Cape Coral Fire Department',
    medicalOversight: [{
      ...floridaOversight('3611',
        { name: 'Douglas S. Lee, MD', license: 'FL ME94545', npi: '1255354973' }, 2, floridaBoard(92350), '2016-03-30'),
      corroboration: [{
        label: 'Florida Medical Quality Assurance service license ALS3611',
        date: 'Accessed 2026-11-30',
        url: 'https://mqa-internet.doh.state.fl.us/MQASearchServices/HealthcareProviders/LicenseVerification?LicInd=310&ProCde=2601',
      }, floridaBoard(92350)],
    }],
  },
  {
    registryKey: 'STATE-EMS:FL:license:803', registryName: 'Charlotte County Fire And Ems Department',
    medicalOversight: [floridaOversight('803',
      { name: "Daniel Vincent O'Leary, MD", license: 'FL ME77926', npi: '1376565606' }, 3, floridaBoard(74291), '2009-12-14')],
  },
  {
    registryKey: 'STATE-EMS:FL:license:10021', registryName: 'Citrus County Fire Rescue',
    medicalOversight: [floridaOversight('10021',
      { name: 'Roderick Neal Bennett, MD', license: 'FL ME98577', npi: '1629166137' }, 3, floridaBoard(96757), '2020-01-08')],
  },
  {
    registryKey: 'FDID:FL:07072', registryName: 'Apopka Fire Department',
    medicalOversight: [floridaOversight('4803',
      { name: 'Christian Chastain Zuver, MD', license: 'FL ME97144' }, 3, floridaBoard(95481), '2019-04-04')],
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
