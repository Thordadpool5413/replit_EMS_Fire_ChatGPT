export type ReviewedOperatingIdentity = Readonly<{
 state: string; npi: string; legalName: string; serviceName?: string;
 sourceKind: 'individual-native-review' | 'national-dba-review'; reviewedOn: string;
 sourceRow?: number; sourceReportSha256?: string; basis: string;
}>;
export function createReviewedOperatingIdentityIndex(individual: unknown, edition: unknown): Map<string,ReviewedOperatingIdentity>;
export function reviewedOperatingProviderIdentity(state: unknown, npi: unknown, legalName: unknown): ReviewedOperatingIdentity | undefined;
export function reviewedOperatingProviderDisplayName(review: ReviewedOperatingIdentity | undefined, name: unknown): boolean;
export function reviewedOperatingProviderIdentities(): ReviewedOperatingIdentity[];
