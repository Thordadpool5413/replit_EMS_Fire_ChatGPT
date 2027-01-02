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
import {validateNpiCheckDigit} from './npiVerificationService';
import {ohioRosterReview} from './clinicalOhioReview';
import type {VerificationCheck as ClinicalCheck} from './directoryDepth';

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

function clinicalMeasures(kind:'outcome'|'process', e?:ProviderEvidence, original?:ProviderEvidence) {
  return retainedRows(e?.quality, original?.quality).filter(q => {
    const o = q.clinicalObservation;
    return o?.kind === kind && o.scope === 'provider' && o.cohort.trim() &&
      o.reporter.trim() && o.measureId.trim() && q.reportingPeriod?.trim() &&
      Number.isFinite(q.value) && q.value >= 0 &&
      (q.format === 'percent' ? q.value <= 100 : !q.format && Number.isSafeInteger(q.value) && q.value === o.numerator);
  });
}

// Exact operations and service roles in the retained staff directories.
// A role, office line, or directory date never establishes approval powers,
// an appointment interval or a direct medical director contact.
const operationsRoles = new Set([
  'Fire Chief', 'Fire Rescue Chief', 'Interim Orlando Fire Chief', 'Fire Commissioner',
  'Deputy Chief, Operations Bureau',
  'Assistant Chief of Operations', 'Rescue Division Chief', 'Special Operations Division Chief',
  'Training Division Chief', 'Executive Assistant Chief, Emergency Operations',
  'Executive Assistant Chief, Strategic Operations', 'Assistant Chief, Operations',
  'Assistant Chief, Emergency Medical Services', 'Assistant Fire Chief', 'Chief of Training',
  'Assistant Fire Chief / Fire Marshal', 'Deputy Chief',
]);

function operationsLeadership(e:ProviderEvidence, original?:ProviderEvidence):DepthFact[] {
  const facts:DepthFact[] = [];
  for (const c of retainedRows(e.contacts,original?.contacts)) {
    if (!c.name?.trim() || !operationsRoles.has(c.role) || !isIsoDate(c.source.date.replace(/^Accessed /,''))) continue;
    const scope = [c.name,c.role,'Source-listed role only. Verify current responsibilities and contact details.'].join(' · ');
    facts.push({key:'leadership.leader',value:c.name,scope,source:c.source},
      {key:'leadership.role',value:c.role,scope,source:c.source});
    const channel = [c.email,c.phone].filter(Boolean).join(' · ');
    if (channel) facts.push({key:'leadership.contact',value:channel,scope,source:c.source});
  }
  return facts;
}

// Complete source months have calendar boundaries. A fiscal label, even
// alongside monthly data in the same document, supplies no exact dates.
export function clinicalDepth(ref:ProviderProfileRef, records:PublicProviderProfile[], e?:ProviderEvidence):DepthFact[] {
  if (!e?.quality?.length && !e?.contacts?.length) return [];
  const exact = records.filter(r => r.registryKey === e.registryKey);
  if (exact.length > 1 || (exact.length && exact[0].stateCode !== ref.state)) return [];
  const original = retained(ref,e);
  const facts:DepthFact[] = exact.length === 1 ? operationsLeadership(e,original) : [];
  for (const q of clinicalMeasures('outcome',e,original)) {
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
        : !r.person.npi && r.person.license === 'Not independently verified'
          ? 'Can the service confirm the physician’s license, appointment term, covered bases and medical office contact from its signed agreement?'
        : 'Which service and bases does the appointment cover? Confirm the current director, term and medical office’s business contact.';
  return {topic:'Medical oversight',value,question,source:r.source};
}

function physicianCheck(r:ProviderMedicalOversight):ClinicalCheck[] {
  if (heldOversightCredential(r)) return [];
  const {name,npi,license} = r.person;
  const board = /^FL (ME|OS)\d+$/.test(license) && r.corroboration.find(s =>
    /^https:\/\/mqa-internet\.doh\.state\.fl\.us\/MQASearchServices\/HealthCareProviders\/LicenseVerification\?LicInd=\d+&ProCde=\d+$/.test(s.url));
  const registry = validateNpiCheckDigit(npi).isValid && r.corroboration.find(s =>
    s.url === 'https://npiregistry.cms.hhs.gov/provider-view/'+npi);
  const source = board || registry;
  if (!source || !source.date || !source.label) return [];
  const identifier = board ? 'Reported physician license '+license : 'Individual NPI '+npi;
  return [{topic:'Physician identity',source,
    value:[name,identifier,'Identity reference only'].join(' · '),
    question:'Does this identifier match the physician on the service’s signed appointment? Ask the agency for the agreement dates and professional contact channel.'}];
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

function processCheck(q:DepartmentMetric):ClinicalCheck {
  const o = q.clinicalObservation!;
  const counts = o.numerator == null && o.denominator == null ? 'Case counts unavailable' : clinicalCounts(o);
  const value = [o.reporter,q.reportingPeriod,q.label,formatProviderMetric(q),!o.cohort.startsWith(counts) && counts,o.cohort,
    q.context !== o.cohort && q.context].filter(Boolean).join(' · ');
  const question = q.reportedComparison
    ? 'Can the agency supply the exact rate and eligible case counts behind this reported bound?'
    : /naloxone/i.test(q.label)
      ? 'Who gave naloxone before arrival, and how many overdoses were eligible for this measure?'
      : 'Which cases were eligible for bystander action, and how did the report handle witnessed arrests and missing documentation?';
  return {topic:'Clinical process',value,question,source:q.source};
}

function workloadChecks(e:ProviderEvidence, original?:ProviderEvidence):ClinicalCheck[] {
  const checks:ClinicalCheck[] = [];
  const counts = retainedRows(e.quality,original?.quality).filter(q => !q.clinicalObservation &&
    !q.format && !q.reportedComparison && Number.isSafeInteger(q.value) && q.value >= 0);
  for (const q of counts) {
    if (!q.reportingPeriod || !['Cardiac arrests','Reported cardiac arrests','Cardiac arrest resuscitation attempts'].includes(q.label)) continue;
    const monthly = counts.filter(m => m.label === 'Monthly reported cardiac arrests' &&
      m.source.url === q.source.url && m.source.date === q.reportingPeriod && /^\d{4}-\d{2}$/.test(m.reportingPeriod ?? ''));
    const value = [q.reportingPeriod,q.label+' '+formatProviderMetric(q),
      ...monthly.map(m => m.reportingPeriod+' · '+formatProviderMetric(m))].join(' · ');
    checks.push({topic:'Clinical workload',value,source:q.source,
      question:'Which of these cases met the outcome definition? Request eligible case counts separately before interpreting a reported rate.'});
  }
  // This edition identifies the report year but gives no separate dates for
  // alerts. Keep them together, without totaling overlapping groups.
  if (e.registryKey === 'FDID:FL:10151') {
    const alerts = counts.filter(q => !q.reportingPeriod && q.source.date === 'FY2025' &&
      ['Stroke alerts','STEMI alerts','Trauma alerts'].includes(q.label));
    if (alerts.length && alerts.every(q => q.source.url === alerts[0].source.url)) checks.push({
      topic:'Clinical workload',source:alerts[0].source,
      value:['FY2025 report',...alerts.map(q => q.label+' '+formatProviderMetric(q))].join(' · '),
      question:'Which periods and cases does each volume cover? Ask the quality lead how alerts were selected for review.'});
  }
  return checks;
}

// The retained v82 annual report is a separate edition from the v81 chart
// source. Preserve its original sections, partial dates and program scope.
// These follow-ups do not extend the physician identity or outcome registries.
function coralReportChecks(e:ProviderEvidence,original?:ProviderEvidence):ClinicalCheck[] {
  if (e.registryKey !== 'FDID:FL:10151' || e.registryName !== 'Coral Springs-Parkland Fire Department' ||
      !retainedRows(e.medicalOversight,original?.medicalOversight).some(r => r.id === 'FL-MQA:EMS:633:FL ME93139') ||
      !retainedRows(e.accountContext,original?.accountContext).some(r => r.title === 'CARES and case review')) return [];
  const source = (section:string) => ({
    label:'Coral Springs–Parkland annual report · '+section,
    date:'FY2025 · retrieved 2026-11-29',
    url:'https://www.coralsprings.gov/files/content/public/v/82/government/departments/fire-department/fd-annual-report-2025-final__20260114.pdf',
  });
  return [
    {topic:'Medical oversight',source:source('Medical Director'),
      value:'Historical role · The FY2025 report says Dr. Charlie Ingram joined as Associate Medical Director in 2024. Current status, exact dates and physician identifiers remain unverified.',
      question:'Which duties does the associate director cover today? Confirm the current appointment and clinical review responsibilities.'},
    {topic:'Clinical workload',source:source('EMS Continuous Quality Improvement Group'),
      value:'FY2025 · The ESO system recorded 910 case reviews, including 17 drug-facilitated intubation reviews and 90 billing compliance reviews.',
      question:'Which review criteria did the team use, and which cases were referred for training? Review totals can include overlapping categories.'},
    {topic:'Clinical process',source:source('EMS Continuous Quality Improvement Group'),
      value:'Patrick Staab led case review. The group entered CARES data and worked with hospitals to check return of circulation and survival.',
      question:'Who reconciles follow-up data with hospitals now, and how many eligible cases have unknown outcomes?'},
    {topic:'Clinical process',source:source('Medical Director'),
      value:'The department reported launching an EMS medical director fellowship with Florida Atlantic University, including field response and case review.',
      question:'Which physicians currently participate in training, protocol development and case review?'},
    {topic:'Clinical process',source:source('Advancements in Training, Protocols & Airway Management'),
      value:'FY2025 · Coral Springs–Parkland reported work on pediatric readiness and expanded airway training with real-time feedback. The training section gives no pediatric outcome rate.',
      question:'Who leads pediatric quality review? Can we compare eligible pediatric arrests, sustained ROSC and discharge counts for the same period?'},
    {topic:'Clinical process',source:source('Whole Blood Program'),
      value:'The department reported implementing prehospital whole blood with Broward County partners. Regional totals do not establish results for this department.',
      question:'Can the program provide a department-only report with the period, eligibility criteria, patient counts and survival endpoint?'},
    {topic:'Clinical workload',source:source('Community Paramedics'),
      value:'The report describes nearly 300 community paramedicine contacts in 2025. It lists 130 new patients in the fiscal-year summary and over 130 in the narrative.',
      question:'Which reporting dates and definitions of new patients explain the two figures? Keep patient contacts separate from unique patients.'},
  ];
}

// Review prompts never create provider, clinician or purchasing relationships.
// Keep periods and cohorts separate, including overlapping monthly and FY data.
export function clinicalChecks(ref:ProviderProfileRef, e?:ProviderEvidence):ClinicalCheck[] {
  if (e && e.registryKey !== profileSourceKey(ref)) return [];
  if (!e?.medicalOversight?.length && !e?.quality?.length) return ohioRosterReview(ref);
  const original = retained(ref,e);
  const roles = oversightByRole(retainedRows(e.medicalOversight, original?.medicalOversight));
  return uniqueObservations([
    ...roles.map(roleCheck),
    ...clinicalMeasures('outcome',e,original).map(outcomeCheck),
    ...clinicalMeasures('process',e,original).map(processCheck),
    ...workloadChecks(e,original),
    ...coralReportChecks(e,original),
    ...roles.flatMap(physicianCheck),
    ...ohioRosterReview(ref),
  ]);
}
