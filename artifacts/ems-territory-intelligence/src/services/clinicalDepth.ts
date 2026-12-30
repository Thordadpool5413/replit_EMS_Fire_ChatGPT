import {
  findProviderEvidenceByConfirmedKeys,
  type DepartmentMetric,
  type ProviderEvidence,
  type ProviderEvidenceSource,
  type ProviderMedicalOversight,
} from '../data/providerProfileEvidence';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import {profileSourceKey} from './departmentIdentity';
import type {PublicProviderProfile} from './publicProviderProfile';
import type {DepthFact} from './retainedDepth';
import {observationKey, uniqueObservations} from './reconcileProviderEvidence';
import {heldOversightCredential, oversightByRole} from './oversightReview';
import {formatProviderMetric} from './providerCardIntelligence';
import {clinicalCounts} from './clinicalCounts';
import {isIsoDate} from './floridaEmsRoster';

type ClinicalCheck = {
  topic: 'Medical oversight' | 'Clinical outcome';
  value: string;
  question: string;
  source: ProviderEvidenceSource;
};

// These published editions are jurisdiction-specific. NPI and NERIS keys
// themselves contain no state abbreviation. Never match a role by name.
const rosterStates:Record<string,string> = {
  'data.mo.gov':'MO', 'www.dshs.texas.gov':'TX', 'www.seems.com':'MN',
  'ohiohealthems.com':'OH', 'ems.emed.wisc.edu':'WI',
  'dconc.gov':'NC', 'emergencymedicine.duke.edu':'NC',
};

function retained(ref:ProviderProfileRef, e?:ProviderEvidence) {
  const key = profileSourceKey(ref);
  if (!e || key !== e.registryKey) return;
  const original = findProviderEvidenceByConfirmedKeys([key]);
  if (original?.registryKey !== key) return;
  if (ref.source === 'state-ems' ||
      (ref.source === 'registry' && key.startsWith('FDID:' + ref.state + ':')) ||
      (ref.source === 'regional-ems' && ref.state === 'TX' && key.startsWith('TX-DSHS:'))) return original;
  if ((ref.source === 'registry' && ref.id.startsWith('nppes:')) || ref.source === 'neris') {
    const roles = original.medicalOversight;
    if (roles?.length && roles.every(r => rosterStates[new URL(r.source.url).hostname] === ref.state)) return original;
  }
  return undefined;
}

function retainedRows<T extends {source:ProviderEvidenceSource}>(rows?:T[], originals?:T[]) {
  if (!rows?.length || !originals?.length) return [];
  const supplied = new Set(rows.map(observationKey));
  return originals.filter(r => supplied.has(observationKey(r)) && r.source.label.trim() &&
    r.source.date.trim() && r.source.url.startsWith('https://'));
}

function outcomes(e?:ProviderEvidence, original?:ProviderEvidence) {
  return retainedRows(e?.quality, original?.quality).filter(q => {
    const o = q.clinicalObservation;
    return o?.kind === 'outcome' && o.scope === 'provider' && o.cohort.trim() &&
      o.reporter.trim() && o.measureId.trim() && q.reportingPeriod?.trim() &&
      Number.isFinite(q.value) && q.value >= 0 &&
      (q.format === 'percent' ? q.value <= 100 : !q.format && Number.isSafeInteger(q.value) && q.value === o.numerator);
  });
}

// Complete source months have calendar boundaries. A fiscal label, even
// alongside monthly data in the same document, supplies no exact dates.
export function clinicalDepth(ref:ProviderProfileRef, records:PublicProviderProfile[], e?:ProviderEvidence):DepthFact[] {
  if (!e?.quality?.length || records.some(r => r.registryKey === e.registryKey && r.stateCode !== ref.state)) return [];
  const facts:DepthFact[] = [];
  for (const q of outcomes(e, retained(ref,e))) {
    const scope = [q.label, q.reportingPeriod, q.clinicalObservation!.cohort].join(' · ');
    const month = /^((?:19|20)\d{2})-(0[1-9]|1[0-2])$/.exec(q.reportingPeriod!);
    if (month) {
      const end = new Date(Date.UTC(Number(month[1]), Number(month[2]), 0)).toISOString().slice(0,10);
      facts.push({key:'outcome.start',value:month[0]+'-01',scope,source:q.source},
        {key:'outcome.end',value:end,scope,source:q.source});
    }
    // A published count can lack an eligible population. Keep that count
    // visible below, without crediting a complete pair or deriving a rate.
    if (!q.format && !q.reportedComparison) facts.push({key:'outcome.unit',value:'Count',scope,source:q.source});
  }
  return uniqueObservations(facts);
}

function roleCheck(r:ProviderMedicalOversight):ClinicalCheck {
  const held = heldOversightCredential(r);
  const effective = isIsoDate(r.reportedEffectiveOn) ? r.reportedEffectiveOn : undefined;
  const value = [held && 'Service identity disputed',r.person.name,r.role,r.scope,
    effective && 'Reported effective '+effective,'Observed '+r.observedOn].filter(Boolean).join(' · ');
  const question = held
    ? 'Which department held this credential on the roster date? Resolve the competing directory records before using this assignment.'
    : effective
      ? 'Does the appointment still cover this license? Confirm its end or renewal date and the medical office’s business contact.'
      : /\b(?:associate|assistant|deputy)\b/i.test(r.role)
        ? 'Which clinical duties does this role cover, and when did the appointment begin and end?'
        : 'Which service and bases does the appointment cover? Confirm the current director, term and medical office’s business contact.';
  return {topic:'Medical oversight',value,question,source:r.source};
}

function outcomeCheck(q:DepartmentMetric):ClinicalCheck {
  const o = q.clinicalObservation!;
  const counts = o.numerator == null && o.denominator == null ? 'Case counts unavailable' : clinicalCounts(o);
  const value = [o.reporter,q.reportingPeriod,q.label,q.format === 'percent' && formatProviderMetric(q),counts,o.cohort]
    .filter(Boolean).join(' · ');
  const question = o.denominator == null
    ? o.numerator == null
      ? 'Which cases qualified in this period, how many met the outcome and how many lacked follow-up?'
      : 'How many cases were eligible for this reported count, and what exclusions applied?'
    : 'Which age groups, exclusions and follow-up rules apply to this cohort?';
  return {topic:'Clinical outcome',value,question,source:q.source};
}

// Review prompts never create provider, clinician or purchasing relationships.
// Keep periods and cohorts separate, including overlapping monthly and FY data.
export function clinicalChecks(ref:ProviderProfileRef, e?:ProviderEvidence):ClinicalCheck[] {
  if (!e?.medicalOversight?.length && !e?.quality?.length) return [];
  const original = retained(ref,e);
  const roles = retainedRows(e?.medicalOversight, original?.medicalOversight);
  return uniqueObservations([
    ...oversightByRole(roles).map(roleCheck),
    ...outcomes(e,original).map(outcomeCheck),
  ]);
}
