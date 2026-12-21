export function hasProviderServiceName(name: string): boolean;
export function unrelatedProviderName(name: string): boolean;
export function isAgencyOperator(record: { name?: unknown; agencyType?: unknown; registryIdentity?: unknown }): boolean;
export function isReviewedNamedRescueOperator(state: unknown, npi: unknown, legalName: unknown): boolean;
export { reviewedOperatingProviderIdentity } from './reviewedOperatingProvider.mjs';
