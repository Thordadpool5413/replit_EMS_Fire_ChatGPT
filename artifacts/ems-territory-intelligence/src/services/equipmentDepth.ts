import {
  findProviderEvidenceByConfirmedKeys,
  type ProviderEquipmentEvidence,
  type ProviderEvidence,
  type ProviderEvidenceSource,
} from '../data/providerProfileEvidence';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import {profileSourceKey} from './departmentIdentity';
import {providerEquipmentLabels} from './providerCardIntelligence';
import type {PublicProviderProfile} from './publicProviderProfile';
import {observationKey, uniqueObservations} from './reconcileProviderEvidence';
import type {DepthFact} from './retainedDepth';

// NPI and NERIS keys do not contain the directory state abbreviation.
const reviewedStates: Record<string, string> = {
  'NPI:1710983929':'CA', 'NPI:1457336489':'CO', 'NPI:1649261744':'FL',
  'NPI:1730186271':'IL', 'NPI:1437159613':'NC', 'NERIS:FD27003711':'MN',
};

// Only the exact department's retained rows qualify. A grant mention, billing
// alias, copied record or altered amount cannot create a device observation.
function exactProvider(ref: ProviderProfileRef, e?: ProviderEvidence): ProviderEvidence | undefined {
  if (!e?.equipment?.length && !e?.procurement?.length) return;
  const key = profileSourceKey(ref);
  if (key !== e.registryKey) return;
  const valid = ref.source === 'registry'
    ? ref.id.startsWith('usfa:' + ref.state + ':') ||
      (ref.id.startsWith('nppes:') && reviewedStates[key] === ref.state)
    : ref.source === 'neris' ? reviewedStates[key] === ref.state : ref.source === 'state-ems';
  if (!valid) return;
  const retained = findProviderEvidenceByConfirmedKeys([key]);
  return retained?.registryKey === key ? retained : undefined;
}

function retainedRows<T extends {source: ProviderEvidenceSource}>(rows?: T[], originals?: T[]): T[] {
  if (!rows?.length || !originals?.length) return [];
  const supplied = new Set(rows.map(observationKey));
  return originals.filter(a => supplied.has(observationKey(a)) &&
    a.source?.label?.trim() && a.source.date?.trim() && /^https:\/\//.test(a.source.url));
}

// Scope belongs to each observation, including on profiles that report
// several device families. Orders, quotes, projections and approvals remain
// visible in the checks below. They cannot fill the historical checklist.
function historicalScope(key: string, a: ProviderEquipmentEvidence): string | undefined {
  const context = a.assetContext;
  if (a.status === 'Service agreement') {
    if (key === 'FDID:FL:07252' && context?.quantityBasis === 'dated-inventory' &&
        context.capitalProject?.sourceRecordId === 'M115372' && a.source.date === '2024-07-30')
      return 'July 2024 department ownership reported in the service memo';
    if (key === 'NPI:1710983929' && context?.scope === 'leased-assets' &&
        context.events?.some(event => event.kind === 'right-to-use' && event.date === '2023-06-30'))
      return 'Leased equipment at June 30, 2023 · ownership unverified';
    if (key === 'FDID:NY:31000' && a.category === 'ventilator' && a.source.date === '2026-06-16')
      return 'Existing ventilators identified in the repair award';
  }
  if (a.status === 'Purchase documented') {
    if (a.paidOn === a.source.date && (key === 'FDID:CA:15065' || key === 'NERIS:FD27003711'))
      return 'Paid fire or EMS invoice · receipt and installation unverified';
    if (key === 'FDID:FL:40040' && a.source.date === 'FY2023–25') return 'Completed capital purchases in FY2023–25';
    if (key === 'FDID:MA:21317' && context?.scope === 'public-access') return 'Joint public-access purchase and installation';
    if (key === 'FDID:UT:05002' && context?.events?.some(event => event.kind === 'received' && event.date === '2022'))
      return 'Received and paid in 2022 · order placed in 2021';
    if ((key === 'FDID:GA:05702' && a.lastPurchasedOn === '2024') ||
        (key === 'FDID:VA:84000' && a.lastPurchasedOn === '2015') ||
        (key === 'FDID:WA:17M04' && a.lastPurchasedOn === '2014'))
      return 'Department purchase reported for ' + a.lastPurchasedOn;
  }
  if (a.status === 'Documented historically') {
    switch (key) {
      case 'FDID:FL:52021': return 'Existing rescue monitors described in a grant request';
      case 'FDID:FL:19182': return 'Transport unit use reported by Malabar in April 2022';
      case 'FDID:FL:42082': return 'Public-access installation reported by July 2024';
      case 'FDID:FL:61091': return 'Monitor replacement reported in the 2023 annual report';
      case 'FDID:FL:19112': return 'Apparatus allocation reported in October 2020';
      case 'FDID:FL:10082': return 'Existing model in the trade-in package · exchange unverified';
      case 'NPI:1730186271':
      case 'FDID:IL:AA211': return 'Use reported in September 2022 council minutes';
      case 'FDID:MA:23052': return 'Fire department allocation reported for January 2024';
      case 'FDID:ME:C0260': return 'Apparatus inventory reported in January 2025';
    }
  }
  return undefined;
}

// Same field-reviewed memorandum as the competing manufacturer observation
// in retainedDepth. Only the model explicitly described as in use qualifies.
const miamiMemo = {
  label:'Miami-Dade County · Item 8(P)(13)', date:'2026-10-06',
  url:'https://www.miamidade.gov/govaction/legistarfiles/Matters/Y2026/261567.pdf',
};
const miami = (ref: ProviderProfileRef) => ref.state === 'FL' && ref.source === 'state-ems' && ref.id === '1312';

export function equipmentDepth(ref: ProviderProfileRef, records: PublicProviderProfile[], e?: ProviderEvidence): DepthFact[] {
  const key = profileSourceKey(ref);
  const matches = records.filter(p => p.registryKey === key);
  if (matches.length !== 1 || matches[0].stateCode !== ref.state) return [];
  const facts: DepthFact[] = [];
  if (miami(ref) && matches[0].name === 'Miami-Dade County Fire Rescue Department') {
    const scope = 'LIFEPAK-15 use at the memo date · LIFEPAK-35 installation unverified';
    for (const [key, value] of [['fleet.equipment', providerEquipmentLabels.monitor],
      ['fleet.model', 'LIFEPAK-15'], ['fleet.manufacturer', 'Stryker']])
      facts.push({key, value, scope, source:miamiMemo});
  }
  for (const a of retainedRows(e?.equipment, exactProvider(ref, e)?.equipment)) {
    const history = historicalScope(key, a);
    if (!history) continue;
    const type = providerEquipmentLabels[a.category];
    const scope = [history, a.model || type, 'Historical record only'].join(' · ');
    const add = (field: string, value?: string) => {
      if (value) facts.push({key:'fleet.' + field, value, scope, source:a.source});
    };
    add('equipment', type);
    add('manufacturer', a.manufacturer);
    if (a.model && !/\bfamily\b|not stated/i.test(a.model)) add('model', a.model);
    if (key === 'FDID:FL:07252' || key === 'FDID:GA:05702') add('owner', a.owner);
    // Preserve explicit year precision. Cache County reports an order year
    // and a separate receipt/payment year, neither an exact purchase date.
    if (a.status === 'Purchase documented' && ['FDID:GA:05702', 'FDID:VA:84000', 'FDID:WA:17M04'].includes(key))
      add('purchased', a.lastPurchasedOn);
  }
  return uniqueObservations(facts);
}

type EquipmentCheck = {topic:'Equipment'; value:string; question:string; source:ProviderEvidenceSource};

function nextQuestion(a: ProviderEquipmentEvidence): string {
  const context = a.assetContext;
  const replacement = context?.events?.find(event => event.kind.startsWith('replacement-'));
  if (replacement?.kind === 'replacement-reported')
    return 'Which serial numbers were retired and installed, and what dates do the exchange records show?';
  if (replacement?.kind === 'replacement-authorized' ||
      (a.status === 'Purchase approved' && context?.capitalProject?.purpose === 'replacement'))
    return 'Was the authorized replacement completed? Check receiving records and any trade-in receipts for the affected devices.';
  if (replacement?.kind === 'replacement-proposed' || context?.capitalProject?.purpose === 'replacement')
    return 'Did the replacement plan lead to a signed order? Which devices, if any, were exchanged?';
  if (a.status === 'Purchase approved') return 'Was an order issued under this approval? Which items have a signed receiving record?';
  if (a.status === 'Proposed purchase') return 'What decision followed this proposal? Is there an executed agreement or receiving record?';
  if (context?.scope === 'leased-assets') return 'Did the agency renew the lease, return the devices or buy them? Who holds title now?';
  if (a.status === 'Service agreement') return 'Which serial numbers remain covered? Who owns them and when does the latest signed service term end?';
  if (context?.scope === 'public-access') return 'Which sites still have these devices? Who maintains them and when were they last inspected?';
  if (a.paidOn || context?.quantityBasis === 'ordered-bundles' || context?.events?.some(event => event.kind === 'ordered') ||
      (a.status === 'Purchase documented' && /purchase order/i.test(a.details)))
    return 'Which receiving record links this transaction to device serial numbers and their current custodian?';
  return 'Which devices remain in use? Check the asset register for ownership, assignment and an approved replacement schedule.';
}

// Research prompts do not contribute to field coverage. The original source
// wording preserves distinctions such as projected, authorized and replaced.
export function equipmentChecks(ref: ProviderProfileRef, e?: ProviderEvidence): EquipmentCheck[] {
  const checks: EquipmentCheck[] = [];
  if (miami(ref) && (!e || e.registryKey === profileSourceKey(ref))) checks.push({
    topic:'Equipment', source:miamiMemo,
    value:'The county reported LIFEPAK-15 use and began purchasing LIFEPAK-35 monitors for vehicle retrofits.',
    question:'Which vehicles completed the retrofit, and which serial numbers were retired or reassigned?',
  });
  const retained = exactProvider(ref, e);
  for (const a of retainedRows(e?.equipment, retained?.equipment)) {
    const device = [providerEquipmentLabels[a.category], a.model || a.manufacturer || a.brand].filter(Boolean).join(' · ');
    checks.push({topic:'Equipment', value:device + ' · ' + a.details, question:nextQuestion(a), source:a.source});
  }
  // These three decisions have no device-level observations. Keep them out of
  // the checklist even when the contract includes a dated term or ceiling.
  for (const p of retainedRows(e?.procurement, retained?.procurement)) {
    const question = p.evidenceId === 'contra-costa-board-25-683-approval'
      ? 'Was the LIFEPAK service agreement signed? Which serial numbers and dates does the executed schedule cover?'
      : p.evidenceId === 'orange-council-25-0359-approval'
        ? 'Which invoices under the blanket order identify actual repairs or purchases and the devices involved?'
        : p.evidenceId === 'chicago-243444-original-award'
          ? 'Which line items under contract 243444 have receiving records that identify a device and its assigned unit?'
          : undefined;
    if (question && p.details) checks.push({topic:'Equipment', value:p.title + ' · ' + p.details, question, source:p.source});
  }
  return uniqueObservations(checks);
}
