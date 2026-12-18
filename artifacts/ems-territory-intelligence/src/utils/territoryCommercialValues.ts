import type { Agency, PredictiveWeights } from '../types';
import { hasMappedFactSource, hasAgencyContractEvidence } from '../data/agencyFactEvidence';
import { savedDepartmentKey } from './providerRecordTrust';
import { getPlanningValueExplanation } from './planningValueExplanation';
import { calculateScore, evaluatePulseIqFactors } from './pulseIqScoring';
import { canonicalReportedVendor } from '../services/reportedVendorIdentity';

export function nonnegativeNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}
export function summarizeKnownNumbers(values: readonly (number | null | undefined)[]) {
  const known = values.filter((v): v is number => nonnegativeNumber(v) !== null);
  return { value: known.length ? known.reduce((a,b)=>a+b,0) : null, knownCount: known.length, totalCount: values.length };
}
export function averageKnownNumbers(values: readonly (number | null | undefined)[]): number | null {
  const s = summarizeKnownNumbers(values);
  return s.value === null ? null : s.value / s.knownCount;
}
/** A documented population proxy is a model, never a qualified deal or purchase. */
export function documentedPlanningEstimate(agency: Agency): number | null {
  const model = agency.planningValueModel;
  const value = nonnegativeNumber(agency.zollOpportunity?.projectedPipelineValue);
  if (!model || value === null ||
      nonnegativeNumber(model.populationInput) === null ||
      !Number.isSafeInteger(model.minimumModeledUnits) || model.minimumModeledUnits < 0) return null;
  return getPlanningValueExplanation(agency).status === 'documented_method' ? value : null;
}
/** Keep the caller's selected population, including an explicitly empty selection.
 * Deduplicate only exact account IDs or existing unambiguous canonical department keys.
 */
export function selectedTerritoryAccounts(agencies: readonly Agency[]): Agency[] {
  const ids = new Set<string>(), keys = new Set<string>(), result: Agency[] = [];
  for (const a of agencies) {
    if (!a?.id || ids.has(a.id)) continue;
    const key = savedDepartmentKey(a);
    if (key && keys.has(key)) continue;
    ids.add(a.id);
    if (key) keys.add(key);
    result.push(a);
  }
  return result;
}
/** Mapped, non-model fleet observations only; absent fields are not zero or a vendor. */
export function reportedMonitorFleet(agency: Agency) {
  const e = agency.factEvidence?.defibrillatorBiomedicalFleet;
  const mapped = e?.sourceKind !== 'logic' && hasMappedFactSource(e);
  const f = agency.installedFleet;
  const raw = mapped ? f?.defibBrand?.trim() : '';
  const brand = raw && !/^(unknown|not reported|not recorded|n\/?a|none)$/i.test(raw) ? raw : null;
  const units = mapped && Number.isSafeInteger(f?.defibUnitsCount) ? nonnegativeNumber(f.defibUnitsCount) : null;
  const age = mapped ? nonnegativeNumber(f?.defibAgeYears) : null;
  return { brand, vendor: canonicalReportedVendor(brand) ?? null, units, age };
}
export function availableTerritoryScore(agency: Agency, weights?: PredictiveWeights): number | null {
  const factors = evaluatePulseIqFactors(agency, weights);
  return factors.some(f => f.weight > 0 && f.inputs.every(i => !i.usedDefault))
    ? calculateScore(agency, weights) : null;
}
export function reportedContractDays(agency: Agency, today = new Date().toISOString().slice(0,10)): number | null {
  if (!hasAgencyContractEvidence(agency) || !/^\d{4}-\d{2}-\d{2}$/.test(today) ||
      !Number.isFinite(Date.parse(today)) || new Date(today).toISOString().slice(0,10)!==today) return null;
  const days = (Date.parse(agency.competitorContract.contractEndDate)-Date.parse(today))/86400000;
  return Number.isFinite(days) ? days : null;
}
export function criticalTerritoryAccount(agency: Agency, weights?: PredictiveWeights, today?: string) {
  const days = reportedContractDays(agency, today), score = availableTerritoryScore(agency, weights);
  return (days !== null && days >= 0 && days <= 90) || (score !== null && score >= 90);
}
