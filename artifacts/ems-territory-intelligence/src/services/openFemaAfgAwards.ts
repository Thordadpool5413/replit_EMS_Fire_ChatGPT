import type { ReviewedStateAwardLink } from '../data/stateEmsAwardTypes';
import type { ProviderFundingEvidence } from '../data/providerProfileEvidence';
import { departmentProfile, profileSourceKey } from './departmentIdentity';
import type { DirectoryProvider } from './providerCatalog';
import { normalizeAwardRecipientName } from './awardRecipientName';

export const OPENFEMA_AFG_PROGRAM = 'Assistance to Firefighters Grants';
const OPENFEMA_AFG_SOURCE =
  'https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants';

export type OpenFemaAfgRow = {
  id: string;
  awardNumber: string;
  vendorState: string;
  vendorName: string;
  awardAmount: number | null;
  fiscalYear: number;
  programName: string;
};

export type OpenFemaAfgEdition = {
  schemaVersion: 1;
  source: string;
  dataset: string;
  datasetVersion: 1;
  programName: string;
  checked: string;
  retrievedAt: string;
  sourceRows: number;
  firstFiscalYear: number;
  lastFiscalYear: number;
  records: OpenFemaAfgRow[];
};

export type FundingDisposition = {
  sourceId:string; recipient:string; status:'linked'|'ambiguous'|'unmatched'|'outside_eligible_scope'|'duplicate_observation'|'review_required';
  providerKeys:string[]; evidenceId?:string; sourceCounty?:string; reason?:string;
};
export type OpenFemaAfgCounters = {
  sourceRows: number;
  attachedRows: number;
  ambiguousRows: number;
  unmatchedRows: number;
  profileCount: number;
  firstFiscalYear: number;
  lastFiscalYear: number;
};

/** Partition a retained edition once; keep native row identity, order and every
 * reported jurisdiction (including out-of-directory scope). The matching policy
 * and historical award semantics remain unchanged. */
export function indexOpenFemaAfgRowsByState(records: readonly OpenFemaAfgRow[]){
 const states = new Map<string, OpenFemaAfgRow[]>();
 for(const row of records){
  const bucket=states.get(row.vendorState);
  if(bucket)bucket.push(row);
  else states.set(row.vendorState,[row]);
 }
 return states;
}

// Fallback for the complete operating name only. Preserve every district,
 // unit, direction and jurisdiction. Never expand a bare municipal payee.
function expandedRecipient(name:string){
  const expanded=name.replace(/\bf\s*d$/,'fire department')
    .replace(/\bv\s*f\s*c\b/g,'volunteer fire company')
    .replace(/\b(fire engine|hose|engine) co\b/g,'$1 company')
    .replace(/\b(ambulance|rescue) svc\b/g,'$1 service')
    .replace(/\bassoc\b/g,'association')
    .replace(/\be\s*m\s*s\b/g,'emergency medical services')
    .replace(/\bf\s*p\s*d\b/g,'fire protection district')
    .replace(/\bfire prot(?:ection)? distr\b/g,'fire protection district')
    .replace(/\b(fire|rescue) and (rescue|emergency medical services|ambulance|fire)\b/g,'$1 $2')
    .replace(/\b(fire|rescue|ambulance) svcs\b/g,'$1 services')
    .replace(/\bfire dept\b/g,'fire department');
  if(!/\b(fire department|fire company|fire district|fire protection district|ambulance|rescue|emergency medical services)\b/.test(expanded))return;
  if(!/[a-z]{2}/.test(expanded.replace(/\b(fire|engine|company|department|ambulance|rescue|volunteer|emergency|medical|services?|protection|district|association|town|township|city|county|village|and|of|the|no|number)\b/g,'')))return;
  return expanded;
}

export function resolveOpenFemaAfgAwards(
  state: string,
  providers: DirectoryProvider[],
  edition: Pick<OpenFemaAfgEdition, 'checked' | 'records' | 'firstFiscalYear' | 'lastFiscalYear'>,
  reviewed:ReadonlyMap<string,ReviewedStateAwardLink>=new Map(),
  allowExpansion:(award:OpenFemaAfgRow,provider:DirectoryProvider)=>boolean=()=>false,
) {
  const names = new Map<string, Set<string>>();
  const expandedNames=new Map<string,Set<DirectoryProvider>>();
  const stateProviderKeys = new Set<string>();
  for (const provider of providers) {
    if (provider.ref.state !== state) continue;
    const canonicalKey = profileSourceKey(departmentProfile(provider.ref));
    stateProviderKeys.add(canonicalKey);
    for(const value of [provider.name,...(provider.aliases??[])]){
      const expanded=expandedRecipient(normalizeAwardRecipientName(value));
      if(!expanded)continue;
      const rows=expandedNames.get(expanded)??new Set<DirectoryProvider>();
      rows.add(provider);
      expandedNames.set(expanded,rows);
    }
    const values = [provider.name, ...(provider.aliases ?? [])];
    if (!values.some((value) => /\b(fire|ambulance|ems|rescue|emergency medical services)\b/i.test(value)))
      continue;
    for (const value of values) {
      const name = normalizeAwardRecipientName(value);
      if (!name) continue;
      const owners = names.get(name) ?? new Set<string>();
      owners.add(canonicalKey);
      names.set(name, owners);
    }
  }

  const byProvider: Record<string, ProviderFundingEvidence[]> = {};
  const counters: OpenFemaAfgCounters = {
    sourceRows: 0,
    attachedRows: 0,
    ambiguousRows: 0,
    unmatchedRows: 0,
    profileCount: 0,
    firstFiscalYear: edition.firstFiscalYear,
    lastFiscalYear: edition.lastFiscalYear,
  };
  const dispositions:FundingDisposition[]=[];
  const profiles = new Set<string>();
  const evidenceIds = new Set<string>();
  const normalizedRecipients = new Map<string,string>();

  for (const row of edition.records) {
    if (row.vendorState !== state) continue;
    counters.sourceRows++;
    const entry={sourceId:row.id,recipient:row.vendorName};
    if (row.programName !== OPENFEMA_AFG_PROGRAM || !row.id || !row.vendorName) {
      counters.unmatchedRows++;
      dispositions.push({...entry,status:'unmatched',providerKeys:[]});
      continue;
    }
    const review=reviewed.get(row.id);
    if(review&&review.recordId!==row.id)throw Error('Reviewed FEMA award identity differs');
    if(review&&!stateProviderKeys.has(review.providerKey))throw Error('Reviewed FEMA provider missing');
    let normalized=normalizedRecipients.get(row.vendorName);
    if(normalized===undefined){normalized=normalizeAwardRecipientName(row.vendorName);normalizedRecipients.set(row.vendorName,normalized);}
    const candidates=!review&&!names.has(normalized)?expandedNames.get(expandedRecipient(normalized)??''):undefined;
    const single=candidates?.size===1?[...candidates][0]:undefined;
    const expanded=single&&!single.countyConflict&&single.county&&
      expandedRecipient(normalizeAwardRecipientName(single.name))===expandedRecipient(normalized)&&
      allowExpansion(row,single)?profileSourceKey(departmentProfile(single.ref)):undefined;
    const owners = expanded?new Set([expanded]):review?new Set([review.providerKey]):names.get(normalized);
    if (!owners?.size) {
      counters.unmatchedRows++;
      dispositions.push({...entry,status:'unmatched',providerKeys:[]});
      continue;
    }
    if (owners.size !== 1) {
      counters.ambiguousRows++;
      dispositions.push({...entry,status:'ambiguous',providerKeys:[...owners].sort()});
      continue;
    }

    const [key] = owners;
    const evidenceId = `fema-afg:${row.id}`;
    if (evidenceIds.has(evidenceId))
      throw new Error(`Duplicate OpenFEMA AFG source record: ${row.id}`);
    evidenceIds.add(evidenceId);
    const amountBasis =
      'OpenFEMA-reported award amount. FEMA notes funds may be de-obligated and the amount is not final until the award is closed.';
    const evidence: ProviderFundingEvidence = {
      evidenceType: 'fema-afg',
      ...(review?{identityReview:review}:{}),
      evidenceId,
      documentId: row.id,
      awardCode: row.awardNumber,
      awardCycle: `FY ${row.fiscalYear}`,
      recipient: row.vendorName,
      amountBasis,
      fundingStatus: 'FEMA Assistance to Firefighters Grant recipient; closure and final net amount are not established by this row.',
      title: `Assistance to Firefighters Grant · ${row.awardNumber}`,
      ...(row.awardAmount !== null ? { amount: row.awardAmount } : {}),
      status: 'Awarded',
      fiscalYear: row.fiscalYear,
      basis:
        (expanded?'Unique expanded recipient name in the same state. Confirm recipient identity in the field. ':'')+
        `OpenFEMA identifies ${row.vendorName} as the grant recipient for ${row.programName} ` +
        `in FY ${row.fiscalYear}. This award record does not establish a specific item, ` +
        `purchase, expenditure, supplier, delivery, ownership or current equipment inventory.`,
      source: {
        label: `OpenFEMA AFG · ${row.awardNumber}`,
        date: `FY ${row.fiscalYear}`,
        url: `${OPENFEMA_AFG_SOURCE}/${encodeURIComponent(row.id)}`,
        excerpt: `${row.vendorName} · ${row.programName} · award amount as reported by FEMA.`,
      },
      rowId: row.awardNumber,
      observedOn: edition.checked,
    };
    (byProvider[key] ??= []).push(evidence);
    profiles.add(key);
    counters.attachedRows++;
    dispositions.push({...entry,status:'linked',providerKeys:[key],evidenceId,...(review?{reason:'exact reviewed federal recipient relationship'}:expanded?{reason:'unique same-state expanded recipient name'}:{})});
  }
  counters.profileCount = profiles.size;
  return { byProvider, counters, dispositions };
}

// Source-grain public observation; independent of recipient identity resolution.
export type AfgSourceObservation={
 awardNumber:string; fiscalYear:number; awardAmount:number|null;
 programName:string; sourceUrl:string; observedOn:string; federalGrantDetail?:import('./retainedFederalGrantDetail').FederalGrantDetail; federalGrantArchive?:import('./retainedFederalGrantArchive').FederalGrantArchiveGroup;
};
export function afgSourceObservation(row:OpenFemaAfgRow,observedOn:string):AfgSourceObservation{
 return {awardNumber:row.awardNumber,fiscalYear:row.fiscalYear,awardAmount:row.awardAmount,programName:row.programName,sourceUrl:OPENFEMA_AFG_SOURCE+'/'+encodeURIComponent(row.id),observedOn};
}

/** The two federal supplements bind to the exact FEMA award. Deliver their
 * recipient-address county independently of provider identity; never use the
 * place of performance, a provider's directory county, or a majority vote.
 * Conflicting or invalid county evidence stays unassigned in this projection. */
export function retainedAfgRecipientCounty(
 observation:AfgSourceObservation|undefined,state:string,
 countyState:ReadonlyMap<string,string>,countyNames:Readonly<Record<string,string>>,
):string|undefined{
 if(!observation)return;
 const detail=observation.federalGrantDetail,archive=observation.federalGrantArchive;
 if(detail&&(detail.femaSourceUrl!==observation.sourceUrl||detail.awardNumber!==observation.awardNumber||detail.state!==state))return;
 if(archive&&(archive.femaSourceUrl!==observation.sourceUrl||archive.awardNumber!==observation.awardNumber||archive.state!==state))return;
 const counties=new Set([...(archive?.recipientCountyFips??[]),...(detail?.recipientCountyFips?[detail.recipientCountyFips]:[])]);
 if(counties.size!==1)return;
 const [county]=counties;
 if(!/^\d{5}$/.test(county)||countyState.get(county)!==state||!Object.hasOwn(countyNames,county))return;
 return county;
}
