import type { LedgerRecord } from './reconciliationRecord';
import { municipalBeneficiaryReviews } from './municipalBeneficiaryEvidence';

type Depth = { summary: string; check: string; category: string; links?: string[] };
type Review = { task: string; uei: string };
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const day = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
const decimal = (s: string) => /^-?\d+(?:\.\d{1,2})?$/.test(s) && Number.isFinite(Number(s));

// An award total can repeat on several transactions and on the REST detail.
// Preserve a missing value and withhold conflicting totals. Never sum them.
function amount(values: (string | number | null)[]) {
  const reported = values.filter(v => v != null && v !== '');
  if (reported.some(v => !decimal(String(v)))) return 'invalid';
  const unique = new Set(reported.map(Number));
  return unique.size > 1 ? 'conflicting reports' : unique.size ? usd.format([...unique][0]) : 'unreported';
}

// docs/fema-authoritative-award-evidence-2026-12-07.md, Exhibit J-1 of both city audits.
const nomeId = 'AK/3/14633fe6-0efc-4cbd-8a85-1b26d8cfb1f6';
function nome(r: LedgerRecord): Depth | undefined {
  const g = r.fundingObservation!;
  if (r.sourceState !== 'AK' ||
      r.label !== 'CITY OF NOME VOLUNTEER AMBULANCE DE' || g.awardNumber !== 'EMW-2016-FO-05905' ||
      g.fiscalYear !== 2016 || g.awardAmount !== 12858 || g.federalGrantArchive || g.federalGrantDetail) return;
  return {
    category: 'Audited expenditures',
    summary: 'Nome reported $858 in FY2017 and $12,000 in FY2018 against one $12,858 FY2016 award. Both audits cite the award number in Exhibit J-1 (PDF text only).',
    check: 'Confirm the original beneficiary and its identifier. Norton Sound Health Corporation assumed service on May 2, 2024. The handover does not establish who received the earlier grant.',
    links: [
      'https://www.nomealaska.org/DocumentCenter/View/402/FY-2017-Audited-Financial-Statements#page=73',
      'https://www.nomealaska.org/DocumentCenter/View/385/FY-2018-Audited-Financial-Statements#page=78',
      'https://www.nortonsoundhealth.org/press-release-nshc-assumes-nome-ambulance-services/',
    ],
  };
}

// Call only with the task and UEI validated by heldSourceReview. This projection
// describes source records and cannot return a provider key or an opportunity.
export function awardReviewDepth(r: LedgerRecord, review: Review): Depth | undefined {
  const g = r.fundingObservation;
  if (!g || (review.task !== 'recipient' && r.id !== nomeId) || r.routes?.length || ['linked', 'excluded', 'duplicate'].includes(r.status) ||
      g.programName !== 'Assistance to Firefighters Grants' ||
      g.sourceUrl !== 'https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/' + r.id.split('/').at(-1) ||
      !g.awardNumber.startsWith('EMW-' + g.fiscalYear + '-')) return;
  if (review.task === 'grantNone') return nome(r);
  if (review.task !== 'recipient' || !/^[A-Z0-9]{12}$/.test(review.uei)) return;
  const a = g.federalGrantArchive, d = g.federalGrantDetail;
  const rows = a?.rows ?? [];
  const awardId = 'ASST_NON_' + g.awardNumber + '_070';
  if ((!d && !rows.length) || (d && (d.id !== awardId || d.recipientUei !== review.uei ||
      d.sourceUrl !== 'https://api.usaspending.gov/api/v2/awards/' + awardId + '/'))) return;
  const actions: string[] = [];
  const keys = new Set<string>();
  const periods = new Set<string>();
  let undated = false;
  function period(start: string | null, end: string | null) {
    if (!start || !end) undated = true;
    else if (day(start) && day(end) && start <= end) periods.add(start + ' to ' + end);
    else periods.add('invalid dates');
  }
  if (d) period(d.startDate, d.endDate);
  for (const row of rows) {
    const v = row.values;
    if (row.awardId !== awardId || v.assistance_award_unique_key !== awardId ||
        row.sourceId !== r.id || v.award_id_fain !== g.awardNumber || v.cfda_number !== '97.044' ||
        v.recipient_uei !== review.uei || row.nativeObservationKey !== v.assistance_transaction_unique_key ||
        keys.has(row.nativeObservationKey) || !day(v.action_date) || !decimal(v.federal_action_obligation) ||
        v.action_date_fiscal_year !== String(a?.archive.fiscalYear)) return;
    keys.add(row.nativeObservationKey);
    const value = Number(v.federal_action_obligation);
    actions.push(v.action_date + ' (' + v.action_type_description + ', CSV row ' + row.sourceRow +
      ') ' + (value > 0 ? '+' : '') + usd.format(value));
    period(v.period_of_performance_start_date, v.period_of_performance_current_end_date);
  }
  const total = amount([...rows.map(t => t.values.total_obligated_amount), d?.obligation ?? null]);
  const outlay = amount([...rows.map(t => t.values.total_outlayed_amount_for_overall_award), d?.outlay ?? null]);
  const term = periods.size > 1 ? 'conflicting dates' : periods.size === 0 ? 'unreported' :
    [...periods][0] + (undated ? ' (some dates missing)' : '');
  const heading = 'FEMA FY' + g.fiscalYear + ' award ' + (g.awardAmount == null ? 'unreported' : usd.format(g.awardAmount));
  const activity = a ? 'USAspending FY' + a.archive.fiscalYear + ' obligation changes ' +
    actions.sort().join(', ') : 'USAspending award detail';
  const facts = [heading, activity, 'Total obligated ' + total + ', outlay ' + outlay, 'Performance period ' + term];
  if (rows.some(t => t.recipientCountyFips && t.performanceCountyFips && t.recipientCountyFips !== t.performanceCountyFips))
    facts.push('Recipient and performance counties differ');
  const summary = facts.join('. ') + '.';
  const links = d ? [d.sourceUrl] : [];
  if (a && /^https:\/\/files\.usaspending\.gov\/award_data_archive\/FY\d{4}_070_Assistance_Full_\d{8}\.zip$/.test(a.archive.url) &&
      a.archive.url.includes('/FY' + a.archive.fiscalYear + '_')) links.push(a.archive.url);
  const p = d?.reviewedPurchase;
  if (p && p.awardNumber === g.awardNumber && p.recipient === d?.recipient && p.recipientUei === review.uei &&
      p.scope === 'nonmedical-communications' && p.status === 'payment-reported' &&
      p.opportunityDisposition === 'exclude-grant-from-medical-pipeline' &&
      p.evidence.every(e => e.sourceUrl.startsWith('https://www.mofd.org/'))) {
    return {
      category: 'Nonmedical radio project',
      summary: 'Requested scope was ' + p.purpose + '. The district reported paying ' + p.supplier +
        ' on ' + p.paymentDate + '. ' + summary,
      check: 'Keep this grant outside medical sales. Verify delivery and the operating department separately before recording any inventory.',
      links: [...p.evidence.map(e => e.sourceUrl), ...links],
    };
  }
  // scripts/data/report_recipient_crosswalk.py, municipal review dated 2026-12-08.
  if (r.id === 'TX/1537/ff167609-3950-4525-8546-6aee302fd452' && g.awardNumber === 'EMW-2024-FG-05533' &&
      review.uei === 'ENS6MKS1ZL18' && r.label === 'CITY OF FORT WORTH' && g.awardAmount === 1636363.63 &&
      rows.some(t => t.nativeObservationKey === '7022_EMW-2024-FG-05533_EMW-2024-FG-05533-0_97.044_0' &&
        t.values.federal_action_obligation === '1636363.63')) {
    return {
      category: 'Municipal approval',
      summary: 'Fort Worth approved M&C 26-0031 on January 13, 2026 with a $163,636.37 EMS Fund match. The city, program and amount agree, but the council listing omits the award ID. ' + summary,
      check: 'Obtain the signed award and beneficiary schedule. Municipal approval alone does not identify the operating department or purchaser.',
      links: ['https://fortworthgov.legistar.com/MeetingDetail.aspx?GUID=C2CFC947-1B99-4406-B284-7CB52CC4D39F&ID=1354714&Options=info%7C&Search=', ...links],
    };
  }
  // Existing municipal review bindings also verify the transaction amount and legal name.
  let reviewed;
  try {
    [reviewed] = municipalBeneficiaryReviews(rows);
  } catch {
    // A changed transaction must not inherit the municipal context or break the ledger.
    return;
  }
  if (reviewed) {
    return {
      category: 'Reported parties',
      summary: 'Municipal context only. ' + reviewed.purpose + ' Reported parties include ' +
        reviewed.reportedBeneficiaries.map(b => b.name).join(', ') + '. ' + summary,
      check: 'Verify the exact award ID and each party’s role in a signed schedule. Keep proposed allocations separate from payments.',
      links: [...reviewed.decisionSources, ...links],
    };
  }
  const negative = rows.some(t => Number(t.values.federal_action_obligation) < 0);
  return {
    category: negative ? 'Negative obligation change' : rows.length ? 'Federal award action' : 'Federal award detail',
    summary,
    check: negative ? 'Check the amendment and beneficiary schedule before interpreting the reduction. An adjustment alone does not establish a refund or closeout.' :
      'Verify the beneficiary and funded purpose in the award documents. Dates and outlays alone do not establish spendable funds.',
    links,
  };
}
