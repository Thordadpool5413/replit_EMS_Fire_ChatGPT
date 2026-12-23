import type {DepartmentMetric} from '../data/providerProfileEvidence';

// Keep each source count with its own cohort. No rates are reconstructed.
export function clinicalCounts({numerator:n,denominator:d}:NonNullable<DepartmentMetric['clinicalObservation']>){
 if(d==null)return n==null?'Counts unavailable':'Reported count '+n+' · Denominator unavailable';
 if(d===0)return (n==null?'Numerator unavailable':'Reported count '+n)+' · Denominator 0 · Rate unavailable';
 return n==null?'Denominator '+d+' · Numerator unavailable':n+' of '+d;
}
