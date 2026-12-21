import type { ProviderFundingEvidence } from '../data/providerProfileEvidence';

export function fundingEvidenceMetadata(
  entry: ProviderFundingEvidence,
  currency: Intl.NumberFormat,
): [string, string | number | undefined][] {
  if(entry.equipmentSource?.role==='grant-recipient'&&entry.equipmentSource.recordId.startsWith('texas:'))
    return [
      ['Grant recipient',entry.recipient],['Grant-table county as reported',entry.reportedCounty],
      ['Final-approval row',entry.rowId],['Award date',entry.awardedOn??'Not reported'],['Amount basis',entry.amountBasis],
    ];

  if (entry.evidenceType === 'fema-public-assistance')
    return [
      ['FEMA disaster', entry.awardCycle],
      ['FEMA applicant', entry.recipient],
      ['FEMA-reported applicant jurisdiction', entry.reportedCounty],
      ['Project worksheet', entry.rowId],
      ['FEMA applicant ID', entry.documentId],
      ['Project closeout', entry.projectCloseoutStatus],
      ['Source funding status', entry.fundingStatus],
      ['Source checked', entry.observedOn],
      ['Amount basis', entry.amountBasis],
    ];

  if (entry.evidenceType === 'fema-afg')
    return [
      ['FEMA grant recipient', entry.recipient],
      ['FEMA award number', entry.awardCode],
      ['Source row ID', entry.documentId],
      ['Source funding status', entry.fundingStatus],
      ['Source checked', entry.observedOn],
      ['Amount basis', entry.amountBasis],
    ];

  return [
    ['Award cycle', entry.awardCycle],
    ['Recipient', entry.recipient],
    ['Award report county', entry.reportedCounty],
    ['Document row', entry.rowId],
    ['State award', entry.stateAward == null ? 'Not separately reported' : currency.format(entry.stateAward)],
    ['Grantee match', entry.localMatch == null ? 'Not separately reported (source: ' + entry.matchText + ')' : currency.format(entry.localMatch)],
    ['Project total', entry.projectTotal == null ? 'Not separately reported' : currency.format(entry.projectTotal)],
    ['Source funding status', entry.fundingStatus],
    ['Published match', entry.matchText],
    ['Award date', entry.awardedOn ?? 'Not reported'],
    ['Publication date', entry.publishedOn ?? 'Not reported'],
    ['Source checked', entry.observedOn],
    ['Amount basis', entry.amountBasis],
    ['Replaces', entry.supersedes],
    ['Superseded by', entry.supersededBy?.join(', ')],
  ];
}
