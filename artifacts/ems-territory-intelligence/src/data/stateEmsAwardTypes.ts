/** Public award observations, never purchases, delivered equipment or supplier evidence. */
export type StateEmsAward = {
  recordId: string;
  documentId: string;
  rowId: string;
  page: number;
  state: 'FL' | 'VA' | 'ID';
  program: string;
  cycle: string;
  recipient: string;
  /** Source-reported award-table county; not a service-area or headquarters claim. */
  reportedCounty?: string;
  awardCode: string | null;
  purpose: string;
  status: 'Awarded';
  fundingStatus: string;
  reportedAward: number;
  stateAward: number | null;
  localMatch: number | null;
  projectTotal: number | null;
  matchText: string;
  amountBasis: string;
  publishedOn: string | null;
  awardedOn: string | null;
  observedOn: string;
  sourceUrl: string;
  excerpt: string;
  /** Only explicit source/research relationships; never inferred from recipient names. */
  duplicateOf?: string;
  supersedes?: string;
};

export type ReviewedStateAwardLink = {
  recordId: string;
  providerKey: string;
  providerName: string;
  reviewedOn: string;
  method: string;
  evidenceUrls: string[];
};
