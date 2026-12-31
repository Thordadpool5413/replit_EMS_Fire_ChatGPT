import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import type {VerificationCheck} from './directoryDepth';

// Only second-pass hold_distinct_canonical_profiles records with a native
// Ohio code and a second canonical candidate. No physician identities from
// the unassigned roster enter an agency profile. See clinicalDepth.test.ts
// for the comparison against both retained editions.
const review:Record<string,[string,string,string,string]> = {
  '12-113': ['Moorefield Township Fire Department', 'Springfield', 'Medical Director', 'FDID:OH:12113'],
  '12-117': ['Pleasant Township Fire Department', 'Catawba', 'Medical Director', 'FDID:OH:12117'],
  '21-111': ['Genoa Township Fire Department', 'Galena', 'Medical Director', 'FDID:OH:21111'],
  '21-121': ['Orange Township Fire Department', 'Delaware', 'Medical Director', 'FDID:OH:21121'],
  '25-107': ['Franklin Township Fire Department', 'Columbus', 'Medical Director', 'FDID:OH:25107'],
  '25-113': ['Jackson Township Fire Department', 'Grove City', 'Medical Director', 'FDID:OH:25113'],
  '25-117': ['Madison Township Fire Department', 'Groveport', 'Medical Director + Associate Medical Director', 'FDID:OH:25117'],
  '25-129': ['Pleasant Township Fire Department', 'Grove City', 'Medical Director + Assistant Medical Director', 'FDID:OH:25129'],
  '49-109': ['Jefferson Township Fire Department', 'West Jefferson', 'Medical Director', 'FDID:OH:49109'],
  '49-E004': ['Sterling Joint Ambulance District', 'Mt Sterling', 'Medical Director', 'NPI:1205844867'],
  '51-113': ['Marion Township Fire Dept / Marion Twp Fire Department', 'Marion', 'Medical Director + Medical Director', 'FDID:OH:51113'],
  '51-203': ['Scioto Valley FIre District', 'La Rue', 'Medical Director', 'FDID:OH:51203'],
  '51-300': ['New Vision Fire and Rescue', 'Marion', 'Medical Director', 'FDID:OH:51300'],
  '59-011': ['Mt Gilead Fire Department', 'Mt Gilead', 'Medical Director', 'FDID:OH:59011'],
  '65-123': ['Scioto Township Fire Department', 'Commercial Point', 'Medical Director + Assistant Medical Director', 'FDID:OH:65123'],
  '70-129': ['Troy Township Fire Department', 'Lexington', 'Medical Director', 'FDID:OH:70129'],
  '70-131': ['Washington Township Fire', 'Mansfield', 'Medical Director', 'FDID:OH:70131'],
};

export function ohioRosterReview(ref:ProviderProfileRef):VerificationCheck[] {
  if (ref.state !== 'OH' || ref.source !== 'state-ems' || !Object.hasOwn(review,ref.id)) return [];
  const [agency,city,roles,other] = review[ref.id];
  const competing = roles === 'Medical Director + Medical Director';
  return [{
    topic:'Roster review',
    value:['Unresolved roster match',agency,city,'Ohio agency code '+ref.id,'Other candidate '+other,
      competing ? 'Two different primary directors listed' : roles].join(' · '),
    question:competing
      ? 'Which organization and dates does each OhioHealth listing cover? Check both appointment records before naming a director.'
      : 'Which agency code does the OhioHealth listing cover? Check the signed medical direction agreement and its dates before associating a physician.',
    source:{label:'OhioHealth EMS medical direction roster', date:'Accessed 2026-12-02',
      url:'https://ohiohealthems.com/medical-command/medical-direction'},
  }];
}

// Return the competing route for side-by-side review only.
export function ohioComparisonRoute(ref:ProviderProfileRef) {
  if (ref.state !== 'OH' || ref.source !== 'state-ems' || !Object.hasOwn(review,ref.id)) return;
  const other = review[ref.id][3];
  if (other.startsWith('FDID:OH:')) return 'OH/registry/usfa:OH:' + other.slice(8);
  if (other.startsWith('NPI:')) return 'OH/registry/nppes:' + other.slice(4);
  return undefined;
}
