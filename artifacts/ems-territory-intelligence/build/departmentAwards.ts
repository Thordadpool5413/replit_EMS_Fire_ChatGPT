import {reviewedFemaRecipientLinks} from './reviewedFemaRecipients';
import {buildFederalGrantArchive} from './federalGrantArchive';
import {buildFederalGrantDetails} from './federalAfgAwardDetails';
import {retainedFederalAwardDetailById} from './federalAwardDetails';
import { gunzipSync } from 'node:zlib';
import {readFileSync} from './directBuildReads';
import { profileSourceKey } from '../src/services/departmentIdentity';
import type { DirectoryProvider } from '../src/services/providerCatalog';
import type { ProviderFundingEvidence } from '../src/data/providerProfileEvidence';
import {federalContractObservation,texasGrantObservation,type FederalContractSourceRow,type TexasGrantSourceRow,type OtherFundingObservation} from '../src/services/retainedFundingSource';
import { resolveStateEmsAwards } from '../src/services/stateEmsAwards';
import { normalizeAwardRecipientName } from '../src/services/awardRecipientName';
import { resolveOpenFemaAfgAwards, indexOpenFemaAfgRowsByState, type OpenFemaAfgEdition, type FundingDisposition } from '../src/services/openFemaAfgAwards';
import { femaPublicAssistanceEdition } from './femaPublicAssistanceAwards';
import { resolveFemaPublicAssistanceAwards } from '../src/services/femaPublicAssistance';

type Contract = FederalContractSourceRow;
type StateGrantEdition = {
  date: string;
  url: string;
  rows: TexasGrantSourceRow[];
};
const texasGrantEditions: StateGrantEdition[] = JSON.parse(
  gunzipSync(readFileSync(new URL('./data/texas-fire-grants.json.gz', import.meta.url))).toString(),
);
function texasRecipientKey(recipient: string, county: string) {
  const name = normalizeAwardRecipientName(recipient)
    .replace(/\s+(?:inc|incorporated|llc)$/, '');
  return name + '|' + normalizeAwardRecipientName(county.replace(/ County$/i, ''));
}

const grants = JSON.parse(
  gunzipSync(readFileSync(new URL('./data/department-awards.json.gz', import.meta.url))).toString(),
) as OpenFemaAfgEdition;
export const openFemaAfgEdition = grants;
if (
  grants.schemaVersion !== 1 ||
  grants.dataset !== 'NonDisasterAssistanceFirefighterGrants' ||
  grants.datasetVersion !== 1 ||
  grants.programName !== 'Assistance to Firefighters Grants' ||
  grants.sourceRows !== grants.records.length ||
  new Set(grants.records.map(row => row.id)).size !== grants.records.length ||
  grants.records.some(row => row.programName !== grants.programName)
) {
  throw new Error('Pinned OpenFEMA AFG source edition failed integrity checks');
}
const afgRowsByState=indexOpenFemaAfgRowsByState(grants.records);
export const federalGrantDetailEdition=buildFederalGrantDetails(grants);
export const federalGrantArchiveEdition=buildFederalGrantArchive(grants);
export const federalGrantArchiveBySource=new Map(federalGrantArchiveEdition.records.map(r=>[r.femaSourceUrl,r]));
export const federalGrantDetailBySource=new Map(federalGrantDetailEdition.records.map(r=>[r.femaSourceUrl,r]));
const purchases: { throughDate: string; fromYear:number; byState: Record<string, { awards: Contract[]; status: string }> } =
  JSON.parse(
    readFileSync(new URL('../public/data/national-aed-procurement.json', import.meta.url), 'utf8'),
  );
export function departmentAwards(state: string, rows: DirectoryProvider[], countyNames: Record<string, string>) {
  const names = new Map<string, Set<string>>();
  for (const row of rows)
    for (const value of [row.name, ...(row.aliases ?? [])]) {
      const name = normalizeAwardRecipientName(value);
      if (!/\b(fire|ambulance|ems|rescue|emergency medical services)\b/.test(name)) continue;
      // Generic service labels and government-only payees cannot identify the operating agency.
      if (
        !name
          .replace(
            /\b(fire|ambulance|ems|rescue|emergency|medical|services?|department|volunteer|district|inc|company|of|and|the|city|county|town|municipal|corporation)\b/g,
            '',
          )
          .trim()
      )
        continue;
      const owners = names.get(name) ?? new Set<string>();
      owners.add(profileSourceKey(row.ref));
      names.set(name, owners);
    }
  const byProvider: Record<string, ProviderFundingEvidence[]> = {};
  const counters = {
    checked: grants.checked,
    grantRows: 0,
    stateGrantRows: 0,
    contractRows: 0,
    matched: 0,
    ambiguous: 0,
    unmatched: 0,
    contractCoverage: purchases.byState[state]?.status ?? 'unavailable',
  };
  const otherDispositions:FundingDisposition[]=[];
  const otherObservations:OtherFundingObservation[]=[];
  function accept(owners: Set<string> | undefined, event: ProviderFundingEvidence, sourceId:string, recipient:string, observation:OtherFundingObservation, sourceCounty?:string) {
    otherObservations.push(observation);
    const entry={sourceId,recipient,...(sourceCounty?{sourceCounty}:{})};
    if (!owners?.size) {
      counters.unmatched++;
      otherDispositions.push({...entry,status:'unmatched',providerKeys:[]});
      return;
    }
    if (owners.size !== 1) {
      counters.ambiguous++;
      otherDispositions.push({...entry,status:'ambiguous',providerKeys:[...owners].sort()});
      return;
    }
    const key = [...owners][0];
    (byProvider[key] ??= []).push(event);
    counters.matched++;
    otherDispositions.push({...entry,status:'linked',providerKeys:[key]});
  }
  const stateGrantRows=afgRowsByState.get(state)??[];
  const stateEdition={checked:grants.checked,firstFiscalYear:grants.firstFiscalYear,lastFiscalYear:grants.lastFiscalYear,records:stateGrantRows};
  const afgAwards = resolveOpenFemaAfgAwards(state, rows, stateEdition,reviewedFemaRecipientLinks(state,rows,stateGrantRows,federalGrantArchiveBySource));
  counters.grantRows = afgAwards.counters.sourceRows;
  counters.matched += afgAwards.counters.attachedRows;
  counters.ambiguous += afgAwards.counters.ambiguousRows;
  counters.unmatched += afgAwards.counters.unmatchedRows;
  for (const [key, events] of Object.entries(afgAwards.byProvider))
    byProvider[key] = [...(byProvider[key] ?? []), ...events.map(event=>{const detail=federalGrantDetailBySource.get(event.source.url),archive=federalGrantArchiveBySource.get(event.source.url);return {...event,...(detail?{federalGrantDetail:detail}:{}),...(archive?{federalGrantArchive:archive}:{})};})];
  for (const r of purchases.byState[state]?.awards ?? []) {
    counters.contractRows++;
    accept(names.get(normalizeAwardRecipientName(r.recipient)), {
      title: 'Federal contract recipient · ' + r.id,
      ...(retainedFederalAwardDetailById.has(r.id)?{federalAwardDetail:retainedFederalAwardDetailById.get(r.id)}:{}),
      equipmentSource:{recordId:'usaspending:'+r.id,field:'otherFundingObservation.record.description',text:r.description,role:'contract-recipient'},
      status: 'Awarded',
      ...(r.awardAmount != null ? { amount: r.awardAmount } : {}),
      basis:
        'Supplier or service contractor: ' + r.recipient + '. Federal award description: ' + r.description,
      source: {
        label: 'USAspending federal contract',
        date: r.startDate,
        url: 'https://www.usaspending.gov/award/' + encodeURIComponent(r.id),
      },
    },'usaspending:'+r.id,r.recipient,federalContractObservation(state,r,purchases,purchases.byState[state].status));
  }
  if (state === 'TX') {
    const byCountyAndName = new Map<string, Set<string>>();
    for (const row of rows) {
      const county = countyNames[row.county];
      if (!county || row.countyBasis || row.kind === 'ems') continue;
      for (const alias of [row.name, ...(row.aliases ?? [])]) {
        const name = texasRecipientKey(alias, county);
        const owners = byCountyAndName.get(name) ?? new Set<string>();
        owners.add(profileSourceKey(row.ref));
        byCountyAndName.set(name, owners);
      }
    }
    for (const edition of texasGrantEditions) {
      for (const row of edition.rows) {
        counters.stateGrantRows++;
        accept(byCountyAndName.get(texasRecipientKey(row.recipient, row.county)), {
          title: 'Texas HB 2604 award · ' + row.purpose,
          equipmentSource:{recordId:'texas:'+edition.date+':'+row.index+':'+row.page,field:'otherFundingObservation.record.purpose',text:row.purpose,role:'grant-recipient'},
          status: 'Awarded',
          fiscalYear: 2026,
          amount: row.amount,
          basis: row.recipient + ' · ' + row.county + ' County · Grant approval for ' + row.purpose +
            '. The funding table records the award amount. Delivery and payment dates are unspecified.',
          source: {
            label: 'Texas A&M Forest Service · final approval ' + row.index,
            date: edition.date,
            url: edition.url + '#page=' + row.page,
          },
        },'texas:'+edition.date+':'+row.index+':'+row.page,row.recipient,texasGrantObservation(row,edition),row.county);
      }
    }
  }
  const stateEms = resolveStateEmsAwards(state, rows.map(row => ({
    key: profileSourceKey(row.ref), name: row.name, aliases: row.aliases,
  })));
  for (const [key, events] of Object.entries(stateEms.byProvider)) (byProvider[key] ??= []).push(...events);
  const publicAssistance = resolveFemaPublicAssistanceAwards(
    state,
    rows,
    femaPublicAssistanceEdition,
  );
  for (const [key, events] of Object.entries(publicAssistance.byProvider))
    (byProvider[key] ??= []).push(...events);
  // Public source rows and candidate suggestions stay separate from attached profile evidence.
  return {
    byProvider,
    counters: {
      ...counters,
      firstFiscalYear: grants.firstFiscalYear,
      lastFiscalYear: grants.lastFiscalYear,
      afg: afgAwards.counters,
      publicAssistance: publicAssistance.counters,
    },
    stateEms,
    otherObservations,
    dispositions:{afg:afgAwards.dispositions,publicAssistance:publicAssistance.dispositions,other:otherDispositions},
  };
}
