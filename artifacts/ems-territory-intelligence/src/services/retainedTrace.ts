import type { FieldGroup } from './providerSourceContextCore';
import pairs from './accountResearch/ohioRosterPairs.json';

// Route equality only. Never use shared digits or county as an identity key.
export function rosterReview(route: string) {
  const pair = pairs.find(p => p.ems === route || p.other === route);
  if (!pair) return;
  const code = pair.ems.split('/').pop();
  const counterpart = pair.ems === route ? pair.other : pair.ems;
  const role = pair.primary === 2 ? 'Two primary listings' :
    pair.deputy ? (code === '25-117' ? 'Primary and associate' : 'Primary and assistant') : 'One primary listing';
  const summary = role + ' · Agency name, city and county align across both profiles after standardizing abbreviations. Current appointment unverified.';
  const evidence = pair.other.includes('nppes:')
    ? 'The billing NPI cannot establish clinical authority.'
    : 'The fire registry and EMS codes share digits, but do not establish clinical authority.';
  const question = code === '21-111'
    ? 'The 2022 protocol names Genoa EMS 21-111 and trustees approved an appointment effective January 2023. Which renewal identifies the current signatory and covered bases?'
    : pair.primary === 2
    ? 'Two primary listings conflict. Which signed agreements identify each organization, covered bases and dates?'
    : pair.deputy
    ? 'Which signed appointment names the primary director, separates the deputy role and lists covered bases and dates?'
    : 'Which signed appointment lists the protocol signatory, covered bases and dates?';
  return {pair, counterpart, summary, question: summary + ' For Ohio EMS ' + code + ' and ' + pair.identifier + ', ask the clinical coordinator. ' + question + ' ' + evidence};
}

export const evidenceRequests = [
  ['Organization', 'organization.through', 'When does the operating agreement end? Request the current agreement and amendments.'],
  ['Operations', 'operations.crew', 'How many people staff each unit by shift? Check the dated duty roster.'],
  ['Operations', 'operations.mutualAid', 'Which agencies provide mutual aid, under what conditions? Request the active agreement.'],
  ['Purchasing', 'purchasing.effective', 'When did the current purchasing delegation take effect? Check the signed resolution.'],
  ['Purchasing', 'purchasing.through', 'When does that delegation expire? Check renewals separately from the budget year.'],
  ['Medical direction', 'medical.contact', 'Which public business channel reaches the appointed medical director? Verify it with the clinical office.'],
  ['Medical direction', 'medical.through', 'When does the appointment expire? Check the signed term and renewals.'],
  ['Equipment', 'fleet.custodian', 'Who is responsible for each asset today? Request the signed assignment list.'],
  ['Equipment', 'fleet.station', 'Where is each serial number assigned? Check the current asset roster.'],
  ['Equipment', 'fleet.price', 'What was the net price per device? Separate accessories, service and trade-ins on the invoice.'],
  ['Equipment', 'fleet.currency', 'Which currency does the device invoice specify?'],
  ['Replacement', 'fleet.replacement', 'Which replacement year has been authorized for this asset? Request the approved capital schedule.'],
  ['Replacement', 'fleet.replaceDate', 'Is an exact replacement date approved? Check the dated schedule separately from warranty expiry.'],
] as const;

// Index only native rows already released to this profile. Keep ordinals to
// retrieve the matching observation, including its scope and source edition.
export function fieldMatches(groups: readonly FieldGroup[], query: string) {
  const words = query.trim().toLowerCase().split(/\s+/);
  if (!query.trim()) return [];
  const hits = new Map<string, {group: FieldGroup; field: string; rows: number[]}>();
  for (const group of groups) {
    group.rows.forEach((row, index) => {
      for (const {field} of row) {
        const key = group.id + ':' + field;
        const hit = hits.get(key);
        if (hit) {
          if (hit.rows[hit.rows.length - 1] !== index) hit.rows.push(index);
          continue;
        }
        const label = (key + ' ' + group.subject).toLowerCase();
        if (words.every(w => label.includes(w))) hits.set(key, {group, field, rows: [index]});
      }
    });
  }
  return Array.from(hits.values());
}
