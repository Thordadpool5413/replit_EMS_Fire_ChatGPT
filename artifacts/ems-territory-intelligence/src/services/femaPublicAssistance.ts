import type { DirectoryProvider } from './providerCatalog';
import { departmentProfile, profileSourceKey } from './departmentIdentity';
import { normalizeAwardRecipientName } from './awardRecipientName';
import type { FundingDisposition } from './openFemaAfgAwards';
import type { ProviderFundingEvidence } from '../data/providerProfileEvidence';

export type FemaPublicAssistanceRow = {
  id: string;
  applicantId: string;
  applicantName: string;
  stateAbbreviation: string;
  county: string | null;
  projectTitle: string | null;
  damageCategoryCode: string;
  disasterNumber: number;
  pwNumber: number;
  versionNumber: number | null;
  dateObligated: string;
  federalShareObligated: number | null;
  fundingStatus: 'O' | 'S' | 'N' | string;
  eligibilityStatus: 'E' | 'P' | 'I' | 'C' | string;
  paCloseoutStatus: 'O' | 'C' | string;
};

export type FemaPublicAssistanceEdition = {
  schemaVersion: 1;
  source: string;
  dataset: string;
  datasetVersion: 2;
  datasetFieldsLastRefresh: string;
  retrievedAt: string;
  terms: string[];
  queryCounts: Record<string, number>;
  uniqueSourceRows: number;
  records: FemaPublicAssistanceRow[];
};

type FemaAwardCounters = {
  sourceRows: number;
  eligibleAndObligatedRows: number;
  attachedRows: number;
  ambiguousRows: number;
  unmatchedRows: number;
  profileCount: number;
};

const SOURCE =
  'https://www.fema.gov/api/open/v2/PublicAssistanceGrantAwardActivities';

// Exact retained public project fields; independent of applicant-to-provider resolution.
// Preserve nullable and signed values. The edition-native ID is not a persistent cross-edition key.
export type PaSourceObservation=FemaPublicAssistanceRow&{
  retrievedAt:string;datasetFieldsLastRefresh:string;sourceUrl:string;
};
export function paSourceObservation(row:FemaPublicAssistanceRow,edition:Pick<FemaPublicAssistanceEdition,'retrievedAt'|'datasetFieldsLastRefresh'>):PaSourceObservation{
  return {id:row.id,applicantId:row.applicantId,applicantName:row.applicantName,stateAbbreviation:row.stateAbbreviation,
    county:row.county,projectTitle:row.projectTitle,damageCategoryCode:row.damageCategoryCode,disasterNumber:row.disasterNumber,
    pwNumber:row.pwNumber,versionNumber:row.versionNumber,dateObligated:row.dateObligated,federalShareObligated:row.federalShareObligated,
    fundingStatus:row.fundingStatus,eligibilityStatus:row.eligibilityStatus,paCloseoutStatus:row.paCloseoutStatus,
    retrievedAt:edition.retrievedAt,datasetFieldsLastRefresh:edition.datasetFieldsLastRefresh,
    sourceUrl:'https://www.fema.gov/openfema-data-page/public-assistance-grant-award-activities-v2'};
}

function sourceUrl(row: FemaPublicAssistanceRow, version: number) {
  const applicantId = row.applicantId.replace(/'/g, "''");
  const filter =
    `applicantId eq '${applicantId}' and disasterNumber eq ${row.disasterNumber} ` +
    `and pwNumber eq ${row.pwNumber} and versionNumber eq ${version}`;
  return `${SOURCE}?%24filter=${encodeURIComponent(filter)}&%24top=100`;
}

function fundingEvidence(
  row: FemaPublicAssistanceRow,
  retrievedAt: string,
): ProviderFundingEvidence {
  const version = row.versionNumber ?? 0;
  const date = row.dateObligated.slice(0, 10);
  const project = row.projectTitle?.trim() || 'Buildings and equipment project';
  const amountIdentity =
    row.federalShareObligated == null ? 'amount-unreported' : String(row.federalShareObligated);
  const evidenceId = [
    'fema-pa',
    row.applicantId,
    `DR${row.disasterNumber}`,
    `PW${row.pwNumber}`,
    `v${version}`,
    date,
    amountIdentity,
  ].join(':');
  const closeout =
    row.paCloseoutStatus === 'C'
      ? 'C — closed'
      : row.paCloseoutStatus === 'O'
        ? 'O — open'
        : row.paCloseoutStatus;
  const amountBasis =
    'Federal share obligated for this project version. FEMA notes it can be partial and that a negative amount is a de-obligation; versions are not cumulative totals.';
  const countyNote = row.county
    ? ` FEMA's applicant-county field reports “${row.county}”; this is not a provider service-area claim.`
    : '';

  return {
    evidenceType: 'fema-public-assistance',
    ...(row.projectTitle?{equipmentSource:{recordId:row.id,field:'paObservation.projectTitle',text:row.projectTitle,role:'assistance-applicant' as const}}:{}),
    evidenceId,
    documentId: row.applicantId,
    awardCode: `DR${row.disasterNumber}-PW${row.pwNumber}-v${version}`,
    awardCycle: `FEMA disaster ${row.disasterNumber}`,
    transactionId: `FEMA-PA-DR${row.disasterNumber}-PW${row.pwNumber}`,
    projectCloseoutStatus: closeout,
    recipient: row.applicantName,
    ...(row.county ? { reportedCounty: row.county } : {}),
    amountBasis,
    fundingStatus: `O — obligated; E — eligible; project closeout ${closeout}`,
    title: `FEMA Public Assistance · ${project}`,
    ...(row.federalShareObligated != null ? { amount: row.federalShareObligated } : {}),
    status:
      row.federalShareObligated != null && row.federalShareObligated < 0
        ? 'De-obligation'
        : 'Awarded',
    basis:
      `FEMA reports this project worksheet as an eligible, obligated Public Assistance award ` +
      `(disaster ${row.disasterNumber}, PW ${row.pwNumber}, version ${version}; ` +
      `${row.damageCategoryCode}). The record describes the funding project, not itemized ` +
      `equipment ownership, a completed purchase, payment, delivery, or installed inventory.` +
      countyNote,
    source: {
      label: `FEMA Public Assistance · DR${row.disasterNumber} PW${row.pwNumber} v${version}`,
      date,
      url: sourceUrl(row, version),
      excerpt: `Applicant: ${row.applicantName}. Project title: ${project}. FEMA category: ${row.damageCategoryCode}.`,
    },
    rowId: `DR${row.disasterNumber} · PW ${row.pwNumber} · version ${version}`,
    observedOn: retrievedAt.slice(0, 10),
  };
}

export function resolveFemaPublicAssistanceAwards(
  state: string,
  providers: DirectoryProvider[],
  edition: Pick<FemaPublicAssistanceEdition, 'retrievedAt' | 'records'>,
) {
  const names = new Map<string, Set<string>>();
  for (const provider of providers) {
    if (provider.ref.state !== state) continue;
    const canonicalKey = profileSourceKey(departmentProfile(provider.ref));
    for (const value of [provider.name, ...(provider.aliases ?? [])]) {
      const name = normalizeAwardRecipientName(value);
      if (!name) continue;
      const owners = names.get(name) ?? new Set<string>();
      owners.add(canonicalKey);
      names.set(name, owners);
    }
  }

  // An applicant ID can corroborate an existing exact name candidate. It cannot
  // create an agency association for an unmatched recipient or parent government.
  // Use only eligible retained rows with a nonplaceholder applicant ID and the
  // same explicitly reported jurisdiction; conflicting anchors remain unresolved.
  const applicantAnchors=new Map<string,Set<string>>();
  const applicantKey=(row:FemaPublicAssistanceRow)=>{
    const id=typeof row.applicantId==='string'?row.applicantId.trim():'';
    const county=normalizeAwardRecipientName(row.county??'');
    return /^[0-9]{3}-[0-9]{5}-[0-9]{2}$/.test(id)&&!/^0+-0+-0+$/.test(id)&&county
      ? row.stateAbbreviation+'|'+id+'|'+county:undefined;
  };
  for(const row of edition.records){
    if(row.stateAbbreviation!==state||row.damageCategoryCode!=='E - Buildings and Equipment'||
      row.eligibilityStatus!=='E'||row.fundingStatus!=='O')continue;
    const key=applicantKey(row),owners=names.get(normalizeAwardRecipientName(row.applicantName));
    if(!key||owners?.size!==1)continue;
    const anchors=applicantAnchors.get(key)??new Set<string>();
    anchors.add([...owners][0]);applicantAnchors.set(key,anchors);
  }
  const byProvider: Record<string, ProviderFundingEvidence[]> = {};
  const counters: FemaAwardCounters = {
    sourceRows: 0,
    eligibleAndObligatedRows: 0,
    attachedRows: 0,
    ambiguousRows: 0,
    unmatchedRows: 0,
    profileCount: 0,
  };
  const dispositions:FundingDisposition[]=[];
  const attachedProfiles = new Set<string>();
  const attachedEvidenceIds = new Set<string>();

  for (const row of edition.records) {
    if (row.stateAbbreviation !== state) continue;
    counters.sourceRows++;
    const entry={sourceId:row.id,recipient:row.applicantName,...(row.county?{sourceCounty:row.county}:{})};
    if (
      row.damageCategoryCode !== 'E - Buildings and Equipment' ||
      row.eligibilityStatus !== 'E' ||
      row.fundingStatus !== 'O'
    ) {
      dispositions.push({...entry,status:'outside_eligible_scope',providerKeys:[]});
      continue;
    }
    counters.eligibleAndObligatedRows++;

    const owners = names.get(normalizeAwardRecipientName(row.applicantName));
    if (!owners?.size) {
      counters.unmatchedRows++;
      dispositions.push({...entry,status:'unmatched',providerKeys:[]});
      continue;
    }
    let key:string|undefined,reason='exact_normalized_applicant_name';
    if(owners.size===1)key=[...owners][0];
    else{
      const sourceKey=applicantKey(row),anchors=sourceKey?applicantAnchors.get(sourceKey):undefined;
      if(anchors?.size===1&&owners.has([...anchors][0])){
        key=[...anchors][0];reason='same_applicant_id_jurisdiction_and_exact_name_candidate';
      }
    }
    if(!key){
      counters.ambiguousRows++;
      dispositions.push({...entry,status:'ambiguous',providerKeys:[...owners].sort()});
      continue;
    }

    const evidence = fundingEvidence(row, edition.retrievedAt);
    if(reason==='same_applicant_id_jurisdiction_and_exact_name_candidate')evidence.basis+=' Applicant identity is corroborated by another retained eligible project row with the same applicant ID and reported jurisdiction, and a uniquely matched provider name.';
    if (attachedEvidenceIds.has(key + '|' + evidence.evidenceId)) {
      dispositions.push({...entry,status:'duplicate_observation',providerKeys:[key],evidenceId:evidence.evidenceId});
      continue;
    }
    attachedEvidenceIds.add(key + '|' + evidence.evidenceId);
    (byProvider[key] ??= []).push(evidence);
    attachedProfiles.add(key);
    counters.attachedRows++;
    dispositions.push({...entry,status:'linked',providerKeys:[key],evidenceId:evidence.evidenceId,reason});
  }

  counters.profileCount = attachedProfiles.size;
  return { byProvider, counters, dispositions };
}
